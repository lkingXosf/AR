"use server";

/**
 * Server actions du menu (dashboard). Contrat pour le front : README.md du module.
 *
 * Ordre IMPOSÉ dans chaque action : requireTenant(orgSlug, rôle) → validation Zod →
 * repository (qui relit chaque parent et chaque id avec tenantWhere()).
 *
 * Rôles :
 *  - manager (et owner) : créer, modifier, supprimer, réordonner menus, catégories et plats ;
 *  - staff : seulement marquer un plat disponible / épuisé (opération de service).
 *
 * Une ressource d'une autre organisation renvoie NOT_FOUND (existence non révélée).
 */
import { appErrorCode, fail, invalidInput, ok, type ActionResult } from "@/lib/actions";
import { requireTenant } from "@/lib/db/tenant";

import * as repository from "./repository";
import {
  createCategorySchema,
  createDishSchema,
  createMenuSchema,
  deleteCategorySchema,
  deleteDishSchema,
  deleteMenuSchema,
  reorderCategoriesSchema,
  reorderDishesSchema,
  reorderMenusSchema,
  setDishAvailabilitySchema,
  updateCategorySchema,
  updateDishSchema,
  updateMenuSchema,
} from "./schemas";
import type { CreateResult, MutationResult, ReorderResult } from "./types";

/** Convertit les erreurs attendues (401, 403, 404) en codes ; relance toute autre erreur. */
async function run<T, E extends string>(
  action: () => Promise<ActionResult<T, E>>,
): Promise<ActionResult<T, E>> {
  try {
    return await action();
  } catch (error) {
    const code = appErrorCode(error);
    if (code) return fail(code as E);
    throw error;
  }
}

// --- Menus ---------------------------------------------------------------------------

export async function createMenu(orgSlug: string, input: unknown): Promise<CreateResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = createMenuSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    return ok({ id: await repository.createMenu(ctx, parsed.data) });
  });
}

export async function updateMenu(orgSlug: string, input: unknown): Promise<MutationResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = updateMenuSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    await repository.updateMenu(ctx, parsed.data);
    return ok();
  });
}

export async function deleteMenu(orgSlug: string, input: unknown): Promise<MutationResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = deleteMenuSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    await repository.deleteMenu(ctx, parsed.data.menuId);
    return ok();
  });
}

export async function reorderMenus(orgSlug: string, input: unknown): Promise<ReorderResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = reorderMenusSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    const done = await repository.reorderMenus(
      ctx,
      parsed.data.restaurantId,
      parsed.data.orderedIds,
    );
    return done ? ok() : fail("INVALID_ORDER");
  });
}

// --- Catégories ----------------------------------------------------------------------

export async function createCategory(orgSlug: string, input: unknown): Promise<CreateResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = createCategorySchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    return ok({ id: await repository.createCategory(ctx, parsed.data) });
  });
}

export async function updateCategory(orgSlug: string, input: unknown): Promise<MutationResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = updateCategorySchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    await repository.updateCategory(ctx, parsed.data);
    return ok();
  });
}

export async function deleteCategory(orgSlug: string, input: unknown): Promise<MutationResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = deleteCategorySchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    await repository.deleteCategory(ctx, parsed.data.categoryId);
    return ok();
  });
}

export async function reorderCategories(orgSlug: string, input: unknown): Promise<ReorderResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = reorderCategoriesSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    const done = await repository.reorderCategories(
      ctx,
      parsed.data.menuId,
      parsed.data.orderedIds,
    );
    return done ? ok() : fail("INVALID_ORDER");
  });
}

// --- Plats ---------------------------------------------------------------------------

export async function createDish(orgSlug: string, input: unknown): Promise<CreateResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = createDishSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    return ok({ id: await repository.createDish(ctx, parsed.data) });
  });
}

export async function updateDish(orgSlug: string, input: unknown): Promise<MutationResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = updateDishSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    await repository.updateDish(ctx, parsed.data);
    return ok();
  });
}

export async function deleteDish(orgSlug: string, input: unknown): Promise<MutationResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = deleteDishSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    await repository.deleteDish(ctx, parsed.data.dishId);
    return ok();
  });
}

/** Plat disponible / épuisé : ouvert au staff (rôle minimum), contrairement au reste. */
export async function setDishAvailability(
  orgSlug: string,
  input: unknown,
): Promise<MutationResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "staff");
    const parsed = setDishAvailabilitySchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    await repository.setDishAvailability(ctx, parsed.data.dishId, parsed.data.isAvailable);
    return ok();
  });
}

export async function reorderDishes(orgSlug: string, input: unknown): Promise<ReorderResult> {
  return run(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = reorderDishesSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    const done = await repository.reorderDishes(
      ctx,
      parsed.data.categoryId,
      parsed.data.orderedIds,
    );
    return done ? ok() : fail("INVALID_ORDER");
  });
}
