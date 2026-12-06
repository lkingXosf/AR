/**
 * Accès base de données du back-office (SEUL fichier du module autorisé à importer drizzle-orm
 * et @/lib/db/client).
 *
 * EXCEPTION À LA RÈGLE DU TenantContext : le back-office lit TOUTES les organisations.
 * Ces fonctions ne sont donc jamais exportées hors du module (index.ts n'exporte que les
 * queries/actions), et chaque query/action qui les appelle commence par requireSuperAdmin().
 */
import { and, count, desc, eq, gt, sum } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  organization,
  plans,
  restaurants,
  subscriptions,
  user,
  type SubscriptionStatusValue,
} from "@/lib/db/schema";

import type { PlatformStats } from "./types";

/** Compteurs globaux de la plateforme (toutes organisations confondues). */
export async function countPlatformStats(): Promise<PlatformStats> {
  const [[organizations], [users], [restaurantRows]] = await Promise.all([
    db.select({ value: count() }).from(organization),
    db.select({ value: count() }).from(user),
    db.select({ value: count() }).from(restaurants),
  ]);
  return {
    organizations: organizations?.value ?? 0,
    users: users?.value ?? 0,
    restaurants: restaurantRows?.value ?? 0,
  };
}

// --- Restaurants et abonnements (console du back-office) ------------------------------

/** Tous les restaurants avec leur organisation et l'abonnement de celle-ci. */
export async function listAllRestaurants() {
  return db
    .select({
      id: restaurants.id,
      name: restaurants.name,
      slug: restaurants.slug,
      isPublished: restaurants.isPublished,
      createdAt: restaurants.createdAt,
      organizationId: organization.id,
      organizationName: organization.name,
      planId: subscriptions.planId,
      status: subscriptions.status,
      requestedPlanId: subscriptions.requestedPlanId,
    })
    .from(restaurants)
    .innerJoin(organization, eq(organization.id, restaurants.organizationId))
    .leftJoin(subscriptions, eq(subscriptions.organizationId, restaurants.organizationId))
    .orderBy(desc(restaurants.createdAt))
    .limit(500);
}

/** Abonnements payants actifs et revenu mensuel récurrent (centimes, par devise). */
export async function countPaidSubscriptions() {
  const rows = await db
    .select({ currency: plans.currency, subscriptions: count(), mrr: sum(plans.monthlyPriceCents) })
    .from(subscriptions)
    .innerJoin(plans, eq(plans.id, subscriptions.planId))
    .where(and(eq(subscriptions.status, "active"), gt(plans.monthlyPriceCents, 0)))
    .groupBy(plans.currency);
  return rows.map((row) => ({
    currency: row.currency,
    subscriptions: Number(row.subscriptions),
    mrr: Number(row.mrr ?? 0),
  }));
}

export async function organizationExists(organizationId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: organization.id })
    .from(organization)
    .where(eq(organization.id, organizationId))
    .limit(1);
  return Boolean(row);
}

/** Crée ou met à jour l'abonnement d'une organisation (activation manuelle). */
export async function writeSubscription(
  organizationId: string,
  values: { planId?: string; status?: SubscriptionStatusValue; requestedPlanId?: string | null },
): Promise<void> {
  const [existing] = await db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId))
    .limit(1);
  // Période manuelle : un mois à partir de l'activation.
  const periodEnd = new Date();
  periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);
  if (existing) {
    await db
      .update(subscriptions)
      .set({ ...values, ...(values.status === "active" && { currentPeriodEnd: periodEnd }) })
      .where(eq(subscriptions.id, existing.id));
    return;
  }
  await db.insert(subscriptions).values({
    organizationId,
    planId: values.planId ?? "free",
    status: values.status ?? "active",
    currentPeriodEnd: periodEnd,
    provider: "manual",
    requestedPlanId: values.requestedPlanId ?? null,
  });
}
