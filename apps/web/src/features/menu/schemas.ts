/**
 * CONTRAT DU MODULE MENU — PROPOSITION du binôme, à valider par la plateforme.
 *
 * Suit le workflow « contrat d'abord » : ces schémas décrivent les entrées des server actions
 * (actions.ts, à écrire côté plateforme) et la forme des données lues par le dashboard.
 * L'interface est construite dessus avec des données fictives (components/mock-menu-api.ts) ;
 * le branchement aux vraies actions ne changera que l'implémentation de MenuApi (types.ts).
 *
 * Rappel sécurité : l'organizationId ne fait JAMAIS partie de ces entrées (il vient de
 * requireTenant()), et chaque id reçu est filtré par organisation dans le repository.
 */
import { z } from "zod";

import { localizedTextSchema } from "@/lib/localized-text";

const id = z.uuid();

/** Étiquettes d'un plat, affichées en pictogrammes sur le menu public. */
export const DISH_TAGS = [
  "signature",
  "new",
  "vegetarian",
  "vegan",
  "spicy",
  "glutenFree",
  "halal",
] as const;
export type DishTag = (typeof DISH_TAGS)[number];

/** Prix en unités mineures (centimes) : 14500 = 145,00 MAD. Pas de flottants pour l'argent. */
export const priceSchema = z.number().int().min(0).max(100_000_000);

// --- Catégories -------------------------------------------------------------------------

export const categoryInputSchema = z.object({
  name: localizedTextSchema,
  description: localizedTextSchema.optional(),
  isVisible: z.boolean().default(true),
});

export const createCategorySchema = categoryInputSchema.extend({ restaurantId: id });
export const updateCategorySchema = categoryInputSchema.partial().extend({ categoryId: id });
export const deleteCategorySchema = z.object({ categoryId: id });

// --- Plats ------------------------------------------------------------------------------

export const dishInputSchema = z.object({
  name: localizedTextSchema,
  description: localizedTextSchema.optional(),
  price: priceSchema,
  tags: z.array(z.enum(DISH_TAGS)).max(DISH_TAGS.length).default([]),
  isAvailable: z.boolean().default(true),
  /** Clé de stockage de la photo (renvoyée par l'upload), null pour la retirer. */
  photoKey: z.string().max(512).nullable().optional(),
});

export const createDishSchema = dishInputSchema.extend({ categoryId: id });
export const updateDishSchema = dishInputSchema.partial().extend({
  dishId: id,
  /** Déplacer le plat dans une autre catégorie du même restaurant. */
  categoryId: id.optional(),
});
export const deleteDishSchema = z.object({ dishId: id });
export const setDishAvailabilitySchema = z.object({ dishId: id, isAvailable: z.boolean() });

// --- Ordre (glisser-déposer) ------------------------------------------------------------

/** Nouvel ordre complet des catégories d'un restaurant (position = index dans la liste). */
export const reorderCategoriesSchema = z.object({
  restaurantId: id,
  categoryIds: z.array(id).min(1).max(200),
});

/** Nouvel ordre complet des plats d'une catégorie. */
export const reorderDishesSchema = z.object({
  categoryId: id,
  dishIds: z.array(id).max(500),
});

export type CategoryInput = z.input<typeof categoryInputSchema>;
export type CreateCategoryInput = z.input<typeof createCategorySchema>;
export type UpdateCategoryInput = z.input<typeof updateCategorySchema>;
export type DishInput = z.input<typeof dishInputSchema>;
export type CreateDishInput = z.input<typeof createDishSchema>;
export type UpdateDishInput = z.input<typeof updateDishSchema>;
export type ReorderCategoriesInput = z.input<typeof reorderCategoriesSchema>;
export type ReorderDishesInput = z.input<typeof reorderDishesSchema>;
