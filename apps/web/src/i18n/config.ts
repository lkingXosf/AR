/**
 * Langues de l'application. Source unique, partagée par next-intl (routing.ts),
 * le proxy et les layouts. Sans dépendance : importable partout (client, serveur, proxy).
 */
export const locales = ["fr", "ar", "en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "fr";

/** Langues écrites de droite à gauche. */
export const rtlLocales: readonly Locale[] = ["ar"];

/** Nom de chaque langue dans sa propre langue (sélecteur de langue). */
export const localeNames: Record<Locale, string> = {
  fr: "Français",
  ar: "العربية",
  en: "English",
};

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

export function localeDirection(locale: Locale): "rtl" | "ltr" {
  return rtlLocales.includes(locale) ? "rtl" : "ltr";
}
