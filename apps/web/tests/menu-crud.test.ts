/**
 * CRUD du menu (issue #7) via les server actions réelles : requireTenant() (appartenance et
 * rôle relus en base) → Zod → repository. Seule la session Better Auth est simulée.
 *
 * Couvre : création / lecture / modification / suppression, ordre, disponibilité, rôles,
 * validation, et isolation A/B (B ne lit, ne modifie, ne réordonne ni ne supprime jamais
 * les données de A).
 */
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

import {
  createCategory,
  createDish,
  createMenu,
  deleteCategory,
  deleteDish,
  deleteMenu,
  getMenuWithItems,
  getRestaurantMenus,
  reorderCategories,
  reorderDishes,
  reorderMenus,
  setDishAvailability,
  updateCategory,
  updateDish,
  updateMenu,
} from "@/features/menu";
import { closePool, db } from "@/lib/db/client";
import { categories, dishes, member, menus } from "@/lib/db/schema";

import { createTenantFixture } from "./fixtures";

type Fixture = Awaited<ReturnType<typeof createTenantFixture>>;

/** Organisation A : un manager (fixture) + un staff ajouté. Organisation B : un manager. */
let a: Fixture;
let b: Fixture;
let staffA: string;

const as = (userId: string | null) => {
  session.userId = userId;
};

/** Déroule un ActionResult réussi, sinon fait échouer le test avec le code d'erreur. */
function unwrap<T>(result: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(`action refusée : ${result.error}`);
  return result.data;
}

/** Crée menu → catégorie → 2 plats dans A (en tant que manager A). */
async function seedMenuA() {
  as(a.userId);
  const { id: menuId } = unwrap(
    await createMenu(a.orgSlug, { restaurantId: a.restaurantId, name: { fr: "Carte" } }),
  );
  const { id: categoryId } = unwrap(
    await createCategory(a.orgSlug, { menuId, name: { fr: "Plats", ar: "أطباق" } }),
  );
  const { id: dishId } = unwrap(
    await createDish(a.orgSlug, { categoryId, name: { fr: "Tajine" }, priceCents: 9500 }),
  );
  const { id: dish2Id } = unwrap(
    await createDish(a.orgSlug, { categoryId, name: { fr: "Couscous" }, priceCents: 11000 }),
  );
  return { menuId, categoryId, dishId, dish2Id };
}

beforeAll(async () => {
  a = await createTenantFixture("manager");
  b = await createTenantFixture("manager");

  const staff = await createTenantFixture("staff");
  staffA = staff.userId;
  await db.insert(member).values({
    id: crypto.randomUUID(),
    organizationId: a.organizationId,
    userId: staffA,
    role: "staff",
    createdAt: new Date(),
  });
});

beforeEach(() => as(null));

afterAll(async () => {
  await closePool();
});

describe("CRUD (manager de l'organisation)", () => {
  it("crée un menu, une catégorie et des plats, relus dans l'ordre", async () => {
    const ids = await seedMenuA();

    const tree = await getMenuWithItems(a.orgSlug, ids.menuId);
    expect(tree.name).toEqual({ fr: "Carte" });
    expect(tree.categories).toHaveLength(1);
    expect(tree.categories[0]?.name).toEqual({ fr: "Plats", ar: "أطباق" });
    expect(tree.categories[0]?.dishes.map((dish) => dish.id)).toEqual([ids.dishId, ids.dish2Id]);
    expect(tree.categories[0]?.dishes.map((dish) => dish.position)).toEqual([0, 1]);

    const list = await getRestaurantMenus(a.orgSlug, a.restaurantId);
    expect(list.map((menu) => menu.id)).toContain(ids.menuId);
  });

  it("modifie un menu, une catégorie et un plat", async () => {
    const ids = await seedMenuA();

    unwrap(await updateMenu(a.orgSlug, { menuId: ids.menuId, isActive: false }));
    unwrap(
      await updateCategory(a.orgSlug, {
        categoryId: ids.categoryId,
        description: { fr: "Faits maison" },
      }),
    );
    unwrap(
      await updateDish(a.orgSlug, { dishId: ids.dishId, priceCents: 9900, name: { fr: "Tajine" } }),
    );

    const tree = await getMenuWithItems(a.orgSlug, ids.menuId);
    expect(tree.isActive).toBe(false);
    expect(tree.categories[0]?.description).toEqual({ fr: "Faits maison" });
    expect(tree.categories[0]?.dishes[0]?.priceCents).toBe(9900);

    // null efface la description.
    unwrap(await updateCategory(a.orgSlug, { categoryId: ids.categoryId, description: null }));
    const after = await getMenuWithItems(a.orgSlug, ids.menuId);
    expect(after.categories[0]?.description).toBeNull();
  });

  it("supprime un plat, puis une catégorie, puis un menu (cascade)", async () => {
    const ids = await seedMenuA();

    unwrap(await deleteDish(a.orgSlug, { dishId: ids.dishId }));
    expect(await db.select().from(dishes).where(eq(dishes.id, ids.dishId))).toEqual([]);

    unwrap(await deleteCategory(a.orgSlug, { categoryId: ids.categoryId }));
    expect(await db.select().from(dishes).where(eq(dishes.id, ids.dish2Id))).toEqual([]);

    unwrap(await deleteMenu(a.orgSlug, { menuId: ids.menuId }));
    expect(await db.select().from(menus).where(eq(menus.id, ids.menuId))).toEqual([]);
  });
});

