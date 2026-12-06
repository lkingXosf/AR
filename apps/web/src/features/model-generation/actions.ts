"use server";

/**
 * Server actions de la génération 3D (rôle manager). Ordre imposé :
 * requireTenant(orgSlug, "manager") → validation → repository / stockage.
 * Les photos sont contrôlées par leurs octets puis ré-encodées sans métadonnées
 * (processDishImage, features/menu) et rangées en PRIVÉ sous …/generation/{jobId}/.
 */
import { after } from "next/server";

import { checkQuota } from "@/features/billing";
import { registerGeneratedModel } from "@/features/dish-models";
import { DishImageError, processDishImage } from "@/features/menu";
import {
  appErrorCode,
  fail,
  invalidInput,
  ok,
  type ActionResult,
  type CommonActionError,
} from "@/lib/actions";
import { auditTenant } from "@/lib/db/audit";
import { assertRestaurantInTenant, requireTenant } from "@/lib/db/tenant";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getStorage, PUBLIC_SEGMENT, tenantStorageKey } from "@/lib/storage";

import { isGpuConfigured } from "./gpu-client";
import { isStale, newSeed, toGenerationJob } from "./job";
import { runGeneration } from "./process";
import {
  assertDishInRestaurant,
  countActiveJobs,
  getJob,
  insertJob,
  markAccepted,
  restartJob,
  updateActiveAttempt,
} from "./repository";
import { GENERATION_MAX_PHOTOS, jobIdSchema, startGenerationSchema } from "./schemas";
import type { AcceptGenerationError, GenerationJob, StartGenerationError } from "./types";

/** Générations lancées (relances comprises) par organisation et par heure. */
const GENERATION_RATE_LIMIT = { max: 10, windowMs: 60 * 60_000 };
/** Générations simultanées par organisation. */
const MAX_ACTIVE_JOBS = 2;

async function guarded<T, E extends string>(
  run: () => Promise<ActionResult<T, E>>,
): Promise<ActionResult<T, E | CommonActionError>> {
  try {
    return await run();
  } catch (error) {
    const code = appErrorCode(error);
    if (code) return fail(code);
    throw error;
  }
}

/** Démarre une génération (FormData : restaurantId, dishId, realWidthCm?, photos[]). */
export async function startModelGeneration(
  orgSlug: string,
  form: FormData,
): Promise<ActionResult<GenerationJob, StartGenerationError>> {
  return guarded(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    if (!(form instanceof FormData)) return fail("INVALID_INPUT");
    const parsed = startGenerationSchema.safeParse({
      restaurantId: form.get("restaurantId"),
      dishId: form.get("dishId"),
      realWidthCm: form.get("realWidthCm"),
    });
    if (!parsed.success) return invalidInput(parsed.error);
    const photos = form.getAll("photos").filter((value): value is File => value instanceof File);
    if (photos.length === 0) return fail("INVALID_INPUT");
    if (photos.length > GENERATION_MAX_PHOTOS) return fail("TOO_MANY_PHOTOS");
    const { restaurantId, dishId, realWidthCm } = parsed.data;

    if (!isGpuConfigured()) return fail("GPU_UNAVAILABLE");
    await assertRestaurantInTenant(ctx, restaurantId);
    await assertDishInRestaurant(ctx, dishId, restaurantId);
    if ((await countActiveJobs(ctx)) >= MAX_ACTIVE_JOBS) return fail("TOO_MANY_JOBS");
    if (!consumeRateLimit(`model-generation:${ctx.organizationId}`, GENERATION_RATE_LIMIT)) {
      return fail("RATE_LIMITED");
    }

    // Contrôle et ré-encodage de TOUTES les photos avant d'écrire quoi que ce soit.
    let encoded: Uint8Array[];
    try {
      encoded = await Promise.all(
        photos.map(async (photo) => processDishImage(new Uint8Array(await photo.arrayBuffer()))),
      );
    } catch (error) {
      if (error instanceof DishImageError) return fail(error.code);
      throw error;
    }

    const jobId = crypto.randomUUID();
    const storage = getStorage();
    const photoKeys = encoded.map((_, index) =>
      tenantStorageKey(ctx, restaurantId, "generation", jobId, `photo-${index + 1}.webp`),
    );
    await Promise.all(
      photoKeys.map((key, index) =>
        storage.put(key, encoded[index]!, { contentType: "image/webp" }),
      ),
    );
    const seed = newSeed();
    await insertJob(ctx, { id: jobId, restaurantId, dishId, seed, photoKeys, realWidthCm });
    after(() => runGeneration(ctx, jobId, 1));
    return ok(toGenerationJob(await getJob(ctx, jobId)));
  });
}

