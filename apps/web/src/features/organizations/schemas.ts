import { z } from "zod";

/**
 * Slug d'organisation : utilisé dans l'URL du dashboard (/[locale]/app/[org]).
 * Lettres minuscules, chiffres et tirets, sans tiret au début ni à la fin.
 */
export const ORGANIZATION_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(1).max(191),
  slug: z.string().min(2).max(64).regex(ORGANIZATION_SLUG_PATTERN),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;

/** Propose un slug à partir d'un nom : "Dar Atlas Café" -> "dar-atlas-cafe". */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}
