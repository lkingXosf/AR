import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";

import { routing } from "./routing";

/** Langue du segment [locale] (next/root-params), ou null hors d'une page (ex. Server Action). */
async function segmentLocale(): Promise<string | undefined> {
  try {
    return await rootLocale();
  } catch {
    return undefined;
  }
}

/**
 * Configuration next-intl de chaque requête serveur.
 * La langue vient du segment racine [locale] ; dans une Server Action, passer la langue
 * explicitement : getTranslations({ locale, namespace }).
 */
export default getRequestConfig(async ({ locale }) => {
  const candidate = locale ?? (await segmentLocale());
  const resolved = hasLocale(routing.locales, candidate) ? candidate : routing.defaultLocale;

  return {
    locale: resolved,
    messages: (await import(`../messages/${resolved}.json`)).default,
  };
});
