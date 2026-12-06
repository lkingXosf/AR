/**
 * Formules et quotas — source unique côté interface (site vitrine + page « Abonnement »).
 * TARIFS INDICATIFS : la source de vérité sera la table `plans` et checkQuota() (plateforme,
 * phase 4). null = illimité.
 */
export const PLAN_IDS = ["free", "pro", "business"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export const QUOTA_KEYS = ["restaurants", "dishes", "arModels", "aiImports"] as const;
export type QuotaKey = (typeof QUOTA_KEYS)[number];

export type Plan = {
  id: PlanId;
  /** Prix mensuel en centimes. */
  monthlyPrice: number;
  currency: string;
  highlighted: boolean;
  limits: Record<QuotaKey, number | null>;
};

export const PLANS: readonly Plan[] = [
  {
    id: "free",
    monthlyPrice: 0,
    currency: "MAD",
    highlighted: false,
    limits: { restaurants: 1, dishes: 30, arModels: 3, aiImports: 1 },
  },
  {
    id: "pro",
    monthlyPrice: 29900,
    currency: "MAD",
    highlighted: true,
    limits: { restaurants: 1, dishes: null, arModels: 50, aiImports: 10 },
  },
  {
    id: "business",
    monthlyPrice: 89900,
    currency: "MAD",
    highlighted: false,
    limits: { restaurants: 10, dishes: null, arModels: null, aiImports: null },
  },
];

export function getPlan(id: PlanId): Plan {
  return PLANS.find((plan) => plan.id === id)!;
}

/** Niveau d'un compteur : sert à colorer la jauge (accent -> avertissement -> danger). */
export function quotaLevel(used: number, limit: number | null): "ok" | "warning" | "exceeded" {
  if (limit === null) return "ok";
  if (used >= limit) return "exceeded";
  return used / limit >= 0.8 ? "warning" : "ok";
}

export function isPlanId(value: string): value is PlanId {
  return (PLAN_IDS as readonly string[]).includes(value);
}
