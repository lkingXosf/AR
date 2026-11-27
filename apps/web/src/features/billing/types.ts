import type { PlanId, QuotaKey } from "./plans";

/**
 * Abonnement d'une organisation (tables subscriptions + usage_events, plateforme phase 4).
 * PROPOSITION de contrat pour la query du module billing.
 */
export type SubscriptionStatus = "active" | "trialing" | "past_due" | "canceled";

export type SubscriptionOverview = {
  planId: PlanId;
  status: SubscriptionStatus;
  /** Date ISO de fin de la période en cours. */
  currentPeriodEnd: string;
  usage: Record<QuotaKey, number>;
};
