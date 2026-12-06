import type { EditorCategory, EditorDish, MenuApi } from "../editor-types";

/**
 * Implémentation de DÉMONSTRATION (/demo) : simule la latence réseau et renvoie des succès,
 * sans rien enregistrer. L'état est tenu par l'éditeur.
 */
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

export function createMockMenuApi(): MenuApi {
  return {
    capabilities: { tags: true, categoryVisibility: true },
    async createCategory(fields) {
      await delay();
      const category: EditorCategory = {
        id: crypto.randomUUID(),
        ...fields,
        position: Number.MAX_SAFE_INTEGER,
        dishes: [],
      };
      return { ok: true, data: category };
    },
    async updateCategory() {
      await delay();
      return { ok: true };
    },
    async deleteCategory() {
      await delay();
      return { ok: true };
    },
    async reorderCategories() {
      await delay(150);
      return { ok: true };
    },
    async createDish(categoryId, fields) {
      await delay();
      const dish: EditorDish = {
        id: crypto.randomUUID(),
        categoryId,
        ...fields,
        position: Number.MAX_SAFE_INTEGER,
        photoUrl: null,
        model: null,
      };
      return { ok: true, data: dish };
    },
    async updateDish() {
      await delay();
      return { ok: true };
    },
    async deleteDish() {
      await delay();
      return { ok: true };
    },
    async setDishAvailability() {
      await delay(150);
      return { ok: true };
    },
    async reorderDishes() {
      await delay(150);
      return { ok: true };
    },
    async uploadDishPhoto(file) {
      await delay(400);
      // Aperçu local uniquement (la démo n'envoie rien au serveur).
      return { ok: true, data: { key: `demo/${file.name}`, url: URL.createObjectURL(file) } };
    },
  };
}
