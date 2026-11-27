/**
 * Statistiques d'un restaurant, calculées à partir des événements menu_view, dish_view et
 * ar_open (plateforme). PROPOSITION de contrat pour la query du module analytics.
 */
export const ANALYTICS_RANGES = ["7d", "30d", "90d"] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export type Totals = { menuViews: number; dishViews: number; arOpens: number };

export type RestaurantAnalytics = {
  range: AnalyticsRange;
  totals: Totals;
  /** Mêmes totaux sur la période précédente de même durée (variations). */
  previous: Totals;
  /** Vues du menu par jour (date ISO AAAA-MM-JJ), du plus ancien au plus récent. */
  daily: { date: string; menuViews: number }[];
  /** Plats les plus ouverts en AR, triés par ordre décroissant. */
  topArDishes: { dishId: string; name: string; arOpens: number }[];
};
