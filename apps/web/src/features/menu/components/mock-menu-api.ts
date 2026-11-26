import type { Category, Dish, MenuApi } from "../types";

/**
 * Implémentation FICTIVE de MenuApi (workflow « contrat d'abord ») : simule la latence
 * réseau et renvoie des succès, sans rien enregistrer. L'état est tenu par l'éditeur.
 *
 * TODO(menu) : remplacer par les server actions de la plateforme, ex.
 *   createCategory: (input) => createCategoryAction(orgSlug, input)
 */
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

export function createMockMenuApi(): MenuApi {
  return {
    async createCategory(input) {
      await delay();
      const category: Category = {
        id: crypto.randomUUID(),
        name: input.name,
        description: input.description ?? {},
        isVisible: input.isVisible ?? true,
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
    async createDish(input) {
      await delay();
      const dish: Dish = {
        id: crypto.randomUUID(),
        categoryId: input.categoryId,
        name: input.name,
        description: input.description ?? {},
        price: input.price,
        tags: input.tags ?? [],
        isAvailable: input.isAvailable ?? true,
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
      // Aperçu local uniquement : la vraie version passera par le stockage (/api/files).
      return { ok: true, data: { key: `mock/${file.name}`, url: URL.createObjectURL(file) } };
    },
  };
}
