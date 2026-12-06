/**
 * Garantie « personne ne devient super_admin » (issue #3) :
 *  1. via l'API HTTP de Better Auth (sign-up, update-user), is_super_admin reste false ;
 *  2. aucun fichier de l'app n'écrit is_super_admin (seul le seed local le fait).
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";

const nextHeadersMock = vi.hoisted(() => () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: () => undefined,
    getAll: () => [],
    set: () => {},
    delete: () => {},
  }),
}));
// Better Auth (nextCookies) importe "next/headers.js" ; notre code importe "next/headers".
vi.mock("next/headers", nextHeadersMock);
vi.mock("next/headers.js", nextHeadersMock);

import { auth } from "@/lib/auth/server";
import { closePool, db } from "@/lib/db/client";
import { user } from "@/lib/db/schema";

const ORIGIN = "http://localhost:3000";
const PASSWORD = "correct-horse-1";
let counter = 0;
const unique = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${++counter}`;

afterAll(async () => {
  await closePool();
});

/** Requête HTTP vers /api/auth/*, comme le ferait un client malveillant. */
function callAuth(endpoint: string, body: unknown, cookie?: string): Promise<Response> {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${endpoint}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: ORIGIN,
        "x-forwarded-for": `10.9.${counter % 250}.${(++counter % 250) + 1}`,
        ...(cookie && { cookie }),
      },
      body: JSON.stringify(body),
    }),
  );
}

async function superAdminFlag(email: string): Promise<boolean | null | undefined> {
  const rows = await db
    .select({ isSuperAdmin: user.isSuperAdmin })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);
  return rows[0]?.isSuperAdmin;
}

/** Cookie de session à partir des Set-Cookie d'une réponse Better Auth. */
function sessionCookie(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
}

describe("API Better Auth", () => {
  it("sign-up avec isSuperAdmin: true ne crée jamais de super admin", async () => {
    const email = `${unique("escalade")}@example.test`;
    const response = await callAuth("/sign-up/email", {
      name: "Escalade",
      email,
      password: PASSWORD,
      isSuperAdmin: true,
      is_super_admin: true,
    });

    // Refusé (champ input: false) ou ignoré : dans tous les cas, jamais true en base.
    expect(response.status).not.toBe(500);
    expect([false, null, undefined]).toContain(await superAdminFlag(email));
  });

  it("update-user avec isSuperAdmin: true laisse la valeur à false", async () => {
    const email = `${unique("update")}@example.test`;
    const signUp = await callAuth("/sign-up/email", { name: "Normal", email, password: PASSWORD });
    expect(signUp.status).toBe(200);
    const cookie = sessionCookie(signUp);
    expect(cookie).toContain("session_token");
    expect(await superAdminFlag(email)).toBe(false);

    for (const body of [
      { isSuperAdmin: true },
      { name: "Renommé", isSuperAdmin: true },
      { is_super_admin: true },
    ]) {
      const response = await callAuth("/update-user", body, cookie);
      expect(response.status, JSON.stringify(body)).not.toBe(500);
      expect(await superAdminFlag(email), JSON.stringify(body)).toBe(false);
    }
  });
});

describe("aucune écriture de is_super_admin hors du seed", () => {
  const webRoot = path.resolve(__dirname, "..");

  /** Fichiers autorisés à nommer le champ dans un objet (définition, lecture, seed). */
  const ALLOWED = new Map([
    ["src/lib/db/schema/auth.ts", "définition de la colonne"],
    ["src/lib/auth/server.ts", "déclaration Better Auth avec input: false"],
    ["src/lib/db/tenant.ts", "lecture dans requireSuperAdmin()"],
    ["scripts/lib/seed.ts", "seed LOCAL, lancé par scripts/seed.ts après assertLocalDatabase"],
  ]);

  /** `isSuperAdmin:` (clé d'objet : values/set/body) ou is_super_admin écrit en SQL. */
  const WRITE_PATTERN =
    /\bisSuperAdmin\s*:|["'`]isSuperAdmin["'`]|is_super_admin\s*=|set\s+[`"]?is_super_admin/i;

  function sourceFiles(dir: string): string[] {
    return readdirSync(path.join(webRoot, dir), { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(ts|tsx|mts|mjs|js)$/.test(file))
      .map((file) => `${dir}/${file.replaceAll("\\", "/")}`);
  }

  it("seuls les fichiers autorisés nomment isSuperAdmin dans un objet ou une requête", () => {
    const offenders = [...sourceFiles("src"), ...sourceFiles("scripts")].filter(
      (file) =>
        !ALLOWED.has(file) && WRITE_PATTERN.test(readFileSync(path.join(webRoot, file), "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  it("le seul `set({ isSuperAdmin` de l'app est dans le seed", () => {
    const writers = [...sourceFiles("src"), ...sourceFiles("scripts")].filter((file) =>
      /set\(\{\s*isSuperAdmin/.test(readFileSync(path.join(webRoot, file), "utf8")),
    );
    expect(writers).toEqual(["scripts/lib/seed.ts"]);
    expect(readFileSync(path.join(webRoot, "scripts/seed.ts"), "utf8")).toContain(
      "assertLocalDatabase(url)",
    );
  });
});
