import { z } from "zod";

const localeEnum = z.enum(["fr", "ar", "en"]);
const text = (max: number) => z.string().trim().max(max);

/** Menu vérifié renvoyé par l'écran de vérification (revalidé côté serveur). */
export const reviewedMenuSchema = z.object({
  language: localeEnum,
  currency: z.string().max(3).nullable(),
  categories: z
    .array(
      z.object({
        name: text(120).min(1),
        translations: z.partialRecord(localeEnum, text(120)).optional(),
        dishes: z
          .array(
            z.object({
              name: text(120).min(1),
              description: text(1000),
              /** Un prix est obligatoire pour importer un plat (centimes). */
              price: z.number().int().min(0).max(100_000_000),
              page: z.number().int().min(1),
              confidence: z.object({
                name: z.number(),
                description: z.number(),
                price: z.number(),
              }),
              translations: z
                .partialRecord(localeEnum, z.object({ name: text(120), description: text(1000) }))
                .optional(),
            }),
          )
          .min(1)
          .max(500),
      }),
    )
    .min(1)
    .max(100),
});

export const confirmImportSchema = z.object({
  importId: z.uuid(),
  /** Menu existant du restaurant, ou null pour créer un nouveau menu. */
  menuId: z.uuid().nullable(),
  menu: reviewedMenuSchema,
});

export type ConfirmImportInput = z.infer<typeof confirmImportSchema>;
