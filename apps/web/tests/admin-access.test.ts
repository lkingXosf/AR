/**
 * Back-office /admin (issue #3) : seul un super_admin y accède.
 * La session Better Auth est simulée ; is_super_admin est relu en base (requireSuperAdmin réel).
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ userId: null as string | null }));

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth/server", () => ({
  auth: {
    api: {
      getSession: async () =>
        session.userId
          ? {
              user: { id: session.userId, email: "u@example.test", name: "U", emailVerified: true },
            }
          : null,
    },
  },
}));

import { AdminGate, getPlatformStats, requireAdminAccess } from "@/features/admin";
import { closePool, db } from "@/lib/db/client";
import { user } from "@/lib/db/schema";
import { ForbiddenError, UnauthenticatedError } from "@/lib/errors";

import { createTenantFixture } from "./fixtures";

/** forbidden() exige experimental.authInterrupts, que next.config.ts active (lu par Next au build). */
process.env.__NEXT_EXPERIMENTAL_AUTH_INTERRUPTS = "true";

let normalUserId: string;
let superAdminId: string;

/** Digest de l'erreur levée par redirect() / forbidden() de next/navigation. */
async function interruptOf(action: () => Promise<unknown>): Promise<string> {
  try {
    await action();
  } catch (error) {
    return String((error as { digest?: unknown }).digest ?? error);
  }
  throw new Error("aucune interruption");
}

beforeAll(async () => {
  normalUserId = (await createTenantFixture("owner")).userId;
  superAdminId = (await createTenantFixture("staff")).userId;
  // Écriture directe en base, comme le seed : aucune API de l'app ne le permet.
  await db.update(user).set({ isSuperAdmin: true }).where(eq(user.id, superAdminId));
});

beforeEach(() => {
  session.userId = null;
});

afterAll(async () => {
  await closePool();
});

describe("garde des pages /admin", () => {
  it("non connecté : redirection vers la page de connexion", async () => {
    const digest = await interruptOf(() => requireAdminAccess("fr"));
    expect(digest).toMatch(/^NEXT_REDIRECT;/);
    expect(digest).toContain("/fr/login?next=%2Ffr%2Fadmin");
  });

  it("utilisateur normal (même owner d'une organisation) : 403", async () => {
    session.userId = normalUserId;
    expect(await interruptOf(() => requireAdminAccess("fr"))).toBe("NEXT_HTTP_ERROR_FALLBACK;403");
  });

  it("super admin : accès", async () => {
    session.userId = superAdminId;
    await expect(requireAdminAccess("fr")).resolves.toEqual({ userId: superAdminId });
  });

  it("le layout (AdminGate) n'affiche son contenu qu'au super admin", async () => {
    expect(await interruptOf(() => AdminGate({ locale: "ar", children: "secret" }))).toContain(
      "/ar/login",
    );

    session.userId = normalUserId;
    expect(await interruptOf(() => AdminGate({ locale: "fr", children: "secret" }))).toBe(
      "NEXT_HTTP_ERROR_FALLBACK;403",
    );

    session.userId = superAdminId;
    await expect(AdminGate({ locale: "fr", children: "secret" })).resolves.toBe("secret");
  });
});

describe("queries du module admin (défense en profondeur)", () => {
  it("refusent un utilisateur non connecté ou non super admin", async () => {
    await expect(getPlatformStats()).rejects.toBeInstanceOf(UnauthenticatedError);
    session.userId = normalUserId;
    await expect(getPlatformStats()).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("répondent au super admin", async () => {
    session.userId = superAdminId;
    const stats = await getPlatformStats();
    expect(stats.organizations).toBeGreaterThanOrEqual(2);
    expect(stats.users).toBeGreaterThanOrEqual(2);
  });
});

describe("toutes les entrées /admin sont protégées", () => {
  const webRoot = path.resolve(__dirname, "..");
  const read = (file: string) => readFileSync(path.join(webRoot, file), "utf8");

  it("chaque page et layout sous app/[locale]/(admin) appelle la garde", () => {
    const adminDir = "src/app/[locale]/(admin)";
    const files = readdirSync(path.join(webRoot, adminDir), { recursive: true, encoding: "utf8" })
      .filter((file) => /(^|[\\/])(page|layout)\.tsx$/.test(file))
      .map((file) => path.join(adminDir, file));

    expect(files.length).toBeGreaterThanOrEqual(2);
    for (const file of files) {
      expect(read(file), file).toMatch(/requireAdminAccess\(|<AdminGate\b/);
    }
  });

  it("chaque action et query exportée de features/admin commence par requireSuperAdmin()", () => {
    for (const file of ["src/features/admin/actions.ts", "src/features/admin/queries.ts"]) {
      const source = read(file);
      // Seules les déclarations `export async function` sont admises (vérifiables ici).
      expect(source, file).not.toMatch(/export\s+(const|let|default)\b/);
      const bodies = [
        ...source.matchAll(/export async function (\w+)\([^)]*\)[^{]*\{([\s\S]*?)\n\}/g),
      ];
      const declared = source.match(/export\s+(async\s+)?function\s/g) ?? [];
      expect(bodies.length, file).toBe(declared.length);
      for (const [, name, body] of bodies) {
        const firstStatement = body!.trim().split("\n")[0]!;
        expect(firstStatement, `${file} › ${name}`).toMatch(/^await requireSuperAdmin\(\);/);
      }
    }
  });
});
