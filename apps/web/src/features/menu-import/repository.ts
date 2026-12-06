/**
 * Accès base de données de l'import de menus par IA.
 * TenantContext en premier paramètre, tenantWhere() sur chaque requête ; un import, un
 * restaurant ou un menu d'une autre organisation = NotFoundError (404).
 */
import { and, desc, eq, max } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  categories,
  dishes,
  menuImports,
  menus,
  restaurants,
  type MenuImportRow,
  type MenuImportSource,
  type MenuImportStatus,
} from "@/lib/db/schema";
import { firstInTenant, tenantWhere, type TenantContext } from "@/lib/db/tenant";
import type { LocalizedText } from "@/lib/localized-text";

export async function getImportRestaurant(ctx: TenantContext, restaurantId: string) {
  const rows = await db
    .select({
      id: restaurants.id,
      organizationId: restaurants.organizationId,
      currency: restaurants.currency,
      defaultLocale: restaurants.defaultLocale,
      enabledLocales: restaurants.enabledLocales,
    })
    .from(restaurants)
    .where(and(tenantWhere(restaurants, ctx), eq(restaurants.id, restaurantId)))
    .limit(1);
  return firstInTenant(rows, ctx, "Restaurant introuvable");
}

export async function insertImport(
  ctx: TenantContext,
  values: {
    id: string;
    restaurantId: string;
    source: MenuImportSource;
    sourceUrl: string | null;
    fileKeys: string[];
    translate: boolean;
  },
): Promise<void> {
  await db.insert(menuImports).values({
    ...values,
    organizationId: ctx.organizationId,
    createdBy: ctx.userId,
  });
}

export async function getImport(ctx: TenantContext, importId: string): Promise<MenuImportRow> {
  const rows = await db
    .select()
    .from(menuImports)
    .where(and(tenantWhere(menuImports, ctx), eq(menuImports.id, importId)))
    .limit(1);
  return firstInTenant(rows, ctx, "Import introuvable");
}

/** Dernier import en cours ou à vérifier d'un restaurant (reprise après navigation). */
export async function getLatestOpenImport(
  ctx: TenantContext,
  restaurantId: string,
): Promise<MenuImportRow | null> {
  const rows = await db
    .select()
    .from(menuImports)
    .where(and(tenantWhere(menuImports, ctx), eq(menuImports.restaurantId, restaurantId)))
    .orderBy(desc(menuImports.createdAt))
    .limit(1);
  const row = rows[0];
  return row && row.status !== "completed" ? row : null;
}

export async function updateImport(
  ctx: TenantContext,
  importId: string,
  patch: {
    status?: MenuImportStatus;
    progress?: number;
    result?: unknown;
    error?: string | null;
  },
): Promise<void> {
  await db
    .update(menuImports)
    .set(patch)
    .where(and(tenantWhere(menuImports, ctx), eq(menuImports.id, importId)));
}

export type ImportedCategory = {
  name: LocalizedText;
  dishes: { name: LocalizedText; description: LocalizedText | null; priceCents: number }[];
};

/**
 * Import EN TRANSACTION des catégories et plats vérifiés, à la suite du contenu existant :
 * dans le menu donné (même organisation ET même restaurant) ou dans un nouveau menu.
 * L'import passe à « completed » dans la même transaction : tout ou rien.
 */
export async function importIntoMenu(
  ctx: TenantContext,
  input: {
    importId: string;
    restaurantId: string;
    menuId: string | null;
    newMenuName: LocalizedText;
    categories: ImportedCategory[];
  },
): Promise<{ menuId: string; dishCount: number }> {
  return db.transaction(async (tx) => {
    let menuId = input.menuId;
    if (menuId) {
      const rows = await tx
        .select({ id: menus.id, organizationId: menus.organizationId })
        .from(menus)
        .where(
          and(
            tenantWhere(menus, ctx),
            eq(menus.id, menuId),
            eq(menus.restaurantId, input.restaurantId),
          ),
        )
        .limit(1);
      firstInTenant(rows, ctx, "Menu introuvable");
    } else {
      const [last] = await tx
        .select({ value: max(menus.position) })
        .from(menus)
        .where(and(tenantWhere(menus, ctx), eq(menus.restaurantId, input.restaurantId)));
      menuId = crypto.randomUUID();
      await tx.insert(menus).values({
        id: menuId,
        organizationId: ctx.organizationId,
        restaurantId: input.restaurantId,
        name: input.newMenuName,
        position: (last?.value ?? -1) + 1,
      });
    }

    const [lastCategory] = await tx
      .select({ value: max(categories.position) })
      .from(categories)
      .where(and(tenantWhere(categories, ctx), eq(categories.menuId, menuId)));
    let position = (lastCategory?.value ?? -1) + 1;
    let dishCount = 0;

    for (const category of input.categories) {
      const categoryId = crypto.randomUUID();
      await tx.insert(categories).values({
        id: categoryId,
        organizationId: ctx.organizationId,
        menuId,
        name: category.name,
        position: position++,
      });
      for (const [index, dish] of category.dishes.entries()) {
        await tx.insert(dishes).values({
          organizationId: ctx.organizationId,
          categoryId,
          name: dish.name,
          description: dish.description,
          priceCents: dish.priceCents,
          position: index,
        });
        dishCount += 1;
      }
    }

    await tx
      .update(menuImports)
      .set({ status: "completed", progress: 100, targetMenuId: menuId, completedAt: new Date() })
      .where(and(tenantWhere(menuImports, ctx), eq(menuImports.id, input.importId)));

    return { menuId, dishCount };
  });
}
