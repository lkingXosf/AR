// API publique du module ar-viewer : seul point d'entrée autorisé depuis l'extérieur (@/features/ar-viewer).
export { ArViewer, type ArViewerProps } from "./components/ar-viewer";
export { ModelsManager } from "./components/models-manager";
export { checkGlbHeader, GLB_MAX_BYTES } from "./glb";
export { realScaleFactor } from "./scale";
export type { DishModelRecord, DishOption } from "./types";
