/**
 * pnpm db:seed : données de développement LOCAL (voir scripts/lib/seed.ts et le README).
 * Refuse toute base non locale (assertLocalDatabase), AVANT toute connexion.
 */
import { assertLocalDatabase, connect, loadDatabaseUrl } from "./lib/db";
import { seedDatabase } from "./lib/seed";

const url = loadDatabaseUrl();
assertLocalDatabase(url);
const { db, close } = await connect(url);

try {
  await seedDatabase(db);
} finally {
  await close();
}
