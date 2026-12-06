/**
 * Quotas des formules (serveur uniquement). À appeler AVANT toute création soumise à quota,
 * avec le TenantContext obtenu par requireTenant() :
 *
 *   const quota = await checkQuota(ctx, "dishes");
 *   if (!quota.allowed) return fail("QUOTA_EXCEEDED");
 */
import type { PlanLimits } from "@/lib/db/schema";
import type { TenantContext } from "@/lib/db/tenant";

import { countUsage, getPlanRow, getSubscriptionRow, recordUsage } from "./repository";

export type QuotaCheck = { allowed: boolean; used: number; limit: number | null };

/** Formule effective : celle de l'abonnement s'il est actif ou en essai, sinon la gratuite. */
export async function effectivePlanLimits(
  ctx: TenantContext,
): Promise<{ planId: string; limits: PlanLimits }> {
  const subscription = await getSubscriptionRow(ctx);
  const planId =
    subscription && (subscription.status === "active" || subscription.status === "trialing")
      ? subscription.planId
      : "free";
  const plan = (await getPlanRow(planId)) ?? (await getPlanRow("free"));
  // Sans table plans (base non migrée) : on n'empêche rien plutôt que de tout bloquer.
  return {
    planId,
    limits: plan?.limits ?? { restaurants: null, dishes: null, arModels: null, aiImports: null },
  };
}

/**
 * Vérifie qu'il reste `adding` unités sur le quota `key` (null = illimité).
 * Les imports IA se comptent sur le mois calendaire (usage_events).
 */
export async function checkQuota(
  ctx: TenantContext,
  key: keyof PlanLimits,
  adding = 1,
): Promise<QuotaCheck> {
  const [{ limits }, usage] = await Promise.all([effectivePlanLimits(ctx), countUsage(ctx)]);
  const limit = limits[key];
  const used = usage[key];
  return { allowed: limit === null || used + adding <= limit, used, limit };
}

/** Comptabilise un import IA (après acceptation de la demande). */
export async function consumeAiImport(ctx: TenantContext): Promise<void> {
  await recordUsage(ctx, "ai_import");
}
