/**
 * Types de l'INTERFACE du module menu (éditeur du dashboard, démo, menu public de démo).
 * Les types de données serveur (Menu, Category, Dish, MenuTree) sont dans types.ts.
 */
import type { Locale } from "@/i18n/config";
import type { LocalizedText } from "@/lib/localized-text";

/**
 * Étiquettes d'un plat (pictogrammes du menu public). Pas encore de colonne en base :
 * utilisées par la démo uniquement (proposition : colonne JSON `dishes.tags`).
 */
export const DISH_TAGS = [
  "signature",
  "new",
  "vegetarian",
  "vegan",
  "spicy",
  "glutenFree",
  "halal",
] as const;
export type DishTag = (typeof DISH_TAGS)[number];

/** Modèle 3D associé à un plat (table dish_models). */
export type DishModel = {
  id: string;
  glbUrl: string;
  usdzUrl: string | null;
  posterUrl: string | null;
  /** Largeur réelle du plat en cm : échelle 1:1 en AR. */
  realWidthCm: number | null;
};

export type EditorDish = {
  id: string;
  categoryId: string;
  name: LocalizedText;
  description: LocalizedText;
  /** Centimes (4500 = 45,00 dans la devise du restaurant). */
  price: number;
  tags: DishTag[];
  isAvailable: boolean;
  position: number;
  photoUrl: string | null;
  model: DishModel | null;
};

export type EditorCategory = {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  /** Pas de colonne en base : toujours true hors démo. */
  isVisible: boolean;
  position: number;
  dishes: EditorDish[];
};

export type EditorRestaurant = {
  id: string;
  name: string;
  slug: string;
  currency: string;
  defaultLocale: Locale;
  enabledLocales: Locale[];
};

/** Un restaurant et les catégories d'UN menu (l'éditeur travaille menu par menu). */
export type EditorMenu = {
  restaurant: EditorRestaurant;
  categories: EditorCategory[];
};

export type MenuActionResult<T = void> =
  (T extends void ? { ok: true } : { ok: true; data: T }) | { ok: false; error: string };

export type CategoryFields = {
  name: LocalizedText;
  description: LocalizedText;
  isVisible: boolean;
};
export type DishFields = {
  name: LocalizedText;
  description: LocalizedText;
  price: number;
  tags: DishTag[];
  isAvailable: boolean;
};

/**
 * Opérations de l'éditeur sur UN menu. Deux implémentations :
 *  - server-menu-api.ts : server actions de la plateforme (données réelles) ;
 *  - mock-menu-api.ts : démo, sans base de données.
 */
/** Changement de photo d'un plat : nouvelle photo, photo retirée, ou inchangée (undefined). */
export type PhotoChange = { file: File } | { remove: true } | undefined;

export type MenuApi = {
  /** Fonctions disponibles (les champs non stockés en base sont masqués hors démo). */
  capabilities: { tags: boolean; categoryVisibility: boolean };
  createCategory(fields: CategoryFields): Promise<MenuActionResult<EditorCategory>>;
  updateCategory(categoryId: string, fields: CategoryFields): Promise<MenuActionResult>;
  deleteCategory(categoryId: string): Promise<MenuActionResult>;
  reorderCategories(orderedIds: string[]): Promise<MenuActionResult>;
  /**
   * Crée le plat puis envoie sa photo (si fournie). Le plat est créé même si la photo est
   * refusée : le code d'erreur de la photo est alors renvoyé dans `photoError`.
   */
  createDish(
    categoryId: string,
    fields: DishFields,
    photo: File | null,
  ): Promise<MenuActionResult<EditorDish & { photoError?: string }>>;
  /** La photo est traitée AVANT les champs : si elle est refusée, rien n'est modifié. */
  updateDish(dishId: string, fields: DishFields, photo: PhotoChange): Promise<MenuActionResult>;
  deleteDish(dishId: string): Promise<MenuActionResult>;
  setDishAvailability(dishId: string, isAvailable: boolean): Promise<MenuActionResult>;
  reorderDishes(categoryId: string, orderedIds: string[]): Promise<MenuActionResult>;
};
