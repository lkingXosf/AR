/**
 * Lecture du menu public (sans compte, via QR code) : seule exception documentée à
 * requireTenant() (docs/security.md, § 5). Lecture seule, par slug, restaurants publiés.
 */
import { DEMO_MENU, DEMO_RESTAURANT_SLUG, type RestaurantMenu } from "@/features/menu";
import { defaultLocale, isLocale } from "@/i18n/config";

import { getPublishedRestaurantBySlug } from "./repository";
import type { PublicMenu } from "./types";

/** Menu complet (dashboard) -> menu public : catégories visibles, tri, champs publics seulement. */
export function toPublicMenu(menu: RestaurantMenu): PublicMenu {
  const { restaurant } = menu;
  return {
    restaurant: {
      name: restaurant.name,
      slug: restaurant.slug,
      currency: restaurant.currency,
      defaultLocale: restaurant.defaultLocale,
      enabledLocales: restaurant.enabledLocales,
    },
    categories: [...menu.categories]
      .filter((category) => category.isVisible)
      .sort((a, b) => a.position - b.position)
      .map((category) => ({
        id: category.id,
        name: category.name,
        description: category.description,
        dishes: [...category.dishes]
          .sort((a, b) => a.position - b.position)
          .map((dish) => ({
            id: dish.id,
            name: dish.name,
            description: dish.description,
            price: dish.price,
            tags: dish.tags,
            isAvailable: dish.isAvailable,
            photoUrl: dish.photoUrl,
            model: dish.model && {
              glbUrl: dish.model.glbUrl,
              usdzUrl: dish.model.usdzUrl,
              posterUrl: dish.model.posterUrl,
              realWidthCm: dish.model.realWidthCm,
            },
          })),
      })),
  };
}

/** Menu public d'un restaurant publié ; null si introuvable ou non publié. */
export async function getPublicMenu(slug: string): Promise<PublicMenu | null> {
  // Restaurant de démonstration : disponible sans base de données.
  if (slug === DEMO_RESTAURANT_SLUG) return toPublicMenu(DEMO_MENU);

  const restaurant = await getPublishedRestaurantBySlug(slug);
  if (!restaurant) return null;

  const enabledLocales = restaurant.enabledLocales.filter(isLocale);
  const restaurantDefault = isLocale(restaurant.defaultLocale)
    ? restaurant.defaultLocale
    : defaultLocale;

  return {
    restaurant: {
      ...restaurant,
      defaultLocale: restaurantDefault,
      enabledLocales: enabledLocales.length > 0 ? enabledLocales : [restaurantDefault],
    },
    // TODO(public-menu) : catégories et plats publiés via le repository public (plateforme).
    categories: [],
  };
}
