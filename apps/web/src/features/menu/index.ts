// API publique du module menu : seul point d'entrée autorisé depuis l'extérieur (@/features/menu).
// Le repository n'est PAS exporté : on passe par queries/actions, qui appellent requireTenant().
export {
  createCategory,
  createDish,
  createMenu,
  deleteCategory,
  deleteDish,
  deleteMenu,
  reorderCategories,
  reorderDishes,
  reorderMenus,
  setDishAvailability,
  updateCategory,
  updateDish,
  updateMenu,
} from "./actions";
export { getMenuWithItems, getRestaurantMenus } from "./queries";
export {
  createCategorySchema,
  createDishSchema,
  createMenuSchema,
  menuEntityIdSchema,
  REORDER_MAX_ITEMS,
  updateCategorySchema,
  updateDishSchema,
  updateMenuSchema,
} from "./schemas";
export type * from "./types";
