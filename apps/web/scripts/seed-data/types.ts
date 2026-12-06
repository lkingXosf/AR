import type { LocalizedText } from "../../src/lib/db/schema";

/**
 * Données de démo (seed LOCAL uniquement). Les éléments sont identifiés par leur nom FR dans
 * leur parent (menu dans le restaurant, catégorie dans le menu, plat dans la catégorie) :
 * relancer le seed met à jour ce qui existe au lieu de créer des doublons.
 * L'ordre des tableaux donne la `position` d'affichage.
 */
export type SeedDish = {
  name: LocalizedText & { fr: string };
  description: LocalizedText;
  /** Prix en centimes, dans la devise du restaurant. */
  priceCents: number;
  /** false = épuisé (affiché « épuisé » sur le menu public). Défaut : true. */
  isAvailable?: boolean;
  /**
   * Couleurs (début, fin) de la photo d'exemple générée localement : aplat + dégradé, sans
   * texte. Absent = plat sans photo.
   */
  photo?: readonly [string, string];
};

export type SeedCategory = {
  name: LocalizedText & { fr: string };
  description?: LocalizedText;
  dishes: readonly SeedDish[];
};

export type SeedMenu = {
  name: LocalizedText & { fr: string };
  isActive: boolean;
  categories: readonly SeedCategory[];
};
