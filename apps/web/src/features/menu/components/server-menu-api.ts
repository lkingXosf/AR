import type { LocalizedText } from "@/lib/localized-text";

import {
  createCategory,
  createDish,
  deleteCategory,
  deleteDish,
  reorderCategories,
  reorderDishes,
  setDishAvailability,
  updateCategory,
  updateDish,
} from "../actions";
import type { EditorDish, MenuActionResult, MenuApi } from "../editor-types";
import { setDishPhoto, uploadDishPhoto } from "../photo-actions";

/** Description vide -> null (la colonne efface la description). */
const description = (text: LocalizedText) => (Object.keys(text).length > 0 ? text : null);

/** Résultat d'une server action -> résultat de l'éditeur (codes d'erreur inchangés). */
function done(result: { ok: true } | { ok: false; error: string }): MenuActionResult {
  return result.ok ? { ok: true } : { ok: false, error: result.error };
}

/**
 * MenuApi branchée sur les server actions du module (données réelles) pour UN menu.
 * Chaque action applique requireTenant(orgSlug, rôle) puis la validation Zod côté serveur.
 */
export function createServerMenuApi({
  orgSlug,
  restaurantId,
  menuId,
}: {
  orgSlug: string;
  restaurantId: string;
  menuId: string;
}): MenuApi {
  return {
    capabilities: { tags: false, categoryVisibility: false },

    async createCategory(fields) {
      const result = await createCategory(orgSlug, {
        menuId,
        name: fields.name,
        description: description(fields.description),
      });
      if (!result.ok) return result;
      return {
        ok: true,
        data: { id: result.data.id, ...fields, isVisible: true, position: 0, dishes: [] },
      };
    },

    async updateCategory(categoryId, fields) {
      return done(
        await updateCategory(orgSlug, {
          categoryId,
          name: fields.name,
          description: description(fields.description),
        }),
      );
    },

    async deleteCategory(categoryId) {
      return done(await deleteCategory(orgSlug, { categoryId }));
    },

    async reorderCategories(orderedIds) {
      return done(await reorderCategories(orgSlug, { menuId, orderedIds }));
    },

    async createDish(categoryId, fields, photo) {
      const result = await createDish(orgSlug, {
        categoryId,
        name: fields.name,
        description: description(fields.description),
        priceCents: fields.price,
        isAvailable: fields.isAvailable,
      });
      if (!result.ok) return result;
      let photoUrl: string | null = null;
      if (photo.key) {
        const attached = await setDishPhoto(orgSlug, {
          dishId: result.data.id,
          imageKey: photo.key,
        });
        if (attached.ok) photoUrl = attached.data.url;
      }
      const dish: EditorDish = {
        id: result.data.id,
        categoryId,
        ...fields,
        tags: [],
        position: 0,
        photoUrl,
        model: null,
      };
      return { ok: true, data: dish };
    },

    async updateDish(dishId, fields, photo) {
      const result = await updateDish(orgSlug, {
        dishId,
        name: fields.name,
        description: description(fields.description),
        priceCents: fields.price,
        isAvailable: fields.isAvailable,
      });
      if (!result.ok || photo === undefined) return done(result);
      return done(await setDishPhoto(orgSlug, { dishId, imageKey: photo.key }));
    },

    async deleteDish(dishId) {
      return done(await deleteDish(orgSlug, { dishId }));
    },

    async setDishAvailability(dishId, isAvailable) {
      return done(await setDishAvailability(orgSlug, { dishId, isAvailable }));
    },

    async reorderDishes(categoryId, orderedIds) {
      return done(await reorderDishes(orgSlug, { categoryId, orderedIds }));
    },

    async uploadDishPhoto(file) {
      const form = new FormData();
      form.set("restaurantId", restaurantId);
      form.set("file", file);
      return uploadDishPhoto(orgSlug, form);
    },
  };
}
