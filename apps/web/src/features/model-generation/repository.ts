/**
 * Accès base de données du module model-generation (générations 3D par le worker GPU).
 *
 * Règles (docs/security.md) : TenantContext en premier paramètre et tenantWhere() sur chaque
 * requête. Exception documentée : la section « Worker » (sans TenantContext) n'est appelée
 * que par le webhook /api/webhooks/gpu APRÈS vérification de sa signature ; elle ne modifie
 * que le statut d'une génération existante, pour la tentative en cours.
 */
import { and, count, eq, inArray } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  categories,
  dishes,
  menus,
  modelGenerationJobs,
  type ModelGenerationJobRow,
} from "@/lib/db/schema";
import { firstInTenant, tenantWhere, type TenantContext } from "@/lib/db/tenant";
import { NotFoundError } from "@/lib/errors";

export type JobRow = ModelGenerationJobRow;
type JobPatch = Partial<
  Pick<
    JobRow,
    "status" | "progress" | "etaSeconds" | "resultKey" | "resultSizeBytes" | "error" | "modelId"
  >
>;

const ACTIVE = ["queued", "processing"] as const;

export async function getJob(ctx: TenantContext, jobId: string): Promise<JobRow> {
  const rows = await db
    .select()
    .from(modelGenerationJobs)
    .where(and(tenantWhere(modelGenerationJobs, ctx), eq(modelGenerationJobs.id, jobId)))
    .limit(1);
  return firstInTenant(rows, ctx, "Génération introuvable");
}

/** Vérifie qu'un plat appartient au restaurant donné, dans l'organisation du contexte. */
export async function assertDishInRestaurant(
  ctx: TenantContext,
  dishId: string,
  restaurantId: string,
): Promise<void> {
  const rows = await db
    .select({ id: dishes.id })
    .from(dishes)
    .innerJoin(categories, and(eq(categories.id, dishes.categoryId), tenantWhere(categories, ctx)))
    .innerJoin(menus, and(eq(menus.id, categories.menuId), tenantWhere(menus, ctx)))
    .where(
      and(tenantWhere(dishes, ctx), eq(dishes.id, dishId), eq(menus.restaurantId, restaurantId)),
    )
    .limit(1);
  if (rows.length === 0) throw new NotFoundError("Plat introuvable");
}

/** Générations en cours de l'organisation (limite de parallélisme). */
export async function countActiveJobs(ctx: TenantContext): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(modelGenerationJobs)
    .where(
      and(tenantWhere(modelGenerationJobs, ctx), inArray(modelGenerationJobs.status, [...ACTIVE])),
    );
  return Number(row?.value ?? 0);
}

export async function insertJob(
  ctx: TenantContext,
  values: Pick<JobRow, "id" | "restaurantId" | "dishId" | "seed" | "photoKeys" | "realWidthCm">,
): Promise<void> {
  await db.insert(modelGenerationJobs).values({
    ...values,
    organizationId: ctx.organizationId,
    createdBy: ctx.userId,
  });
}

/** Met à jour la tentative `attempt` si elle est toujours en cours ; false sinon. */
export async function updateActiveAttempt(
  ctx: TenantContext,
  jobId: string,
  attempt: number,
  patch: JobPatch,
): Promise<boolean> {
  const [result] = await db
    .update(modelGenerationJobs)
    .set(patch)
    .where(
      and(
        tenantWhere(modelGenerationJobs, ctx),
        eq(modelGenerationJobs.id, jobId),
        eq(modelGenerationJobs.attempt, attempt),
        inArray(modelGenerationJobs.status, [...ACTIVE]),
      ),
    );
  return result.affectedRows > 0;
}

/** Nouvelle tentative (nouvelle graine) : repart de « queued ». */
export async function restartJob(ctx: TenantContext, job: JobRow, seed: number): Promise<number> {
  const attempt = job.attempt + 1;
  await db
    .update(modelGenerationJobs)
    .set({
      attempt,
      seed,
      status: "queued",
      progress: 0,
      etaSeconds: null,
      resultKey: null,
      resultSizeBytes: null,
      error: null,
    })
    .where(and(tenantWhere(modelGenerationJobs, ctx), eq(modelGenerationJobs.id, job.id)));
  return attempt;
}

/** Validation : enregistre le modèle créé (une seule fois). */
export async function markAccepted(
  ctx: TenantContext,
  jobId: string,
  modelId: string,
): Promise<void> {
  await db
    .update(modelGenerationJobs)
    .set({ modelId })
    .where(and(tenantWhere(modelGenerationJobs, ctx), eq(modelGenerationJobs.id, jobId)));
}

// --- Worker (webhook signé) -----------------------------------------------------------

/** Lecture d'une génération par son id, pour le webhook signé uniquement. */
export async function getJobForWorker(jobId: string): Promise<JobRow | null> {
  const [row] = await db
    .select()
    .from(modelGenerationJobs)
    .where(eq(modelGenerationJobs.id, jobId))
    .limit(1);
  return row ?? null;
}

/**
 * Applique un événement du worker à la tentative EN COURS d'une génération encore active
 * (un événement d'une tentative relancée ou d'un job terminé est ignoré) ; false sinon.
 */
export async function applyWorkerUpdate(
  jobId: string,
  attempt: number,
  patch: JobPatch,
): Promise<boolean> {
  const [result] = await db
    .update(modelGenerationJobs)
    .set(patch)
    .where(
      and(
        eq(modelGenerationJobs.id, jobId),
        eq(modelGenerationJobs.attempt, attempt),
        inArray(modelGenerationJobs.status, [...ACTIVE]),
      ),
    );
  return result.affectedRows > 0;
}
