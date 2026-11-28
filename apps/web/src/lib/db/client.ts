import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";

import { getServerEnv } from "@/lib/env";

import * as schema from "./schema";
import { databaseUrlSecrets, redactDatabaseCredentials } from "./url";

/**
 * Pool MySQL unique pour tout le processus Node, créé au PREMIER USAGE (jamais à l'import) :
 * `next build` importe ce module en collectant les pages sans jamais toucher à la base, et
 * DATABASE_URL n'est lue et validée (src/lib/env.ts) qu'à la première requête.
 *
 * - connectionLimit vient de DB_CONNECTION_LIMIT (défaut 5) : les hébergements
 *   mutualisés limitent fortement le nombre de connexions simultanées.
 * - Le pool est mémorisé sur globalThis pour survivre au rechargement à chaud
 *   de `next dev` (sinon chaque modification ouvrirait un nouveau pool).
 * - Les erreurs de création et de connexion sont nettoyées : identifiants et mot de passe
 *   de DATABASE_URL sont masqués dans les messages (jamais dans les journaux).
 *
 * IMPORTANT : ce module ne doit être importé que par src/lib/db/**, src/lib/auth/server.ts
 * et les fichiers src/features/*\/repository.ts (règle ESLint). Le code métier passe
 * toujours par un repository, qui applique l'isolation par organisation.
 */

const globalForDb = globalThis as typeof globalThis & { __arDbPool?: mysql.Pool };

/** Masque identifiants et mot de passe dans le message (et la pile) d'une erreur, sans la remplacer. */
function redactError(error: unknown, secrets: readonly string[]): unknown {
  if (error instanceof Error) {
    error.message = redactDatabaseCredentials(error.message, secrets);
    if (error.stack) error.stack = redactDatabaseCredentials(error.stack, secrets);
  }
  return error;
}

/** Enveloppe les méthodes du pool pour masquer les secrets dans toute erreur de connexion/requête. */
function withRedactedErrors(pool: mysql.Pool, secrets: readonly string[]): mysql.Pool {
  for (const method of ["query", "execute", "getConnection"] as const) {
    const original = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    Object.assign(pool, {
      [method]: async (...args: unknown[]) => {
        try {
          return await original(...args);
        } catch (error) {
          throw redactError(error, secrets);
        }
      },
    });
  }
  return pool;
}

/** Pool MySQL (créé au premier appel). Lève une erreur sans secret si DATABASE_URL est invalide. */
export function getPool(): mysql.Pool {
  if (globalForDb.__arDbPool) return globalForDb.__arDbPool;

  // getServerEnv() valide DATABASE_URL avec un message qui ne contient jamais la valeur.
  const env = getServerEnv();
  const secrets = databaseUrlSecrets(env.DATABASE_URL);
  let pool: mysql.Pool;
  try {
    pool = mysql.createPool({
      uri: env.DATABASE_URL,
      connectionLimit: env.DB_CONNECTION_LIMIT,
      waitForConnections: true,
      queueLimit: 0,
      enableKeepAlive: true,
    });
  } catch (error) {
    // Nouvelle erreur SANS `cause` : l'erreur d'origine peut contenir l'URL complète.
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Création du pool MySQL impossible : ${redactDatabaseCredentials(message, secrets)}`,
    );
  }

  globalForDb.__arDbPool = withRedactedErrors(pool, secrets);
  return globalForDb.__arDbPool;
}

function createDb() {
  return drizzle(getPool(), { schema, mode: "default" });
}

export type Database = ReturnType<typeof createDb>;

let database: Database | undefined;

/**
 * Instance Drizzle. Proxy paresseux : l'import ne crée rien ; le pool est créé au premier
 * accès (db.select(), db.transaction()...). S'utilise exactement comme une instance Drizzle.
 */
export const db: Database = new Proxy({} as Database, {
  get(_target, property) {
    database ??= createDb();
    const value: unknown = Reflect.get(database, property, database);
    return typeof value === "function" ? value.bind(database) : value;
  },
  has(_target, property) {
    database ??= createDb();
    return Reflect.has(database, property);
  },
});

/** Ferme le pool s'il a été créé (tests, scripts). Un usage ultérieur en recrée un. */
export async function closePool(): Promise<void> {
  const pool = globalForDb.__arDbPool;
  globalForDb.__arDbPool = undefined;
  database = undefined;
  await pool?.end();
}
