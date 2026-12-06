import { z } from "zod";

/** Entrées des actions du module (jamais d'organizationId : il vient de requireTenant()). */
export const dishModelIdSchema = z.uuid();

/** Largeur réelle du plat en cm (arrondie) ; null = échelle d'origine du fichier. */
export const realWidthCmSchema = z.number().int().min(1).max(200).nullable();

export const updateDishModelSchema = z
  .object({
    modelId: dishModelIdSchema,
    /** Plat associé (même restaurant) ; null = détacher. */
    dishId: z.uuid().nullable().optional(),
    realWidthCm: realWidthCmSchema.optional(),
  })
  .refine((value) => value.dishId !== undefined || value.realWidthCm !== undefined, {
    message: "aucun champ à modifier",
  });

export const deleteDishModelSchema = z.object({ modelId: dishModelIdSchema });

export type UpdateDishModelInput = z.infer<typeof updateDishModelSchema>;
