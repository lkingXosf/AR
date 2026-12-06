import type { Metadata } from "next";

import { MENU_STRINGS, uiLocale } from "./i18n";
import type { PublicMenu } from "./types";

/**
 * Métadonnées du menu public : titre et description traduits, Open Graph au nom du restaurant.
 *
 * TODO(seo) : noindex pour l'instant. Un réglage « référencer mon menu » côté restaurant
 * (issue à créer) décidera de l'indexation ; tant qu'il n'existe pas, aucun menu n'est indexé.
 */
export function publicMenuMetadata(menu: PublicMenu | null, locale: string): Metadata {
  const strings = MENU_STRINGS[uiLocale(locale)];
  if (!menu) {
    return { title: strings.notFoundTitle, robots: { index: false, follow: false } };
  }
  const name = menu.restaurant.name;
  const title = strings.pageTitle(name);
  const description = strings.pageDescription(name);
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { type: "website", title, description, siteName: name, locale: uiLocale(locale) },
  };
}
