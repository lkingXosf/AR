import type { DishTag } from "@/features/menu";

import type { PublicCategory, PublicDish, PublicMenuSection, PublicRestaurant } from "./types";

/**
 * Données affichées par la page publique : le contrat PublicMenu (types.ts) enrichi de champs
 * FACULTATIFS, présents quand ils existent :
 *  - `model` : modèle 3D du plat (table dish_models) ;
 *  - `tags` : étiquettes (démo uniquement tant qu'il n'y a pas de colonne en base).
 */
export type PublicDishModel = {
  glbUrl: string;
  usdzUrl: string | null;
  posterUrl: string | null;
  realWidthCm: number | null;
};

export type PublicMenuViewDish = PublicDish & {
  model?: PublicDishModel | null;
  tags?: DishTag[];
};

export type PublicMenuViewCategory = Omit<PublicCategory, "dishes"> & {
  dishes: PublicMenuViewDish[];
};

export type PublicMenuViewSection = Omit<PublicMenuSection, "categories"> & {
  categories: PublicMenuViewCategory[];
};

export type PublicMenuViewData = {
  restaurant: PublicRestaurant;
  menus: PublicMenuViewSection[];
};
