// API publique du module analytics : seul point d'entrée autorisé depuis l'extérieur (@/features/analytics).
// Le repository n'est PAS exporté.
export { AnalyticsDashboard, type AnalyticsSource } from "./components/analytics-dashboard";
export { recordMenuEvent } from "./events";
export { analyticsPeriod, getRestaurantAnalytics } from "./queries";
export { sampleAnalytics } from "./sample";
export { ANALYTICS_RANGES } from "./types";
export type * from "./types";
