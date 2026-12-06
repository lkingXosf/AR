/**
 * pnpm db:reset : supprime et recrée la base LOCALE (vide), puis vide le stockage local.
 * Le script racine enchaîne ensuite db:migrate puis db:seed.
 * Refuse de s'exécuter sur une base distante ou en production (assertLocalDatabase,
 * appelé par recreateDatabase AVANT toute suppression).
 */
import { readdir, rm } from "node:fs/promises";
import path from "node:path";

import { resolveStorageRoot } from "../src/lib/storage/root";

import { assertLocalDatabase, databaseName, loadDatabaseUrl, recreateDatabase } from "./lib/db";

/** Dossiers d'organisation du stockage : {organizationId} est un UUID. */
const ORGANIZATION_DIR = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Vide le stockage local : supprime UNIQUEMENT les dossiers d'organisation (nom en UUID) de la
 * racine de stockage. Rien d'autre n'est touché, même si STORAGE_LOCAL_PATH pointe ailleurs.
 */
async function clearLocalStorage(root: string): Promise<number> {
  let entries: string[];
  try {
    entries = await readdir(root);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return 0;
    throw error;
  }
  const organizations = entries.filter((entry) => ORGANIZATION_DIR.test(entry));
  for (const entry of organizations) {
    await rm(path.join(root, entry), { recursive: true, force: true });
  }
  return organizations.length;
}

const url = loadDatabaseUrl();
// Base distante ou production : refus AVANT tout le reste.
assertLocalDatabase(url);
// Racine de stockage validée AVANT de toucher à la base (un chemin invalide arrête tout).
const storageRoot =
  (process.env.STORAGE_DRIVER || "local") === "local"
    ? resolveStorageRoot({
        localPath: process.env.STORAGE_LOCAL_PATH || "storage",
        production: false,
      })
    : null;

await recreateDatabase(url);
console.log(`Base "${databaseName(url)}" supprimée et recréée.`);

if (storageRoot) {
  const removed = await clearLocalStorage(storageRoot);
  console.log(`Stockage local vidé (${removed} dossier(s) d'organisation supprimé(s)).`);
}
