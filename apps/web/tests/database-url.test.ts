/**
 * DATABASE_URL invalide : l'erreur ne doit JAMAIS contenir la valeur ni le mot de passe
 * (sur Hostinger, l'erreur ERR_INVALID_URL de mysql2 avait affiché l'URL complète dans le journal).
 */
import { inspect } from "node:util";

import { afterEach, describe, expect, it } from "vitest";

import { closePool, db, getPool } from "@/lib/db/client";
import {
  databaseUrlSecrets,
  INVALID_DATABASE_URL_MESSAGE,
  isValidDatabaseUrl,
  redactDatabaseCredentials,
} from "@/lib/db/url";
import { parseServerEnv } from "@/lib/env";

const PASSWORD = "s3cr#tP@ss";
/** Mot de passe contenant `#` et `@` NON encodés : URL invalide. */
const BROKEN_URL = `mysql://ar_user:${PASSWORD}@db.example.test:3306/ar_menu`;
/** Même mot de passe correctement encodé. */
const ENCODED_URL = `mysql://ar_user:${encodeURIComponent(PASSWORD)}@db.example.test:3306/ar_menu`;

const baseEnv = {
  BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-0000",
  BETTER_AUTH_URL: "http://localhost:3000",
};

/** Tout ce qu'un journal pourrait afficher d'une erreur : message, pile, propriétés, cause. */
function everythingPrinted(error: unknown): string {
  return [String(error), (error as Error).stack ?? "", inspect(error, { depth: 5 })].join("\n");
}

function captureError(action: () => unknown): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }
  throw new Error("aucune erreur levée");
}

describe("DATABASE_URL invalide", () => {
  it("un # non encodé produit une erreur sans le mot de passe ni l'URL", () => {
    expect(isValidDatabaseUrl(BROKEN_URL)).toBe(false);

    const error = captureError(() => parseServerEnv({ ...baseEnv, DATABASE_URL: BROKEN_URL }));

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(INVALID_DATABASE_URL_MESSAGE);
    expect((error as Error).cause).toBeUndefined();
    const printed = everythingPrinted(error);
    for (const leak of [PASSWORD, "s3cr", "tP@ss", BROKEN_URL, "ar_user:"]) {
      expect(printed).not.toContain(leak);
    }
  });

  it("d'autres caractères spéciaux non encodés sont refusés de la même façon", () => {
    for (const password of ["a/b", "a?b#c", "p#", "x@y#z"]) {
      const url = `mysql://ar_user:${password}@localhost:3306/ar_menu`;
      expect(isValidDatabaseUrl(url), url).toBe(false);
    }
  });

  it("le même mot de passe encodé est accepté", () => {
    expect(isValidDatabaseUrl(ENCODED_URL)).toBe(true);
    expect(parseServerEnv({ ...baseEnv, DATABASE_URL: ENCODED_URL }).DATABASE_URL).toBe(
      ENCODED_URL,
    );
  });

  it("une DATABASE_URL absente reste signalée comme manquante (message clair, sans valeur)", () => {
    const error = captureError(() => parseServerEnv({ ...baseEnv }));
    expect((error as Error).message).toContain("DATABASE_URL");
  });
});

describe("masquage des identifiants", () => {
  it("masque les identifiants de toute URL mysql:// et le mot de passe fourni", () => {
    const secrets = databaseUrlSecrets(ENCODED_URL);
    expect(secrets).toContain(PASSWORD);

    const text = `connect ECONNREFUSED ${ENCODED_URL} (mot de passe ${PASSWORD})`;
    const redacted = redactDatabaseCredentials(text, secrets);

    expect(redacted).toBe(
      "connect ECONNREFUSED mysql://***@db.example.test:3306/ar_menu (mot de passe ***)",
    );
  });

  it("gère un mot de passe contenant @ (dernier @ = séparateur de l'hôte)", () => {
    expect(redactDatabaseCredentials(`Invalid URL: ${BROKEN_URL}`)).toBe(
      "Invalid URL: mysql://***@db.example.test:3306/ar_menu",
    );
  });
});

describe("pool MySQL paresseux", () => {
  afterEach(async () => {
    await closePool();
  });

  it("l'import ne crée pas de pool ; il est créé au premier usage", async () => {
    const globalPool = () => (globalThis as { __arDbPool?: unknown }).__arDbPool;
    await closePool();
    expect(globalPool()).toBeUndefined();

    const rows = await db.execute("select 1 as ok");
    expect(rows).toBeTruthy();
    expect(globalPool()).toBe(getPool());
  });
});
