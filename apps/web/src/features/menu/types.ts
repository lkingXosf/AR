import type { ActionResult, CommonActionError } from "@/lib/actions";
import type { Category, Dish, LocalizedText, Menu } from "@/lib/db/schema";

export type { Category, Dish, LocalizedText, Menu };
export type {
  CreateCategoryInput,
  CreateDishInput,
  CreateMenuInput,
  UpdateCategoryInput,
  UpdateDishInput,
  UpdateMenuInput,
} from "./schemas";

/** Un menu avec ses catégories et leurs plats, triés par position. */
export type MenuTree = Menu & {
  categories: (Category & { dishes: Dish[] })[];
};

/** Résultat d'une création : l'identifiant de la nouvelle ligne. */
export type CreateResult = ActionResult<{ id: string }, CommonActionError>;

/** Résultat d'une modification ou d'une suppression. */
export type MutationResult = ActionResult<void, CommonActionError>;

/** Résultat d'un réordonnancement : INVALID_ORDER si la liste ne correspond pas aux enfants. */
export type ReorderResult = ActionResult<void, CommonActionError | "INVALID_ORDER">;

/** Refus d'un fichier envoyé comme photo de plat (voir dish-image.ts). */
export type DishImageErrorCode = import("./dish-image").DishImageErrorCode;

/**
 * Résultat de l'envoi d'une photo : URL de prévisualisation pour le dashboard
 * (/api/files/..., réservée aux membres tant que le restaurant n'est pas publié).
 */
export type UploadDishImageResult = ActionResult<
  { imageUrl: string },
  CommonActionError | DishImageErrorCode
>;