/** Statut d'une génération (polling). Déclare échouée une génération restée sans nouvelles. */
export async function getModelGeneration(
  orgSlug: string,
  input: unknown,
): Promise<ActionResult<GenerationJob, CommonActionError>> {
  return guarded(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = jobIdSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    let job = await getJob(ctx, parsed.data.jobId);
    if (isStale(job)) {
      await updateActiveAttempt(ctx, job.id, job.attempt, { status: "failed", error: "TIMEOUT" });
      job = await getJob(ctx, job.id);
    }
    return ok(toGenerationJob(job));
  });
}

/** Relance avec les mêmes photos et une nouvelle graine (génération terminée ou échouée). */
export async function retryModelGeneration(
  orgSlug: string,
  input: unknown,
): Promise<ActionResult<GenerationJob, StartGenerationError | "NOT_READY">> {
  return guarded(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = jobIdSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    const job = await getJob(ctx, parsed.data.jobId);
    if (job.status === "queued" || job.status === "processing" || job.modelId) {
      return fail("NOT_READY");
    }
    if (!isGpuConfigured()) return fail("GPU_UNAVAILABLE");
    if ((await countActiveJobs(ctx)) >= MAX_ACTIVE_JOBS) return fail("TOO_MANY_JOBS");
    if (!consumeRateLimit(`model-generation:${ctx.organizationId}`, GENERATION_RATE_LIMIT)) {
      return fail("RATE_LIMITED");
    }
    const previousResult = job.resultKey;
    const attempt = await restartJob(ctx, job, newSeed());
    if (previousResult) {
      await getStorage()
        .delete(previousResult)
        .catch(() => undefined);
    }
    after(() => runGeneration(ctx, job.id, attempt));
    return ok(toGenerationJob(await getJob(ctx, job.id)));
  });
}

/**
 * Valide le modèle généré : copie publique du .glb, ligne dish_models associée au plat
 * (quota « plats en réalité augmentée »), puis suppression des fichiers privés.
 */
export async function acceptGeneratedModel(
  orgSlug: string,
  input: unknown,
): Promise<ActionResult<{ modelId: string }, AcceptGenerationError>> {
  return guarded(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = jobIdSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    const job = await getJob(ctx, parsed.data.jobId);
    if (job.modelId) return ok({ modelId: job.modelId });
    if (job.status !== "ready" || !job.resultKey) return fail("NOT_READY");
    if (!(await checkQuota(ctx, "arModels")).allowed) return fail("QUOTA_EXCEEDED");

    const storage = getStorage();
    const glb = await storage.get(job.resultKey);
    if (!glb) return fail("NOT_READY");
    const fileKey = tenantStorageKey(
      ctx,
      job.restaurantId,
      PUBLIC_SEGMENT,
      "models",
      `${crypto.randomUUID()}.glb`,
    );
    await storage.put(fileKey, glb, { contentType: "model/gltf-binary" });
    const modelId = await registerGeneratedModel(ctx, {
      restaurantId: job.restaurantId,
      dishId: job.dishId,
      fileKey,
      fileName: "modele-genere.glb",
      sizeBytes: glb.byteLength,
      realWidthCm: job.realWidthCm,
    });
    await markAccepted(ctx, job.id, modelId);
    await auditTenant(ctx, {
      action: "model_generation.accepted",
      targetType: "dish_model",
      targetId: modelId,
    });
    // Fichiers de travail privés devenus inutiles (au mieux).
    await Promise.all(
      [...job.photoKeys, job.resultKey].map((key) => storage.delete(key).catch(() => undefined)),
    );
    return ok({ modelId });
  });
}
