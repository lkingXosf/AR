/**
 * Accès base de données du module analytics.
 *
 * Deux usages distincts :
 *  1. recordPublicEvent : EXCEPTION DOCUMENTÉE (docs/security.md, § 5) — écriture anonyme
 *     depuis le menu public, sans session. Le restaurant et l'organisation viennent du slug
 *     résolu ICI (restaurant publié uniquement), jamais du client ; un plat n'est compté que
 *     s'il appartient à ce restaurant. Aucune lecture de données n'est renvoyée.
 *  2. Statistiques du dashboard : TenantContext en premier paramètre, tenantWhere() partout.
 */
import { and, count, desc, eq, gte, lt, sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  categories,
  dishes,
  menuEvents,
  menus,
  restaurants,
  type MenuEventType,
} from "@/lib/db/schema";
import { tenantWhere, type TenantContext } from "@/lib/db/tenant";

// --- 1. Enregistrement (menu public, sans session) ------------------------------------

export type PublicEventInput = {
  slug: string;
  type: MenuEventType;
  dishId?: string;
  qrCodeId?: string;
  locale?: string;
};

/** Enregistre un événement ; renvoie false (ignoré) si le restaurant ou le plat ne convient pas. */
export async function recordPublicEvent(input: PublicEventInput): Promise<boolean> {
  const [restaurant] = await db
    .select({ id: restaurants.id, organizationId: restaurants.organizationId })
    .from(restaurants)
    .where(and(eq(restaurants.slug, input.slug), eq(restaurants.isPublished, true)))
    .limit(1);
  if (!restaurant) return false;

  if (input.dishId) {
    // Le plat doit appartenir à CE restaurant (jointures par clé ET organisation).
    const [dish] = await db
      .select({ id: dishes.id })
      .from(dishes)
      .innerJoin(
        categories,
        and(
          eq(categories.id, dishes.categoryId),
          eq(categories.organizationId, restaurant.organizationId),
        ),
      )
      .innerJoin(
        menus,
        and(eq(menus.id, categories.menuId), eq(menus.organizationId, restaurant.organizationId)),
      )
      .where(
        and(
          eq(dishes.id, input.dishId),
          eq(dishes.organizationId, restaurant.organizationId),
          eq(menus.restaurantId, restaurant.id),
        ),
      )
      .limit(1);
    if (!dish) return false;
  }

  await db.insert(menuEvents).values({
    organizationId: restaurant.organizationId,
    restaurantId: restaurant.id,
    type: input.type,
    dishId: input.dishId ?? null,
    qrCodeId: input.qrCodeId ?? null,
    locale: input.locale ?? null,
  });
  return true;
}

// --- 2. Statistiques (dashboard) -------------------------------------------------------

export type EventTotals = Record<MenuEventType, number>;

const EMPTY_TOTALS: EventTotals = { menu_view: 0, dish_view: 0, ar_open: 0 };

function inPeriod(ctx: TenantContext, restaurantId: string, from: Date, to: Date) {
  return and(
    tenantWhere(menuEvents, ctx),
    eq(menuEvents.restaurantId, restaurantId),
    gte(menuEvents.createdAt, from),
    lt(menuEvents.createdAt, to),
  );
}

/** Nombre d'événements par type sur [from, to). */
export async function countEvents(
  ctx: TenantContext,
  restaurantId: string,
  from: Date,
  to: Date,
): Promise<EventTotals> {
  const rows = await db
    .select({ type: menuEvents.type, total: count() })
    .from(menuEvents)
    .where(inPeriod(ctx, restaurantId, from, to))
    .groupBy(menuEvents.type);
  const totals = { ...EMPTY_TOTALS };
  for (const row of rows) totals[row.type] = Number(row.total);
  return totals;
}

/** Vues du menu par jour (date UTC AAAA-MM-JJ) sur [from, to). Jours sans vue absents. */
export async function dailyMenuViews(
  ctx: TenantContext,
  restaurantId: string,
  from: Date,
  to: Date,
): Promise<{ date: string; total: number }[]> {
  const day = sql<string>`DATE_FORMAT(${menuEvents.createdAt}, '%Y-%m-%d')`;
  const rows = await db
    .select({ date: day, total: count() })
    .from(menuEvents)
    .where(and(inPeriod(ctx, restaurantId, from, to), eq(menuEvents.type, "menu_view")))
    .groupBy(day)
    .orderBy(day);
  return rows.map((row) => ({ date: String(row.date), total: Number(row.total) }));
}

/** Plats les plus ouverts en AR sur [from, to), avec leur nom (plats de l'organisation). */
export async function topArDishes(
  ctx: TenantContext,
  restaurantId: string,
  from: Date,
  to: Date,
  limit = 8,
) {
  const total = count();
  const rows = await db
    .select({ dishId: dishes.id, name: dishes.name, arOpens: total })
    .from(menuEvents)
    .innerJoin(dishes, and(eq(dishes.id, menuEvents.dishId), tenantWhere(dishes, ctx)))
    .where(and(inPeriod(ctx, restaurantId, from, to), eq(menuEvents.type, "ar_open")))
    .groupBy(dishes.id, dishes.name)
    .orderBy(desc(total))
    .limit(limit);
  return rows.map((row) => ({ ...row, arOpens: Number(row.arOpens) }));
}
