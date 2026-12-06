import type { LocalizedText } from "@/lib/localized-text";

import {
  createCategory,
  createDish,
  deleteCategory,
  deleteDish,
  reorderCategories,
  removeDishImage,
  reorderDishes,
  setDishAvailability,
  updateCategory,
  updateDish,
  uploadDishImage,
} from "../actions";
import type { EditorDish, MenuActionResult, MenuApi } from "../editor-types";

/** Envoie la photo d'un plat existant (uploadDishImage : contrôle des octets, WebP). */
function sendPhoto(orgSlug: string, dishId: string, file: File) {
  const form = new FormData();
  form.set("dishId", dishId);
  form.set("file", file);
  return uploadDishImage(orgSlug, form);
}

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
  menuId,
}: {
  orgSlug: string;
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
      let photoError: string | undefined;
      if (photo) {
        const sent = await sendPhoto(orgSlug, result.data.id, photo);
        if (sent.ok) photoUrl = sent.data.imageUrl;
        else photoError = sent.error;
      }
      const dish: EditorDish & { photoError?: string } = {
        id: result.data.id,
        categoryId,
        ...fields,
        tags: [],
        position: 0,
        photoUrl,
        model: null,
        ...(photoError && { photoError }),
      };
      return { ok: true, data: dish };
    },

    async updateDish(dishId, fields, photo) {
      // Photo d'abord : si elle est refusée, le plat reste inchangé.
      if (photo && "file" in photo) {
        const sent = await sendPhoto(orgSlug, dishId, photo.file);
        if (!sent.ok) return done(sent);
      } else if (photo) {
        const removed = await removeDishImage(orgSlug, { dishId });
        if (!removed.ok) return done(removed);
      }
      const result = await updateDish(orgSlug, {
        dishId,
        name: fields.name,
        description: description(fields.description),
        priceCents: fields.price,
        isAvailable: fields.isAvailable,
      });
      return done(result);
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
  };
}
