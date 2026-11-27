import type { PlanId, SubscriptionStatus } from "@/features/billing";

/**
 * Ligne du back-office (lecture réservée à requireSuperAdmin(), plateforme phase 4).
 * PROPOSITION de contrat pour les queries / actions du module admin.
 */
export type AdminRestaurantRow = {
  id: string;
  name: string;
  slug: string;
  organizationName: string;
  planId: PlanId;
  status: SubscriptionStatus;
  isPublished: boolean;
  /** Date ISO de création. */
  createdAt: string;
};

export type AdminStats = {
  organizations: number;
  restaurants: number;
  activeSubscriptions: number;
  /** Centimes. */
  mrr: number;
  currency: string;
};
