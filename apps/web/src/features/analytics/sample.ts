import type { AnalyticsRange, RestaurantAnalytics } from "./types";

const DAYS: Record<AnalyticsRange, number> = { "7d": 7, "30d": 30, "90d": 90 };

/** Générateur pseudo-aléatoire déterministe (mêmes chiffres à chaque affichage). */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/**
 * Statistiques d'EXEMPLE (démo et restaurants sans données) : affluence plus forte le
 * week-end, légère croissance. `today` est passé par l'appelant (rendu côté navigateur).
 */
export function sampleAnalytics(
  range: AnalyticsRange,
  today: Date,
  dishes: { id: string; name: string }[],
): RestaurantAnalytics {
  const days = DAYS[range];
  const random = seeded(days * 7919);
  const daily = Array.from({ length: days }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (days - 1 - index));
    const weekend = [0, 5, 6].includes(date.getDay()) ? 1.6 : 1;
    const growth = 1 + index / (days * 4);
    return {
      date: date.toISOString().slice(0, 10),
      menuViews: Math.round((40 + random() * 30) * weekend * growth),
    };
  });

  const menuViews = daily.reduce((sum, day) => sum + day.menuViews, 0);
  const dishViews = Math.round(menuViews * 2.4);
  const arOpens = Math.round(dishViews * 0.18);
  const weights = dishes.map(() => random() ** 2);
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0) || 1;

  return {
    range,
    totals: { menuViews, dishViews, arOpens },
    previous: {
      menuViews: Math.round(menuViews * 0.88),
      dishViews: Math.round(dishViews * 0.9),
      arOpens: Math.round(arOpens * 0.76),
    },
    daily,
    topArDishes: dishes
      .map((dish, index) => ({
        dishId: dish.id,
        name: dish.name,
        arOpens: Math.round((arOpens * weights[index]!) / weightSum),
      }))
      .filter((dish) => dish.arOpens > 0)
      .sort((a, b) => b.arOpens - a.arOpens)
      .slice(0, 8),
  };
}
