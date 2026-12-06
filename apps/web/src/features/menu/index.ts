// API publique du module menu : seul point d'entrée autorisé depuis l'extérieur (@/features/menu).
// Le repository n'est PAS exporté : on passe par queries/actions, qui appellent requireTenant().
export {
  createCategory,
  createDish,
  createMenu,
  deleteCategory,
  deleteDish,
  deleteMenu,
  removeDishImage,
  reorderCategories,
  reorderDishes,
  reorderMenus,
  setDishAvailability,
  updateCategory,
  updateDish,
  updateMenu,
  uploadDishImage,
} from "./actions";
export {
  DishImageError,
  processDishImage,
  DISH_IMAGE_MAX_BYTES,
  DISH_IMAGE_MAX_INPUT_PIXELS,
  DISH_IMAGE_MAX_SIDE,
} from "./dish-image";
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
  removeDishImageSchema,
  uploadDishImageSchema,
} from "./schemas";
export type * from "./types";

// Interface (binôme) : éditeur du dashboard, vignettes, démo.
export { MenuEditor, type MenuEditorSource } from "./components/menu-editor";
export { FirstMenuPrompt, MenuTabs } from "./components/menu-tabs";
export { DEMO_MENU, DEMO_RESTAURANT_SLUG } from "./demo-data";
export { getMenuEditorData, type MenuEditorData } from "./editor-queries";
export { toEditorRestaurant } from "./restaurant";
export { DISH_TAGS } from "./editor-types";
export type {
  DishModel,
  DishTag,
  EditorCategory,
  EditorDish,
  EditorMenu,
  EditorRestaurant,
} from "./editor-types";
