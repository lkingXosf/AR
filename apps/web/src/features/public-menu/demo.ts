import { DEMO_MENU, DEMO_RESTAURANT_SLUG, type EditorMenu } from "@/features/menu";

import type { PublicMenuViewData } from "./view-types";

export { DEMO_RESTAURANT_SLUG };

/**
 * Menu de démonstration au format de la page publique (/[locale]/m/demo), sans base de données.
 * Mêmes règles que getPublicMenu : catégories masquées et vides omises, ordre par position.
 */
export function toDemoPublicMenu(menu: EditorMenu = DEMO_MENU): PublicMenuViewData {
  const { restaurant } = menu;
  const categories = [...menu.categories]
    .filter((category) => category.isVisible && category.dishes.length > 0)
    .sort((a, b) => a.position - b.position)
    .map((category) => ({
      id: category.id,
      name: category.name,
      description: Object.keys(category.description).length ? category.description : null,
      dishes: [...category.dishes]
        .sort((a, b) => a.position - b.position)
        .map((dish) => ({
          id: dish.id,
          name: dish.name,
          description: Object.keys(dish.description).length ? dish.description : null,
          priceCents: dish.price,
          isAvailable: dish.isAvailable,
          imageUrl: dish.photoUrl,
          tags: dish.tags,
          model: dish.model && {
            glbUrl: dish.model.glbUrl,
            usdzUrl: dish.model.usdzUrl,
            posterUrl: dish.model.posterUrl,
            realWidthCm: dish.model.realWidthCm,
          },
        })),
    }));

  return {
    restaurant: {
      name: restaurant.name,
      slug: restaurant.slug,
      currency: restaurant.currency,
      defaultLocale: restaurant.defaultLocale,
      enabledLocales: restaurant.enabledLocales,
    },
    menus: [{ id: "demo-menu", name: { fr: "Carte", ar: "القائمة", en: "Menu" }, categories }],
  };
}
