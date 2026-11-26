import { z } from "zod";

import { locales, type Locale } from "@/i18n/config";

/**
 * Texte multilingue stocké en JSON en base (ex. dishes.name) : { fr: "...", ar: "...", en: "..." }.
 * Toutes les langues sont facultatives ; la langue par défaut du restaurant doit être remplie.
 */
export type LocalizedText = Partial<Record<Locale, string>>;

export const localizedTextSchema = z
  .object(Object.fromEntries(locales.map((locale) => [locale, z.string().trim().max(2000)])))
  .partial()
  .transform((value) =>
    // Les chaînes vides sont retirées : "" = traduction absente.
    Object.fromEntries(Object.entries(value).filter(([, text]) => text)),
  ) as unknown as z.ZodType<LocalizedText, LocalizedText>;

/** Exige une valeur non vide dans la langue donnée (langue par défaut du restaurant). */
export function requireLocale(text: LocalizedText, locale: Locale): boolean {
  return Boolean(text[locale]?.trim());
}

/**
 * Texte dans la langue demandée, sinon dans la langue de repli (langue par défaut du
 * restaurant), sinon la première traduction disponible.
 */
export function localize(
  text: LocalizedText | null | undefined,
  locale: Locale,
  fallback?: Locale,
): string {
  if (!text) return "";
  return (
    text[locale] ??
    (fallback ? text[fallback] : undefined) ??
    Object.values(text).find((value) => value) ??
    ""
  );
}
