/** Statistiques d'un restaurant (Server Components) : requireTenant() puis repository. */
import { defaultLocale, isLocale } from "@/i18n/config";
import { requireTenant } from "@/lib/db/tenant";
import { localize } from "@/lib/localized-text";

import { countEvents, dailyMenuViews, topArDishes } from "./repository";
import type { AnalyticsRange, RestaurantAnalytics, Totals } from "./types";

const DAYS: Record<AnalyticsRange, number> = { "7d": 7, "30d": 30, "90d": 90 };
const DAY_MS = 24 * 60 * 60 * 1000;

/** Début du jour UTC. */
function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Bornes d'une période : les N derniers jours (aujourd'hui compris, en UTC), et la période
 * précédente de même durée (pour les variations).
 */
export function analyticsPeriod(range: AnalyticsRange, now: Date) {
  const days = DAYS[range];
  const end = new Date(startOfUtcDay(now).getTime() + DAY_MS);
  const start = new Date(end.getTime() - days * DAY_MS);
  const previousStart = new Date(start.getTime() - days * DAY_MS);
  const dates = Array.from({ length: days }, (_, index) =>
    new Date(start.getTime() + index * DAY_MS).toISOString().slice(0, 10),
  );
  return { start, end, previousStart, dates };
}

const toTotals = (totals: Record<"menu_view" | "dish_view" | "ar_open", number>): Totals => ({
  menuViews: totals.menu_view,
  dishViews: totals.dish_view,
  arOpens: totals.ar_open,
});

export async function getRestaurantAnalytics(
  orgSlug: string,
  restaurantId: string,
  range: AnalyticsRange,
  locale: string,
  now = new Date(),
): Promise<RestaurantAnalytics> {
  const ctx = await requireTenant(orgSlug);
  const { start, end, previousStart, dates } = analyticsPeriod(range, now);

  const [current, previous, daily, top] = await Promise.all([
    countEvents(ctx, restaurantId, start, end),
    countEvents(ctx, restaurantId, previousStart, start),
    dailyMenuViews(ctx, restaurantId, start, end),
    topArDishes(ctx, restaurantId, start, end),
  ]);

  const byDate = new Map(daily.map((row) => [row.date, row.total]));
  const uiLocale = isLocale(locale) ? locale : defaultLocale;

  return {
    range,
    totals: toTotals(current),
    previous: toTotals(previous),
    // Tous les jours de la période, à 0 quand il n'y a eu aucune vue.
    daily: dates.map((date) => ({ date, menuViews: byDate.get(date) ?? 0 })),
    topArDishes: top.map((dish) => ({
      dishId: dish.dishId,
      name: localize(dish.name, uiLocale),
      arOpens: dish.arOpens,
    })),
  };
}
