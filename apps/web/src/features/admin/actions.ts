// Server Actions ("use server") du back-office : aucune pour l'instant.
// RÈGLE : chaque action exportée commence par `await requireSuperAdmin()` (src/lib/db/tenant.ts),
// AVANT toute validation ou accès au repository. Le layout /admin ne protège pas les actions :
// une server action est appelable directement par POST. Vérifié par tests/admin-access.test.ts.
// Modèle : requireSuperAdmin() -> validation Zod (schemas.ts) -> repository.ts.
export {};
