/**
 * pnpm db:seed : données de développement LOCAL (voir scripts/lib/seed.ts et le README).
 * Refuse toute base non locale (assertLocalDatabase), AVANT toute connexion.
 */
import { assertLocalDatabase, connect, loadDatabaseUrl } from "./lib/db";

// 1. Variables d'environnement (.env.local, .env racine) et garde-fou « base locale ».
const url = loadDatabaseUrl();
assertLocalDatabase(url);

// 2. Seulement ensuite, le code de l'app (imports dynamiques) : les photos d'exemple passent par
// features/menu, dont les modules lisent l'environnement serveur dès leur chargement.
const { seedDatabase } = await import("./lib/seed");
const { closePool } = await import("../src/lib/db/client");

const { db, close } = await connect(url);
try {
  await seedDatabase(db);
} finally {
  await close();
  // Pool de l'app, ouvert par les photos d'exemple (storeDishImage) : à fermer pour sortir.
  await closePool();
}
