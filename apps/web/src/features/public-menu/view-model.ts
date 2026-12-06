/**
 * Prépare le menu public pour l'affichage dans UNE langue : textes résolus (avec repli),
 * prix formatés, ancres des catégories. Aucune donnée n'est ajoutée : tout vient de PublicMenu.
 */
import { MENU_STRINGS, pickText, priceFormatter, uiLocale, type ResolvedText } from "./i18n";
import type { PublicMenu } from "./types";

export type DishView = {
  id: string;
  name: ResolvedText;
  description: ResolvedText | null;
  price: string;
  isAvailable: boolean;
  imageUrl: string | null;
  imageAlt: string;
};

export type CategoryView = {
  id: string;
  anchor: string;
  name: ResolvedText;
  description: ResolvedText | null;
  dishes: DishView[];
};

export type MenuSectionView = {
  id: string;
  name: ResolvedText;
  categories: CategoryView[];
};

export type MenuView = {
  locale: ReturnType<typeof uiLocale>;
  restaurantName: string;
  sections: MenuSectionView[];
  categories: CategoryView[];
};

const UNNAMED: ResolvedText = { value: "", lang: "" };

export function buildMenuView(menu: PublicMenu, locale: string): MenuView {
  const lang = uiLocale(locale);
  const fallback = menu.restaurant.defaultLocale;
  const formatPrice = priceFormatter(menu, lang);
  const strings = MENU_STRINGS[lang];

  const sections = menu.menus.map((section) => ({
    id: section.id,
    name: pickText(section.name, lang, fallback) ?? UNNAMED,
    categories: section.categories.map((category) => ({
      id: category.id,
      anchor: `categorie-${category.id}`,
      name: pickText(category.name, lang, fallback) ?? UNNAMED,
      description: pickText(category.description, lang, fallback),
      dishes: category.dishes.map((dish) => {
        const name = pickText(dish.name, lang, fallback) ?? UNNAMED;
        return {
          id: dish.id,
          name,
          description: pickText(dish.description, lang, fallback),
          price: formatPrice(dish.priceCents),
          isAvailable: dish.isAvailable,
          imageUrl: dish.imageUrl,
          imageAlt: strings.photoOf(name.value),
        };
      }),
    })),
  }));

  return {
    locale: lang,
    restaurantName: menu.restaurant.name,
    sections,
    categories: sections.flatMap((section) => section.categories),
  };
}
