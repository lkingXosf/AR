/**
 * Lectures du menu public (sans session). Les entrées viennent de l'URL : elles sont validées
 * avant tout accès à la base ; une entrée invalide donne le même résultat qu'un menu absent.
 * TODO(cache) : voir README.md (aucun pattern "use cache" dans le projet pour l'instant).
 */
import {
  getPublicDishImageKey,
  getPublicDishModelKey,
  getPublicDishModelsBySlug,
  getPublicMenuBySlug,
  publicDishModelUrl,
} from "./repository";
import { dishIdSchema, restaurantSlugSchema } from "./schemas";
import type { PublicMenu } from "./types";
import type { PublicMenuViewData } from "./view-types";

/** Menu public d'un restaurant publié ; null si slug invalide, inconnu ou non publié. */
export async function getPublicMenu(slug: string): Promise<PublicMenu | null> {
  const parsed = restaurantSlugSchema.safeParse(slug);
  return parsed.success ? getPublicMenuBySlug(parsed.data) : null;
}

/**
 * Clé de stockage de la photo publique d'un plat visible ; null sinon.
 * Serveur uniquement (route /api/public-menu/[slug]/dishes/[dishId]/image).
 */
export async function getPublicDishImage(slug: string, dishId: string): Promise<string | null> {
  const parsedSlug = restaurantSlugSchema.safeParse(slug);
  const parsedDishId = dishIdSchema.safeParse(dishId);
  if (!parsedSlug.success || !parsedDishId.success) return null;
  return getPublicDishImageKey(parsedSlug.data, parsedDishId.data);
}

/** Clé du .glb public d'un plat visible ; null sinon (route /api/public-menu/.../model). */
export async function getPublicDishModel(slug: string, dishId: string): Promise<string | null> {
  const parsedSlug = restaurantSlugSchema.safeParse(slug);
  const parsedDishId = dishIdSchema.safeParse(dishId);
  if (!parsedSlug.success || !parsedDishId.success) return null;
  return getPublicDishModelKey(parsedSlug.data, parsedDishId.data);
}

/**
 * Menu public + modèle 3D de chaque plat qui en a un (données de la page /m/[slug]).
 * null si slug invalide, inconnu ou non publié.
 */
export async function getPublicMenuWithModels(slug: string): Promise<PublicMenuViewData | null> {
  const parsed = restaurantSlugSchema.safeParse(slug);
  if (!parsed.success) return null;
  const [menu, models] = await Promise.all([
    getPublicMenuBySlug(parsed.data),
    getPublicDishModelsBySlug(parsed.data),
  ]);
  if (!menu) return null;
  return {
    restaurant: menu.restaurant,
    menus: menu.menus.map((section) => ({
      ...section,
      categories: section.categories.map((category) => ({
        ...category,
        dishes: category.dishes.map((dish) => {
          const model = models[dish.id];
          return model
            ? {
                ...dish,
                model: {
                  glbUrl: publicDishModelUrl(parsed.data, dish.id),
                  usdzUrl: null,
                  posterUrl: dish.imageUrl,
                  realWidthCm: model.realWidthCm,
                },
              }
            : dish;
        }),
      })),
    })),
  };
}
