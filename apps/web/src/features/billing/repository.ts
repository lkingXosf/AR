/**
 * Accès base de données du module billing (formules, abonnement, consommation).
 * TenantContext en premier paramètre et tenantWhere() pour toute donnée d'organisation ;
 * la table `plans` est une table de référence sans organisation.
 */
import { and, asc, count, eq, gte, isNotNull, sum } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  categories,
  dishes,
  dishModels,
  menus,
  organization,
  paymentWebhookEvents,
  plans,
  restaurants,
  subscriptions,
  usageEvents,
  type PlanRow,
  type SubscriptionRow,
} from "@/lib/db/schema";
import { tenantWhere, type TenantContext } from "@/lib/db/tenant";

export async function listPlans(): Promise<PlanRow[]> {
  return db.select().from(plans).where(eq(plans.isActive, true)).orderBy(asc(plans.position));
}

export async function getPlanRow(planId: string): Promise<PlanRow | null> {
  const [row] = await db.select().from(plans).where(eq(plans.id, planId)).limit(1);
  return row ?? null;
}

export async function getSubscriptionRow(ctx: TenantContext): Promise<SubscriptionRow | null> {
  const [row] = await db
    .select()
    .from(subscriptions)
    .where(tenantWhere(subscriptions, ctx))
    .limit(1);
  return row ?? null;
}

/** Début du mois calendaire UTC (fenêtre des quotas mensuels). */
export function startOfMonthUtc(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/** Consommation actuelle de l'organisation, pour chaque quota. */
export async function countUsage(ctx: TenantContext, now = new Date()) {
  const [restaurantCount, dishCount, modelCount, imports] = await Promise.all([
    db.select({ value: count() }).from(restaurants).where(tenantWhere(restaurants, ctx)),
    db
      .select({ value: count() })
      .from(dishes)
      .innerJoin(
        categories,
        and(eq(categories.id, dishes.categoryId), tenantWhere(categories, ctx)),
      )
      .innerJoin(menus, and(eq(menus.id, categories.menuId), tenantWhere(menus, ctx)))
      .where(tenantWhere(dishes, ctx)),
    // Seuls les modèles associés à un plat comptent (« plats en réalité augmentée »).
    db
      .select({ value: count() })
      .from(dishModels)
      .where(and(tenantWhere(dishModels, ctx), isNotNull(dishModels.dishId))),
    db
      .select({ value: sum(usageEvents.quantity) })
      .from(usageEvents)
      .where(
        and(
          tenantWhere(usageEvents, ctx),
          eq(usageEvents.kind, "ai_import"),
          gte(usageEvents.createdAt, startOfMonthUtc(now)),
        ),
      ),
  ]);
  return {
    restaurants: Number(restaurantCount[0]?.value ?? 0),
    dishes: Number(dishCount[0]?.value ?? 0),
    arModels: Number(modelCount[0]?.value ?? 0),
    aiImports: Number(imports[0]?.value ?? 0),
  };
}

export async function recordUsage(ctx: TenantContext, kind: "ai_import", quantity = 1) {
  await db.insert(usageEvents).values({ organizationId: ctx.organizationId, kind, quantity });
}

/** Enregistre la formule demandée (facturation manuelle : activée ensuite par le back-office). */
export async function setRequestedPlan(ctx: TenantContext, planId: string | null): Promise<void> {
  const existing = await getSubscriptionRow(ctx);
  if (existing) {
    await db
      .update(subscriptions)
      .set({ requestedPlanId: planId })
      .where(and(tenantWhere(subscriptions, ctx), eq(subscriptions.id, existing.id)));
    return;
  }
  // Pas encore d'abonnement : ligne « gratuite » qui porte la demande.
  await db.insert(subscriptions).values({
    organizationId: ctx.organizationId,
    planId: "free",
    status: "active",
    currentPeriodEnd: new Date(Date.UTC(2100, 0, 1)),
    requestedPlanId: planId,
  });
}

// --- Plateforme (webhooks de paiement, back-office) -----------------------------------
// Fonctions SANS TenantContext : réservées aux appelants de confiance — webhook dont la
// signature a été vérifiée (providers/), ou back-office après requireSuperAdmin()
// (features/admin). Exception documentée dans docs/security.md.

/** Marque un webhook comme traité ; false s'il l'était déjà (idempotence). */
export async function markWebhookProcessed(
  id: string,
  provider: string,
  type: string,
): Promise<boolean> {
  try {
    await db.insert(paymentWebhookEvents).values({ id, provider, type });
    return true;
  } catch (error) {
    // Clé primaire déjà présente : événement déjà appliqué.
    if ((error as { code?: string; cause?: { code?: string } }).cause?.code === "ER_DUP_ENTRY")
      return false;
    if ((error as { code?: string }).code === "ER_DUP_ENTRY") return false;
    throw error;
  }
}

/** Crée ou met à jour l'abonnement d'une organisation (une ligne par organisation). */
export async function upsertSubscription(
  organizationId: string,
  values: {
    planId?: string;
    status?: SubscriptionRow["status"];
    currentPeriodEnd?: Date;
    provider?: string;
    providerRef?: string | null;
    requestedPlanId?: string | null;
  },
): Promise<void> {
  const [existing] = await db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId))
    .limit(1);
  if (existing) {
    await db.update(subscriptions).set(values).where(eq(subscriptions.id, existing.id));
    return;
  }
  await db.insert(subscriptions).values({
    organizationId,
    planId: values.planId ?? "free",
    status: values.status ?? "active",
    currentPeriodEnd: values.currentPeriodEnd ?? new Date(Date.UTC(2100, 0, 1)),
    provider: values.provider ?? "manual",
    providerRef: values.providerRef ?? null,
    requestedPlanId: values.requestedPlanId ?? null,
  });
}

/** Une organisation existe-t-elle ? (webhook : l'id vient du fournisseur, pas d'une session). */
export async function organizationExists(organizationId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: organization.id })
    .from(organization)
    .where(eq(organization.id, organizationId))
    .limit(1);
  return Boolean(row);
}
