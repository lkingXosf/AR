/**
 * Content-Type des fichiers servis par /api/files, d'après l'extension de la clé.
 * Liste fermée : tout autre type (dont SVG et HTML, qui peuvent exécuter du script sur
 * notre domaine) est servi en application/octet-stream et en téléchargement.
 */
const CONTENT_TYPES: Record<string, string> = {
  avif: "image/avif",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
  usdz: "model/vnd.usdz+zip",
  pdf: "application/pdf",
  csv: "text/csv; charset=utf-8",
  json: "application/json",
  txt: "text/plain; charset=utf-8",
};

export const FALLBACK_CONTENT_TYPE = "application/octet-stream";

/** Type MIME d'une clé et si le navigateur peut l'afficher (inline) ou doit le télécharger. */
export function contentTypeFor(key: string): { contentType: string; inline: boolean } {
  const name = key.slice(key.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  const contentType = CONTENT_TYPES[extension];
  return contentType
    ? { contentType, inline: true }
    : { contentType: FALLBACK_CONTENT_TYPE, inline: false };
}
