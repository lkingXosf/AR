/**
 * Schéma du menu (issue #6) : validation des textes traduisibles, isolation multi-tenant
 * et clés étrangères composites (un enfant ne peut pas pointer vers le parent d'une autre
 * organisation, même si le code applicatif se trompe).
 */
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { closePool, db } from "@/lib/db/client";
import { categories, dishes, menus, restaurants } from "@/lib/db/schema";
import { resolveTenant, tenantWhere, type TenantContext } from "@/lib/db/tenant";
import { localizedNameSchema, priceCentsSchema } from "@/lib/validation";

import { createMenuFixture, createTenantFixture } from "./fixtures";

type Tenant = Awaited<ReturnType<typeof createTenantFixture>>;
type MenuTree = Awaited<ReturnType<typeof createMenuFixture>>;

let a: Tenant;
let b: Tenant;
let menuA: MenuTree;
let menuB: MenuTree;
let ctxA: TenantContext;
let ctxB: TenantContext;

beforeAll(async () => {
  a = await createTenantFixture("owner");
  b = await createTenantFixture("owner");
  menuA = await createMenuFixture(a);
  menuB = await createMenuFixture(b);
  ctxA = await resolveTenant(a.userId, a.orgSlug);
  ctxB = await resolveTenant(b.userId, b.orgSlug);
});

afterAll(async () => {
  await closePool();
});

/** Erreur MySQL de clé étrangère (ER_NO_REFERENCED_ROW_2), éventuellement enveloppée par Drizzle. */
async function expectForeignKeyError(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error, "l'insertion aurait dû être refusée par MySQL").not.toBeNull();
  const cause = (error as { cause?: { code?: string } }).cause ?? error;
  expect((cause as { code?: string }).code).toBe("ER_NO_REFERENCED_ROW_2");
}

describe("localizedNameSchema", () => {
  it("trime les valeurs et retire les langues vides", () => {
    expect(localizedNameSchema.parse({ fr: "  Tajine ", ar: "", en: "   " })).toEqual({
      fr: "Tajine",
    });
  });

  it("exige au moins une langue", () => {
    expect(localizedNameSchema.safeParse({}).success).toBe(false);
    expect(localizedNameSchema.safeParse({ fr: "  " }).success).toBe(false);
  });

  it("refuse une langue inconnue et un texte trop long", () => {
    expect(localizedNameSchema.safeParse({ fr: "Tajine", es: "Tajín" }).success).toBe(false);
    expect(localizedNameSchema.safeParse({ fr: "x".repeat(121) }).success).toBe(false);
  });
});

describe("priceCentsSchema", () => {
  it("accepte un entier positif et refuse flottants et négatifs", () => {
    expect(priceCentsSchema.parse(4500)).toBe(4500);
    expect(priceCentsSchema.safeParse(45.5).success).toBe(false);
    expect(priceCentsSchema.safeParse(-1).success).toBe(false);
  });
});

describe("isolation multi-tenant du menu", () => {
  it("tenantWhere(menus) : A ne voit que ses menus, et B que les siens", async () => {
    const forA = await db.select().from(menus).where(tenantWhere(menus, ctxA));
    const forB = await db.select().from(menus).where(tenantWhere(menus, ctxB));
    expect(forA.map((row) => row.id)).toEqual([menuA.menuId]);
    expect(forB.map((row) => row.id)).toEqual([menuB.menuId]);
  });

  it("tenantWhere(categories) : un id de B reste introuvable pour A", async () => {
    const rows = await db
      .select()
      .from(categories)
      .where(and(tenantWhere(categories, ctxA), eq(categories.id, menuB.categoryId)));
    expect(rows).toEqual([]);
  });

  it("tenantWhere(dishes) : A ne voit jamais les plats de B (et inversement)", async () => {
    const forA = await db.select().from(dishes).where(tenantWhere(dishes, ctxA));
    const forB = await db.select().from(dishes).where(tenantWhere(dishes, ctxB));
    expect(forA.map((row) => row.id)).toEqual([menuA.dishId]);
    expect(forB.map((row) => row.id)).toEqual([menuB.dishId]);
  });

  it("stocke les textes traduisibles en JSON", async () => {
    const [category] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, menuA.categoryId));
    expect(category?.name).toEqual({ fr: "Entrées", ar: "مقبلات" });
  });
});

describe("clés étrangères composites (parent de la même organisation)", () => {
  it("refuse un menu de A rattaché au restaurant de B", async () => {
    await expectForeignKeyError(
      db.insert(menus).values({
        organizationId: a.organizationId,
        restaurantId: b.restaurantId,
        name: { fr: "Intrus" },
      }),
    );
  });

  it("refuse une catégorie de A rattachée au menu de B", async () => {
    await expectForeignKeyError(
      db.insert(categories).values({
        organizationId: a.organizationId,
        menuId: menuB.menuId,
        name: { fr: "Intrus" },
      }),
    );
  });

  it("refuse un plat de A rattaché à la catégorie de B", async () => {
    await expectForeignKeyError(
      db.insert(dishes).values({
        organizationId: a.organizationId,
        categoryId: menuB.categoryId,
        name: { fr: "Intrus" },
        priceCents: 100,
      }),
    );
  });

  it("supprimer un restaurant supprime ses menus, catégories et plats (cascade)", async () => {
    const tenant = await createTenantFixture("owner");
    const tree = await createMenuFixture(tenant);

    await db.delete(restaurants).where(eq(restaurants.id, tenant.restaurantId));

    expect(await db.select().from(menus).where(eq(menus.id, tree.menuId))).toEqual([]);
    expect(await db.select().from(categories).where(eq(categories.id, tree.categoryId))).toEqual(
      [],
    );
    expect(await db.select().from(dishes).where(eq(dishes.id, tree.dishId))).toEqual([]);
  });
});
