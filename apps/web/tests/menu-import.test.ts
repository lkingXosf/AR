/**
 * Import de menus par IA : confirmation EN TRANSACTION et isolation, via les vraies actions
 * et queries (sans appel à Claude : l'import « à vérifier » est inséré directement).
 * Seule la session est simulée.
 */
import { and, eq } from "drizzle-orm";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("./session-mock")).nextHeadersModule);
vi.mock("@/lib/auth/server", async () => (await import("./session-mock")).authServerModule);

import { GET as importStatus } from "@/app/api/menu-imports/[id]/route";
import { confirmMenuImport, getImportStatus } from "@/features/menu-import";
import { closePool, db } from "@/lib/db/client";
import { categories, dishes, menuImports, menus } from "@/lib/db/schema";

import { createMenuFixture, createTenantFixture } from "./fixtures";
import { actAs } from "./session-mock";

type Tenant = Awaited<ReturnType<typeof createTenantFixture>>;

let a: Tenant;
let b: Tenant;
let menuA: string;
let menuB: string;

const reviewed = {
  language: "fr" as const,
  currency: "MAD",
  categories: [
    {
      name: "Tajines",
      translations: { ar: "طواجين" },
      dishes: [
        {
          name: "Tajine poulet",
          description: "Citron confit",
          price: 11000,
          page: 1,
          confidence: { name: 1, description: 1, price: 1 },
          translations: { en: { name: "Chicken tagine", description: "Preserved lemon" } },
        },
        {
          name: "Tajine kefta",
          description: "",
          price: 9500,
          page: 1,
          confidence: { name: 1, description: 1, price: 1 },
        },
      ],
    },
  ],
};

/** Import « à vérifier » de l'organisation donnée (comme après une analyse réussie). */
async function reviewedImport(tenant: Tenant): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(menuImports).values({
    id,
    organizationId: tenant.organizationId,
    restaurantId: tenant.restaurantId,
    source: "url",
    sourceUrl: "https://resto.example/menu",
    fileKeys: [],
    status: "needs_review",
    progress: 100,
    result: reviewed,
    createdBy: tenant.userId,
  });
  return id;
}

let storageDir: string;

beforeAll(async () => {
  // Stockage isolé (la route de suivi lit le stockage ; .env.local peut en définir un autre).
  storageDir = await mkdtemp(path.join(tmpdir(), "ar-menu-import-"));
  process.env.STORAGE_LOCAL_PATH = storageDir;
  a = await createTenantFixture("manager");
  b = await createTenantFixture("owner");
  menuA = (await createMenuFixture(a)).menuId;
  menuB = (await createMenuFixture(b)).menuId;
});

afterAll(async () => {
  await closePool();
  await rm(storageDir, { recursive: true, force: true });
});

describe("confirmMenuImport", () => {
  it("importe catégories et plats (avec traductions) à la suite du menu choisi", async () => {
    actAs(a.userId);
    const importId = await reviewedImport(a);
    const result = await confirmMenuImport(a.orgSlug, { importId, menuId: menuA, menu: reviewed });
    expect(result).toEqual({ ok: true, data: { menuId: menuA, dishCount: 2 } });

    const [category] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.menuId, menuA), eq(categories.organizationId, a.organizationId)))
      .orderBy(categories.position)
      .limit(1)
      .offset(1);
    expect(category!.name).toEqual({ fr: "Tajines", ar: "طواجين" });
    expect(category!.position).toBe(1); // après la catégorie existante

    const imported = await db.select().from(dishes).where(eq(dishes.categoryId, category!.id));
    const chicken = imported.find((dish) => dish.priceCents === 11000)!;
    expect(chicken.name).toEqual({ fr: "Tajine poulet", en: "Chicken tagine" });
    expect(chicken.description).toEqual({ fr: "Citron confit", en: "Preserved lemon" });
    expect(imported.find((dish) => dish.priceCents === 9500)!.description).toBeNull();

    const [row] = await db.select().from(menuImports).where(eq(menuImports.id, importId));
    expect(row!.status).toBe("completed");
    expect(row!.targetMenuId).toBe(menuA);
  });

  it("crée un nouveau menu quand aucun menu n'est choisi", async () => {
    actAs(a.userId);
    const importId = await reviewedImport(a);
    const result = await confirmMenuImport(a.orgSlug, { importId, menuId: null, menu: reviewed });
    expect(result.ok).toBe(true);
    const menuId = result.ok ? result.data.menuId : "";
    const [menu] = await db.select().from(menus).where(eq(menus.id, menuId));
    expect(menu!.organizationId).toBe(a.organizationId);
    expect(menu!.restaurantId).toBe(a.restaurantId);
  });

  it("refuse un import déjà importé (NOT_READY)", async () => {
    actAs(a.userId);
    const importId = await reviewedImport(a);
    await confirmMenuImport(a.orgSlug, { importId, menuId: menuA, menu: reviewed });
    expect(await confirmMenuImport(a.orgSlug, { importId, menuId: menuA, menu: reviewed })).toEqual(
      {
        ok: false,
        error: "NOT_READY",
      },
    );
  });

  it("refuse un plat sans prix (INVALID_INPUT)", async () => {
    actAs(a.userId);
    const importId = await reviewedImport(a);
    const withoutPrice = structuredClone(reviewed) as unknown as {
      categories: { dishes: { price: unknown }[] }[];
    };
    withoutPrice.categories[0]!.dishes[0]!.price = null;
    const result = await confirmMenuImport(a.orgSlug, {
      importId,
      menuId: menuA,
      menu: withoutPrice,
    });
    expect(result.ok ? null : result.error).toBe("INVALID_INPUT");
  });
});

describe("isolation A/B", () => {
  it("A ne peut pas importer dans le menu de B (404) ; rien n'est écrit", async () => {
    actAs(a.userId);
    const importId = await reviewedImport(a);
    const before = await db.select().from(categories).where(eq(categories.menuId, menuB));
    expect(await confirmMenuImport(a.orgSlug, { importId, menuId: menuB, menu: reviewed })).toEqual(
      {
        ok: false,
        error: "NOT_FOUND",
      },
    );
    expect(await db.select().from(categories).where(eq(categories.menuId, menuB))).toHaveLength(
      before.length,
    );
  });

  it("B ne lit ni ne confirme les imports de A", async () => {
    actAs(a.userId);
    const importId = await reviewedImport(a);

    actAs(b.userId);
    await expect(getImportStatus(b.orgSlug, importId)).rejects.toMatchObject({ status: 404 });
    expect(await confirmMenuImport(b.orgSlug, { importId, menuId: null, menu: reviewed })).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
    const response = await importStatus(
      new Request(`http://localhost/api/menu-imports/${importId}?org=${a.orgSlug}`),
      { params: Promise.resolve({ id: importId }) },
    );
    expect(response.status).toBe(404); // B n'est pas membre de A
  });

  it("la route de suivi renvoie le statut au membre", async () => {
    actAs(a.userId);
    const importId = await reviewedImport(a);
    const response = await importStatus(
      new Request(`http://localhost/api/menu-imports/${importId}?org=${a.orgSlug}`),
      { params: Promise.resolve({ id: importId }) },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: importId, status: "needs_review" });
  });
});
