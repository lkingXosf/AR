// API publique du module public-menu : seul point d'entrée autorisé depuis l'extérieur (@/features/public-menu).
// Lecture seule, sans session : aucune action serveur. Le repository n'est PAS exporté.
export {
  getPublicDishImage,
  getPublicDishModel,
  getPublicMenu,
  getPublicMenuWithModels,
} from "./queries";
export type {
  PublicCategory,
  PublicDish,
  PublicMenu,
  PublicMenuSection,
  PublicRestaurant,
} from "./types";

// Interface (binôme) : page publique et menu de démonstration (/m/demo, sans base).
export { PublicMenuView } from "./components/public-menu-view";
export { DEMO_RESTAURANT_SLUG, toDemoPublicMenu } from "./demo";
export type * from "./view-types";