describe("ordre d'affichage", () => {
  it("réordonne les plats et les catégories", async () => {
    const ids = await seedMenuA();
    const { id: category2Id } = unwrap(
      await createCategory(a.orgSlug, { menuId: ids.menuId, name: { fr: "Desserts" } }),
    );

    unwrap(
      await reorderDishes(a.orgSlug, {
        categoryId: ids.categoryId,
        orderedIds: [ids.dish2Id, ids.dishId],
      }),
    );
    unwrap(
      await reorderCategories(a.orgSlug, {
        menuId: ids.menuId,
        orderedIds: [category2Id, ids.categoryId],
      }),
    );

    const tree = await getMenuWithItems(a.orgSlug, ids.menuId);
    expect(tree.categories.map((category) => category.id)).toEqual([category2Id, ids.categoryId]);
    expect(tree.categories[1]?.dishes.map((dish) => dish.id)).toEqual([ids.dish2Id, ids.dishId]);
  });

  it("réordonne les menus d'un restaurant", async () => {
    const first = await seedMenuA();
    const second = await seedMenuA();
    const all = (await getRestaurantMenus(a.orgSlug, a.restaurantId)).map((menu) => menu.id);
    const reversed = [...all].reverse();

    unwrap(await reorderMenus(a.orgSlug, { restaurantId: a.restaurantId, orderedIds: reversed }));

    const after = (await getRestaurantMenus(a.orgSlug, a.restaurantId)).map((menu) => menu.id);
    expect(after).toEqual(reversed);
    expect(after.indexOf(second.menuId)).toBeLessThan(after.indexOf(first.menuId));
  });

  it("refuse une liste incomplète, avec un intrus ou des doublons", async () => {
    const ids = await seedMenuA();

    expect(
      await reorderDishes(a.orgSlug, { categoryId: ids.categoryId, orderedIds: [ids.dishId] }),
    ).toEqual({ ok: false, error: "INVALID_ORDER" });

    expect(
      await reorderDishes(a.orgSlug, {
        categoryId: ids.categoryId,
        orderedIds: [ids.dishId, crypto.randomUUID()],
      }),
    ).toEqual({ ok: false, error: "INVALID_ORDER" });

    const duplicates = await reorderDishes(a.orgSlug, {
      categoryId: ids.categoryId,
      orderedIds: [ids.dishId, ids.dishId],
    });
    expect(duplicates.ok === false && duplicates.error).toBe("INVALID_INPUT");
  });
});

describe("rôles", () => {
  it("le staff peut marquer un plat épuisé, mais pas modifier le menu", async () => {
    const ids = await seedMenuA();

    as(staffA);
    unwrap(await setDishAvailability(a.orgSlug, { dishId: ids.dishId, isAvailable: false }));
    const [dish] = await db.select().from(dishes).where(eq(dishes.id, ids.dishId));
    expect(dish?.isAvailable).toBe(false);

    expect(
      await createMenu(a.orgSlug, { restaurantId: a.restaurantId, name: { fr: "X" } }),
    ).toEqual({ ok: false, error: "FORBIDDEN" });
    expect(await updateDish(a.orgSlug, { dishId: ids.dishId, priceCents: 1 })).toEqual({
      ok: false,
      error: "FORBIDDEN",
    });
    expect(await deleteMenu(a.orgSlug, { menuId: ids.menuId })).toEqual({
      ok: false,
      error: "FORBIDDEN",
    });

    // Le staff peut lire le menu.
    const tree = await getMenuWithItems(a.orgSlug, ids.menuId);
    expect(tree.id).toBe(ids.menuId);
  });

  it("sans session : UNAUTHENTICATED", async () => {
    as(null);
    expect(
      await createMenu(a.orgSlug, { restaurantId: a.restaurantId, name: { fr: "X" } }),
    ).toEqual({ ok: false, error: "UNAUTHENTICATED" });
  });
});

