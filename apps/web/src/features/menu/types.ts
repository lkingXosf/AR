import type { Locale } from "@/i18n/config";
import type { LocalizedText } from "@/lib/localized-text";

import type {
  CreateCategoryInput,
  CreateDishInput,
  DishTag,
  ReorderCategoriesInput,
  ReorderDishesInput,
  UpdateCategoryInput,
  UpdateDishInput,
} from "./schemas";

/** Modèle 3D associé à un plat (table dish_models, phase 2). */
export type DishModel = {
  id: string;
  /** URL du .glb (servi par /api/files après contrôle d'accès). */
  glbUrl: string;
  /** URL du .usdz pour Quick Look sur iPhone (facultatif : model-viewer convertit sinon). */
  usdzUrl: string | null;
  posterUrl: string | null;
  /** Largeur réelle du plat en cm : sert à afficher le modèle à l'échelle 1:1 en AR. */
  realWidthCm: number | null;
};

export type Dish = {
  id: string;
  categoryId: string;
  name: LocalizedText;
  description: LocalizedText;
  /** Unités mineures (centimes). */
  price: number;
  tags: DishTag[];
  isAvailable: boolean;
  position: number;
  photoUrl: string | null;
  model: DishModel | null;
};

export type Category = {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  isVisible: boolean;
  position: number;
  dishes: Dish[];
};

/** Restaurant tel que le dashboard « Menu » en a besoin. */
export type MenuRestaurant = {
  id: string;
  name: string;
  slug: string;
  currency: string;
  defaultLocale: Locale;
  enabledLocales: Locale[];
};

export type RestaurantMenu = {
  restaurant: MenuRestaurant;
  categories: Category[];
};

export type MenuActionResult<T = void> =
  (T extends void ? { ok: true } : { ok: true; data: T }) | { ok: false; error: string };

/**
 * Opérations dont l'interface du menu a besoin. Implémentée aujourd'hui par des données
 * fictives (mock-menu-api.ts) ; demain par les server actions de la plateforme.
 */
export type MenuApi = {
  createCategory(input: CreateCategoryInput): Promise<MenuActionResult<Category>>;
  updateCategory(input: UpdateCategoryInput): Promise<MenuActionResult>;
  deleteCategory(categoryId: string): Promise<MenuActionResult>;
  reorderCategories(input: ReorderCategoriesInput): Promise<MenuActionResult>;
  createDish(input: CreateDishInput): Promise<MenuActionResult<Dish>>;
  updateDish(input: UpdateDishInput): Promise<MenuActionResult>;
  deleteDish(dishId: string): Promise<MenuActionResult>;
  setDishAvailability(dishId: string, isAvailable: boolean): Promise<MenuActionResult>;
  reorderDishes(input: ReorderDishesInput): Promise<MenuActionResult>;
  /** Envoie une photo et renvoie sa clé de stockage et son URL d'aperçu. */
  uploadDishPhoto(file: File): Promise<MenuActionResult<{ key: string; url: string }>>;
};

export type { DishTag } from "./schemas";
