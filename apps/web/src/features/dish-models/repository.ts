/**
 * Accès base de données du module dish-models (modèles 3D des plats).
 *
 * Règles (docs/security.md) : TenantContext en premier paramètre, tenantWhere() sur CHAQUE
 * requête (y compris chaque table jointe), ressource d'une autre organisation = NotFoundError.
 * Un plat n'est associé à un modèle que s'il appartient à la même organisation ET au même
 * restaurant que le modèle.
 */
import { and, asc, desc, eq, ne } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  categories,
  dishes,
  dishModels,
  menus,
  type DishModelRow,
  type LocalizedText,
  type NewDishModelRow,
} from "@/lib/db/schema";
import { firstInTenant, tenantWhere, type TenantContext } from "@/lib/db/tenant";
import { NotFoundError } from "@/lib/errors";

export async function listModels(
  ctx: TenantContext,
  restaurantId: string,
): Promise<DishModelRow[]> {
  return db
    .select()
    .from(dishModels)
    .where(and(tenantWhere(dishModels, ctx), eq(dishModels.restaurantId, restaurantId)))
    .orderBy(desc(dishModels.createdAt));
}

export async function getModel(ctx: TenantContext, modelId: string): Promise<DishModelRow> {
  const rows = await db
    .select()
    .from(dishModels)
    .where(and(tenantWhere(dishModels, ctx), eq(dishModels.id, modelId)))
    .limit(1);
  return firstInTenant(rows, ctx, "Modèle introuvable");
}

/** Plats d'un restaurant (tous menus), pour le choix du plat associé. */
export async function listRestaurantDishes(
  ctx: TenantContext,
  restaurantId: string,
): Promise<{ id: string; name: LocalizedText }[]> {
  return db
    .select({ id: dishes.id, name: dishes.name })
    .from(dishes)
    .innerJoin(categories, and(eq(categories.id, dishes.categoryId), tenantWhere(categories, ctx)))
    .innerJoin(menus, and(eq(menus.id, categories.menuId), tenantWhere(menus, ctx)))
    .where(and(tenantWhere(dishes, ctx), eq(menus.restaurantId, restaurantId)))
    .orderBy(asc(menus.position), asc(categories.position), asc(dishes.position));
}

/** Vérifie qu'un plat appartient au restaurant donné, dans l'organisation du contexte. */
async function assertDishInRestaurant(
  ctx: TenantContext,
  dishId: string,
  restaurantId: string,
): Promise<void> {
  const rows = await db
    .select({ id: dishes.id })
    .from(dishes)
    .innerJoin(categories, and(eq(categories.id, dishes.categoryId), tenantWhere(categories, ctx)))
    .innerJoin(menus, and(eq(menus.id, categories.menuId), tenantWhere(menus, ctx)))
    .where(
      and(tenantWhere(dishes, ctx), eq(dishes.id, dishId), eq(menus.restaurantId, restaurantId)),
    )
    .limit(1);
  if (rows.length === 0) throw new NotFoundError("Plat introuvable");
}

export async function insertModel(
  ctx: TenantContext,
  values: Omit<NewDishModelRow, "id" | "organizationId" | "createdAt" | "updatedAt">,
): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(dishModels).values({ ...values, id, organizationId: ctx.organizationId });
  return id;
}

/**
 * Associe le modèle à un plat (et le détache de tout autre modèle de ce plat), et/ou change
 * sa largeur réelle.
 */
export async function updateModel(
  ctx: TenantContext,
  modelId: string,
  patch: { dishId?: string | null; realWidthCm?: number | null },
): Promise<void> {
  const model = await getModel(ctx, modelId);
  if (patch.dishId) await assertDishInRestaurant(ctx, patch.dishId, model.restaurantId);

  await db.transaction(async (tx) => {
    if (patch.dishId) {
      // Un plat n'a qu'un modèle : l'ancien modèle du plat est détaché.
      await tx
        .update(dishModels)
        .set({ dishId: null })
        .where(
          and(
            tenantWhere(dishModels, ctx),
            eq(dishModels.dishId, patch.dishId),
            ne(dishModels.id, model.id),
          ),
        );
    }
    await tx
      .update(dishModels)
      .set({
        ...(patch.dishId !== undefined && { dishId: patch.dishId }),
        ...(patch.realWidthCm !== undefined && { realWidthCm: patch.realWidthCm }),
      })
      .where(and(tenantWhere(dishModels, ctx), eq(dishModels.id, model.id)));
  });
}

/** Supprime le modèle et renvoie la clé du fichier à effacer du stockage. */
export async function deleteModel(ctx: TenantContext, modelId: string): Promise<string> {
  const model = await getModel(ctx, modelId);
  await db.delete(dishModels).where(and(tenantWhere(dishModels, ctx), eq(dishModels.id, model.id)));
  return model.fileKey;
}
