/**
 * Propose un slug à partir d'un nom : "Dar Atlas Café" -> "dar-atlas-cafe".
 * Compatible avec organizationSlugSchema (lib/validation.ts) : a-z, 0-9 et tirets, 48 max.
 */
export function slugify(value: string, maxLength = 48): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/, "");
}
