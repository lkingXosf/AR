/**
 * Montants en unités mineures (centimes) : jamais de flottants pour stocker de l'argent.
 * Toutes les devises utilisées (MAD, EUR, USD) ont 2 décimales.
 */

/** "145", "145,5", "145.50", " 1 450,00 " -> centimes ; null si invalide. */
export function parsePrice(input: string): number | null {
  const normalized = input.replace(/[\s  ]/g, "").replace(",", ".");
  if (!/^\d{1,9}(\.\d{0,2})?$/.test(normalized)) return null;
  const [units = "0", decimals = ""] = normalized.split(".");
  return Number(units) * 100 + Number(decimals.padEnd(2, "0"));
}

/** Centimes -> valeur d'un champ de saisie ("145" ou "145.50"). */
export function priceToInput(cents: number): string {
  const units = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? String(units) : `${units}.${String(rest).padStart(2, "0")}`;
}

/** Centimes -> nombre décimal pour Intl.NumberFormat (affichage uniquement). */
export function centsToAmount(cents: number): number {
  return cents / 100;
}
