import type { PlanId, QuotaKey } from "./plans";

/** Abonnement d'une organisation (tables subscriptions, plans, usage_events). */
export type SubscriptionStatus = "active" | "trialing" | "past_due" | "canceled";

export type SubscriptionOverview = {
  planId: PlanId;
  status: SubscriptionStatus;
  /** Date ISO de fin de la période en cours ; null pour la formule gratuite sans échéance. */
  currentPeriodEnd: string | null;
  usage: Record<QuotaKey, number>;
  /** Quotas effectifs (table plans) ; absents = ceux de plans.ts (démo). */
  limits?: Record<QuotaKey, number | null>;
  /** Formule demandée, en attente d'activation (facturation manuelle). */
  requestedPlanId?: PlanId | null;
};
