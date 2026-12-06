"use server";

/**
 * Server actions des modèles 3D (rôle manager). Ordre imposé :
 * requireTenant(orgSlug, "manager") → validation → repository / stockage.
 */
import { z } from "zod";

import { checkGlbHeader } from "@/features/ar-viewer";
import { checkQuota } from "@/features/billing";
import {
  appErrorCode,
  fail,
  invalidInput,
  ok,
  type ActionResult,
  type CommonActionError,
} from "@/lib/actions";
import { assertRestaurantInTenant, requireTenant } from "@/lib/db/tenant";
import { getStorage, PUBLIC_SEGMENT, tenantStorageKey } from "@/lib/storage";

import { deleteModel, insertModel, updateModel } from "./repository";
import { deleteDishModelSchema, updateDishModelSchema } from "./schemas";
import type { DishModelRecord } from "./types";

export type UploadDishModelError = CommonActionError | "FILE_TOO_LARGE" | "UNSUPPORTED_FILE";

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

/** Importe un .glb (FormData : restaurantId, file) ; contrôle extension, taille et en-tête glTF 2.0. */
export async function uploadDishModel(
  orgSlug: string,
  form: FormData,
): Promise<ActionResult<DishModelRecord, UploadDishModelError>> {
  return guarded(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const restaurantId = z.uuid().safeParse(form.get("restaurantId"));
    const file = form.get("file");
    if (!restaurantId.success || !(file instanceof File)) return fail("INVALID_INPUT");
    if (!file.name.toLowerCase().endsWith(".glb")) return fail("UNSUPPORTED_FILE");

    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = checkGlbHeader(bytes.slice(0, 12).buffer, bytes.byteLength);
    if (!check.ok) return fail(check.reason === "tooLarge" ? "FILE_TOO_LARGE" : "UNSUPPORTED_FILE");

    await assertRestaurantInTenant(ctx, restaurantId.data);
    const fileKey = tenantStorageKey(
      ctx,
      restaurantId.data,
      PUBLIC_SEGMENT,
      "models",
      `${crypto.randomUUID()}.glb`,
    );
    const storage = getStorage();
    await storage.put(fileKey, bytes, { contentType: "model/gltf-binary" });

    const fileName = file.name.slice(0, 191);
    const id = await insertModel(ctx, {
      restaurantId: restaurantId.data,
      fileKey,
      fileName,
      sizeBytes: bytes.byteLength,
      source: "upload",
    });
    return ok({
      id,
      fileName,
      glbUrl: storage.getUrl(fileKey),
      sizeBytes: bytes.byteLength,
      realWidthCm: null,
      dishId: null,
    });
  });
}

/** Associe le modèle à un plat du même restaurant et/ou règle sa largeur réelle. */
export async function updateDishModel(
  orgSlug: string,
  input: unknown,
): Promise<ActionResult<void, CommonActionError | "QUOTA_EXCEEDED">> {
  return guarded(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = updateDishModelSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    const { modelId, ...patch } = parsed.data;
    // Quota « plats en réalité augmentée » : compté quand un modèle est associé à un plat.
    if (patch.dishId) {
      const quota = await checkQuota(ctx, "arModels");
      if (!quota.allowed) return fail("QUOTA_EXCEEDED");
    }
    await updateModel(ctx, modelId, patch);
    return ok();
  });
}

/** Supprime le modèle et son fichier. */
export async function deleteDishModel(
  orgSlug: string,
  input: unknown,
): Promise<ActionResult<void, CommonActionError>> {
  return guarded(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = deleteDishModelSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    const fileKey = await deleteModel(ctx, parsed.data.modelId);
    await getStorage()
      .delete(fileKey)
      .catch(() => undefined);
    return ok();
  });
}