describe("validation", () => {
  it("refuse un nom vide, un prix flottant et une langue inconnue", async () => {
    const ids = await seedMenuA();

    const emptyName = await createMenu(a.orgSlug, {
      restaurantId: a.restaurantId,
      name: { fr: "  " },
    });
    expect(emptyName.ok === false && emptyName.error).toBe("INVALID_INPUT");

    const floatPrice = await createDish(a.orgSlug, {
      categoryId: ids.categoryId,
      name: { fr: "Thé" },
      priceCents: 12.5,
    });
    expect(floatPrice.ok === false && floatPrice.error).toBe("INVALID_INPUT");

    const unknownLang = await createCategory(a.orgSlug, {
      menuId: ids.menuId,
      name: { es: "Postres" },
    });
    expect(unknownLang.ok === false && unknownLang.error).toBe("INVALID_INPUT");

    const nothing = await updateDish(a.orgSlug, { dishId: ids.dishId });
    expect(nothing.ok === false && nothing.error).toBe("INVALID_INPUT");
  });
});

describe("isolation multi-tenant (B agit sur les données de A)", () => {
  const NOT_FOUND = { ok: false, error: "NOT_FOUND" };

  it("B ne peut ni lire, ni modifier, ni supprimer les données de A (NOT_FOUND)", async () => {
    const ids = await seedMenuA();
    as(b.userId);

    // Lecture
    await expect(getMenuWithItems(b.orgSlug, ids.menuId)).rejects.toMatchObject({ status: 404 });
    await expect(getRestaurantMenus(b.orgSlug, a.restaurantId)).rejects.toMatchObject({
      status: 404,
    });

    // Modification
    expect(await updateMenu(b.orgSlug, { menuId: ids.menuId, isActive: false })).toEqual(NOT_FOUND);
    expect(
      await updateCategory(b.orgSlug, { categoryId: ids.categoryId, name: { fr: "Piraté" } }),
    ).toEqual(NOT_FOUND);
    expect(await updateDish(b.orgSlug, { dishId: ids.dishId, priceCents: 1 })).toEqual(NOT_FOUND);
    expect(
      await setDishAvailability(b.orgSlug, { dishId: ids.dishId, isAvailable: false }),
    ).toEqual(NOT_FOUND);

    // Création sous un parent de A
    expect(
      await createMenu(b.orgSlug, { restaurantId: a.restaurantId, name: { fr: "Intrus" } }),
    ).toEqual(NOT_FOUND);
    expect(await createCategory(b.orgSlug, { menuId: ids.menuId, name: { fr: "Intrus" } })).toEqual(
      NOT_FOUND,
    );
    expect(
      await createDish(b.orgSlug, {
        categoryId: ids.categoryId,
        name: { fr: "Intrus" },
        priceCents: 1,
      }),
    ).toEqual(NOT_FOUND);

    // Réordonnancement
    expect(
      await reorderDishes(b.orgSlug, {
        categoryId: ids.categoryId,
        orderedIds: [ids.dish2Id, ids.dishId],
      }),
    ).toEqual(NOT_FOUND);
    expect(
      await reorderMenus(b.orgSlug, { restaurantId: a.restaurantId, orderedIds: [ids.menuId] }),
    ).toEqual(NOT_FOUND);

    // Suppression
    expect(await deleteDish(b.orgSlug, { dishId: ids.dishId })).toEqual(NOT_FOUND);
    expect(await deleteCategory(b.orgSlug, { categoryId: ids.categoryId })).toEqual(NOT_FOUND);
    expect(await deleteMenu(b.orgSlug, { menuId: ids.menuId })).toEqual(NOT_FOUND);

    // Les données de A sont intactes.
    as(a.userId);
    const tree = await getMenuWithItems(a.orgSlug, ids.menuId);
    expect(tree.isActive).toBe(true);
    expect(tree.categories[0]?.name).toEqual({ fr: "Plats", ar: "أطباق" });
    expect(
      tree.categories[0]?.dishes.map((dish) => [dish.id, dish.priceCents, dish.isAvailable]),
    ).toEqual([
      [ids.dishId, 9500, true],
      [ids.dish2Id, 11000, true],
    ]);
    expect(
      await db.select().from(categories).where(eq(categories.menuId, ids.menuId)),
    ).toHaveLength(1);
  });

  it("B ne peut pas agir sur l'organisation de A dont il n'est pas membre (FORBIDDEN)", async () => {
    const ids = await seedMenuA();
    as(b.userId);
    expect(await updateMenu(a.orgSlug, { menuId: ids.menuId, isActive: false })).toEqual({
      ok: false,
      error: "FORBIDDEN",
    });
    await expect(getMenuWithItems(a.orgSlug, ids.menuId)).rejects.toMatchObject({ status: 403 });
  });

  it("A ne voit jamais les menus de B", async () => {
    as(b.userId);
    const { id: menuB } = unwrap(
      await createMenu(b.orgSlug, { restaurantId: b.restaurantId, name: { fr: "Carte B" } }),
    );

    as(a.userId);
    const listA = await getRestaurantMenus(a.orgSlug, a.restaurantId);
    expect(listA.map((menu) => menu.id)).not.toContain(menuB);
    expect(listA.every((menu) => menu.organizationId === a.organizationId)).toBe(true);
    await expect(getMenuWithItems(a.orgSlug, menuB)).rejects.toMatchObject({ status: 404 });
  });
});
