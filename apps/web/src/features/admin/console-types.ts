import type { SubscriptionStatus } from "@/features/billing";
import type { PlanId } from "@/lib/billing/plans";

/** Ligne de la table des restaurants du back-office (console d'administration). */
export type AdminRestaurantRow = {
  id: string;
  name: string;
  slug: string;
  organizationId: string;
  organizationName: string;
  planId: PlanId;
  status: SubscriptionStatus;
  /** Formule demandée par l'organisation, en attente d'activation. */
  requestedPlanId?: PlanId | null;
  isPublished: boolean;
  /** Date ISO de création. */
  createdAt: string;
};

/** Chiffres affichés en tête de la console ; null = pas encore disponible. */
export type AdminConsoleStats = {
  organizations: number;
  restaurants: number;
  users: number | null;
  activeSubscriptions: number | null;
  /** Revenu mensuel récurrent en centimes. */
  mrr: number | null;
  currency: string;
};
