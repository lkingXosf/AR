import { defineRouting } from "next-intl/routing";

import { defaultLocale, locales } from "./config";

/**
 * Routage par langue (next-intl) : toutes les URL sont préfixées (/fr, /ar, /en).
 * Une URL sans langue est redirigée vers la langue du cookie NEXT_LOCALE, sinon celle
 * du navigateur (Accept-Language), sinon le français.
 */
export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "always",
});
