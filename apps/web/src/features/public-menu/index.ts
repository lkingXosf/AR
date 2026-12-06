// API publique du module public-menu : seul point d'entrée autorisé depuis l'extérieur (@/features/public-menu).
// Lecture seule, sans session : aucune action serveur. Le repository n'est PAS exporté.
export { PublicMenuContent } from "./components/public-menu-content";
export { PublicMenuNotFound } from "./components/public-menu-not-found";
export { PublicMenuView } from "./components/public-menu-view";
export { publicMenuMetadata } from "./metadata";
export { getPublicDishImage, getPublicMenu } from "./queries";
export type {
  PublicCategory,
  PublicDish,
  PublicMenu,
  PublicMenuSection,
  PublicRestaurant,
} from "./types";
