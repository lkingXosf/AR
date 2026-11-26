/**
 * QR codes du menu public.
 *
 * Les URL n'ont PAS de préfixe de langue (/m/slug) : le proxy redirige chaque client vers
 * sa langue (cookie, puis langue du téléphone). Un même QR code sert donc tous les clients.
 * Le numéro de table est passé en paramètre (?table=) pour les statistiques et la commande.
 */
export function publicMenuUrl(appUrl: string, slug: string, table?: string): string {
  const url = new URL(`/m/${encodeURIComponent(slug)}`, appUrl);
  if (table) url.searchParams.set("table", table);
  return url.toString();
}

/** Plage de tables « de 1 à 12 » -> ["1", ..., "12"]. */
export function tableRange(from: number, to: number): string[] | null {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > 500 || from > to) {
    return null;
  }
  return Array.from({ length: to - from + 1 }, (_, index) => String(from + index));
}
