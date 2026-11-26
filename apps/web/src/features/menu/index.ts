// API publique du module menu : seul point d'entrée autorisé depuis l'extérieur (@/features/menu).
export { MenuEditor } from "./components/menu-editor";
export { DishThumb } from "./components/dish-thumb";
export { DEMO_MENU, DEMO_RESTAURANT_SLUG } from "./demo-data";
export { toMenuRestaurant } from "./restaurant";
export * from "./schemas";
export type * from "./types";
