// API publique du module ar-viewer (client uniquement, aucun accès serveur) :
// viewer 3D / AR des plats et contrôles des fichiers .glb.
export { ArViewer, type ArViewerProps } from "./components/ar-viewer";
export { checkGlbFile, checkGlbHeader, GLB_MAX_BYTES } from "./glb";
export { realScaleFactor } from "./scale";
