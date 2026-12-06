// API publique du module admin : seul point d'entrée autorisé depuis l'extérieur (@/features/admin).
// Le repository n'est PAS exporté (il lit toutes les organisations) : passer par les queries,
// qui appellent requireSuperAdmin().
export { requireAdminAccess } from "./access";
export { AdminGate } from "./components/admin-gate";
export { setOrganizationPlan, setSubscriptionStatus } from "./actions";
export { getAdminConsoleData, getPlatformStats } from "./queries";
export type { PlatformStats } from "./types";

// Interface (binôme) : console du back-office.
export { AdminConsole } from "./components/admin-console";
export { SAMPLE_ADMIN_ROWS, SAMPLE_ADMIN_STATS } from "./sample";
export type { AdminConsoleStats, AdminRestaurantRow } from "./console-types";
