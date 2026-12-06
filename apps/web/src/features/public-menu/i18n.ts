/**
 * Textes de l'interface du menu public et mise en forme des données (langue, prix).
 * Fonctions pures, partagées par les composants serveur et client du module.
 */
import { defaultLocale, isLocale, rtlLocales, type Locale } from "@/i18n/config";
import type { LocalizedText } from "@/lib/db/schema/menu";

import type { PublicMenu } from "./types";

type MenuStrings = {
  /** Nom de la langue dans cette langue (sélecteur). */
  languageName: string;
  /** Petit libellé au-dessus du nom du restaurant. */
  menuLabel: string;
  languages: string;
  categories: string;
  soldOut: string;
  close: string;
  emptyMenu: string;
  /** Titre de l'onglet : « Menu · {restaurant} ». */
  pageTitle: (restaurant: string) => string;
  pageDescription: (restaurant: string) => string;
  notFoundTitle: string;
  notFoundBody: string;
  photoOf: (dish: string) => string;
};

export const MENU_STRINGS: Record<Locale, MenuStrings> = {
  fr: {
    languageName: "Français",
    menuLabel: "Menu",
    languages: "Langue",
    categories: "Catégories",
    soldOut: "Épuisé",
    close: "Fermer",
    emptyMenu: "Le menu n'est pas encore disponible.",
    pageTitle: (restaurant) => `Menu · ${restaurant}`,
    pageDescription: (restaurant) => `Le menu de ${restaurant} : plats, descriptions et prix.`,
    notFoundTitle: "Menu introuvable",
    notFoundBody:
      "Ce menu n'existe pas ou n'est pas encore publié. Vérifiez le QR code ou demandez au personnel.",
    photoOf: (dish) => `Photo : ${dish}`,
  },
  ar: {
    languageName: "العربية",
    menuLabel: "القائمة",
    languages: "اللغة",
    categories: "الأقسام",
    soldOut: "نفد",
    close: "إغلاق",
    emptyMenu: "القائمة غير متوفرة بعد.",
    pageTitle: (restaurant) => `القائمة · ${restaurant}`,
    pageDescription: (restaurant) => `قائمة ${restaurant}: الأطباق والأوصاف والأسعار.`,
    notFoundTitle: "القائمة غير موجودة",
    notFoundBody: "هذه القائمة غير موجودة أو لم تُنشر بعد. تحقق من رمز QR أو اسأل الطاقم.",
    photoOf: (dish) => `صورة: ${dish}`,
  },
  en: {
    languageName: "English",
    menuLabel: "Menu",
    languages: "Language",
    categories: "Categories",
    soldOut: "Sold out",
    close: "Close",
    emptyMenu: "The menu is not available yet.",
    pageTitle: (restaurant) => `Menu · ${restaurant}`,
    pageDescription: (restaurant) => `The menu of ${restaurant}: dishes, descriptions and prices.`,
    notFoundTitle: "Menu not found",
    notFoundBody:
      "This menu does not exist or is not published yet. Check the QR code or ask the staff.",
    photoOf: (dish) => `Photo: ${dish}`,
  },
};

/** Langue de l'interface d'après l'URL (langue inconnue : langue par défaut de l'app). */
export function uiLocale(locale: string): Locale {
  return isLocale(locale) ? locale : defaultLocale;
}

export function directionOf(locale: string): "rtl" | "ltr" {
  return rtlLocales.includes(uiLocale(locale)) ? "rtl" : "ltr";
}

/** Texte affiché et sa langue réelle (pour l'attribut lang quand on a dû se replier). */
export type ResolvedText = { value: string; lang: string };

/**
 * Texte traduisible dans la langue de l'URL, sinon la langue par défaut du restaurant,
 * sinon la première langue disponible. null si le texte est vide.
 */
export function pickText(
  text: LocalizedText | null | undefined,
  locale: string,
  fallbackLocale: string,
): ResolvedText | null {
  if (!text) return null;
  const entries = text as Record<string, string | undefined>;
  for (const lang of [locale, fallbackLocale]) {
    const value = entries[lang]?.trim();
    if (value) return { value, lang };
  }
  for (const [lang, raw] of Object.entries(entries)) {
    const value = raw?.trim();
    if (value) return { value, lang };
  }
  return null;
}

/** Langues proposées par le restaurant, limitées à celles de l'app, dans l'ordre du restaurant. */
export function menuLocales(menu: PublicMenu): Locale[] {
  const enabled = menu.restaurant.enabledLocales.filter(isLocale);
  return enabled.length > 0 ? enabled : [uiLocale(menu.restaurant.defaultLocale)];
}

/** Balise BCP 47 des prix : chiffres latins en arabe (usage marocain, cohérent avec les menus imprimés). */
const NUMBER_LOCALE: Record<Locale, string> = {
  fr: "fr-FR",
  en: "en-GB",
  ar: "ar-MA-u-nu-latn",
};

/**
 * Formateur des prix d'un menu (Intl.NumberFormat, devise du restaurant). Un seul format pour
 * tout le menu : sans décimales si tous les prix sont entiers, sinon deux décimales partout.
 */
export function priceFormatter(menu: PublicMenu, locale: string): (priceCents: number) => string {
  const allWhole = menu.menus.every((section) =>
    section.categories.every((category) =>
      category.dishes.every((dish) => dish.priceCents % 100 === 0),
    ),
  );
  const format = new Intl.NumberFormat(NUMBER_LOCALE[uiLocale(locale)], {
    style: "currency",
    currency: menu.restaurant.currency,
    minimumFractionDigits: allWhole ? 0 : 2,
    maximumFractionDigits: allWhole ? 0 : 2,
  });
  return (priceCents) => format.format(priceCents / 100);
}
