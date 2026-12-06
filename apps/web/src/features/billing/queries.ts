/** Lectures de la page « Abonnement » (Server Components) : requireTenant() puis repository. */
import { requireTenant } from "@/lib/db/tenant";

import { effectivePlanLimits } from "./quota";
import { countUsage, getSubscriptionRow } from "./repository";
import type { SubscriptionOverview } from "./types";

/** Formule, statut et consommation de l'organisation (owner uniquement : facturation). */
export async function getSubscriptionOverview(orgSlug: string): Promise<SubscriptionOverview> {
  const ctx = await requireTenant(orgSlug, "owner");
  const [subscription, usage, plan] = await Promise.all([
    getSubscriptionRow(ctx),
    countUsage(ctx),
    effectivePlanLimits(ctx),
  ]);
  return {
    planId: plan.planId as SubscriptionOverview["planId"],
    status: subscription?.status ?? "active",
    currentPeriodEnd: (subscription?.currentPeriodEnd ?? null)?.toISOString() ?? null,
    usage,
    limits: plan.limits,
    requestedPlanId: (subscription?.requestedPlanId ??
      null) as SubscriptionOverview["requestedPlanId"],
  };
}
