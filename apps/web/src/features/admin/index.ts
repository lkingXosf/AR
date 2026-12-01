// API publique du module admin : seul point d'entrée autorisé depuis l'extérieur (@/features/admin).
// Le repository n'est PAS exporté (il lit toutes les organisations) : passer par les queries,
// qui appellent requireSuperAdmin().
export { requireAdminAccess } from "./access";
export { AdminGate } from "./components/admin-gate";
export { getPlatformStats } from "./queries";
export type { PlatformStats } from "./types";
