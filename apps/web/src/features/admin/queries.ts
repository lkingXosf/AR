/**
 * Lectures du back-office (Server Components).
 * RÈGLE : chaque fonction exportée commence par requireSuperAdmin(), même si la page appelle
 * déjà requireAdminAccess() (défense en profondeur ; vérifié par tests/admin-access.test.ts).
 */
import { requireSuperAdmin } from "@/lib/db/tenant";
import { isPlanId } from "@/lib/billing/plans";

import type { AdminConsoleStats, AdminRestaurantRow } from "./console-types";
import { countPaidSubscriptions, countPlatformStats, listAllRestaurants } from "./repository";
import type { PlatformStats } from "./types";

/** Compteurs globaux de la plateforme. */
export async function getPlatformStats(): Promise<PlatformStats> {
  await requireSuperAdmin();
  return countPlatformStats();
}

export type AdminConsoleData = { stats: AdminConsoleStats; rows: AdminRestaurantRow[] };

/** Données de la console : compteurs, abonnements payants, revenu, restaurants. */
export async function getAdminConsoleData(): Promise<AdminConsoleData> {
  await requireSuperAdmin();
  const [platform, paid, restaurants] = await Promise.all([
    countPlatformStats(),
    countPaidSubscriptions(),
    listAllRestaurants(),
  ]);
  // Revenu affiché dans la devise principale (la plus représentée parmi les abonnements).
  const main = [...paid].sort((a, b) => b.subscriptions - a.subscriptions)[0];
  return {
    stats: {
      organizations: platform.organizations,
      restaurants: platform.restaurants,
      users: platform.users,
      activeSubscriptions: paid.reduce((sum, row) => sum + row.subscriptions, 0),
      mrr: main?.mrr ?? 0,
      currency: main?.currency ?? "MAD",
    },
    rows: restaurants.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      organizationId: row.organizationId,
      organizationName: row.organizationName,
      // Sans abonnement : formule gratuite active.
      planId: row.planId && isPlanId(row.planId) ? row.planId : "free",
      status: row.status ?? "active",
      requestedPlanId:
        row.requestedPlanId && isPlanId(row.requestedPlanId) ? row.requestedPlanId : null,
      isPublished: row.isPublished,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}
