import type { DishTag } from "@/features/menu";
import type { Locale } from "@/i18n/config";
import type { LocalizedText } from "@/lib/localized-text";

/**
 * Données du menu public : UNIQUEMENT des champs publics (jamais d'organization_id,
 * jamais d'id interne autre que ceux nécessaires à l'affichage). Voir docs/security.md, § 5.
 */
export type PublicRestaurant = {
  name: string;
  slug: string;
  currency: string;
  defaultLocale: Locale;
  enabledLocales: Locale[];
};

export type PublicDishModel = {
  glbUrl: string;
  usdzUrl: string | null;
  posterUrl: string | null;
  realWidthCm: number | null;
};

export type PublicDish = {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  price: number;
  tags: DishTag[];
  isAvailable: boolean;
  photoUrl: string | null;
  model: PublicDishModel | null;
};

export type PublicCategory = {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  dishes: PublicDish[];
};

export type PublicMenu = {
  restaurant: PublicRestaurant;
  categories: PublicCategory[];
};
