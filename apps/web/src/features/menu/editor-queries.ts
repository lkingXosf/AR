/**
 * Données de l'éditeur du dashboard (Server Components), construites à partir des queries du
 * module (requireTenant() appliqué par chacune).
 */
import { getRestaurantModels } from "@/features/dish-models";
import { getOrganizationRestaurant } from "@/features/restaurants";
import { getStorage } from "@/lib/storage";

import type { EditorCategory, EditorMenu } from "./editor-types";
import { getMenuWithItems, getRestaurantMenus } from "./queries";
import { toEditorRestaurant } from "./restaurant";

export type MenuEditorData = EditorMenu & {
  menus: { id: string; name: EditorCategory["name"]; isActive: boolean }[];
  /** Menu ouvert dans l'éditeur (null : le restaurant n'a encore aucun menu). */
  activeMenuId: string | null;
};

export async function getMenuEditorData(
  orgSlug: string,
  restaurantId: string,
  requestedMenuId?: string,
): Promise<MenuEditorData> {
  const restaurant = toEditorRestaurant(await getOrganizationRestaurant(orgSlug, restaurantId));
  const menus = await getRestaurantMenus(orgSlug, restaurant.id);
  const active = menus.find((menu) => menu.id === requestedMenuId) ?? menus[0];
  const summary = menus.map((menu) => ({ id: menu.id, name: menu.name, isActive: menu.isActive }));

  if (!active) return { restaurant, categories: [], menus: summary, activeMenuId: null };

  const [tree, { models }] = await Promise.all([
    getMenuWithItems(orgSlug, active.id),
    getRestaurantModels(orgSlug, restaurant.id, restaurant.defaultLocale),
  ]);
  const modelByDish = new Map(models.filter((m) => m.dishId).map((m) => [m.dishId!, m]));
  const storage = getStorage();
  const categories: EditorCategory[] = tree.categories.map((category) => ({
    id: category.id,
    name: category.name,
    description: category.description ?? {},
    isVisible: true,
    position: category.position,
    dishes: category.dishes.map((dish) => ({
      id: dish.id,
      categoryId: category.id,
      name: dish.name,
      description: dish.description ?? {},
      price: dish.priceCents,
      tags: [],
      isAvailable: dish.isAvailable,
      position: dish.position,
      // /api/files contrôle l'accès (membre de l'organisation ou menu publié).
      photoUrl: dish.imageKey ? storage.getUrl(dish.imageKey) : null,
      model: (() => {
        const model = modelByDish.get(dish.id);
        return model
          ? {
              id: model.id,
              glbUrl: model.glbUrl,
              usdzUrl: null,
              posterUrl: null,
              realWidthCm: model.realWidthCm,
            }
          : null;
      })(),
    })),
  }));

  return { restaurant, categories, menus: summary, activeMenuId: active.id };
}
