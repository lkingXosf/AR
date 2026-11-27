/**
 * Contrôles côté client d'un fichier .glb avant l'upload (retour immédiat à l'utilisateur).
 * Le serveur refait les mêmes contrôles : ne jamais s'y fier seul.
 */
export const GLB_MAX_BYTES = 15 * 1024 * 1024;

export type GlbCheck = { ok: true } | { ok: false; reason: "invalidType" | "tooLarge" };

/**
 * En-tête GLB (spécification glTF 2.0, « Binary glTF ») sur 12 octets :
 * magic "glTF" (0x46546C67, little-endian), version 2, longueur totale.
 */
export function checkGlbHeader(header: ArrayBuffer, fileSize: number): GlbCheck {
  if (fileSize > GLB_MAX_BYTES) return { ok: false, reason: "tooLarge" };
  if (header.byteLength < 12) return { ok: false, reason: "invalidType" };
  const view = new DataView(header);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  const length = view.getUint32(8, true);
  if (magic !== 0x46546c67 || version !== 2 || length !== fileSize) {
    return { ok: false, reason: "invalidType" };
  }
  return { ok: true };
}

export async function checkGlbFile(file: File): Promise<GlbCheck> {
  if (!file.name.toLowerCase().endsWith(".glb")) return { ok: false, reason: "invalidType" };
  if (file.size > GLB_MAX_BYTES) return { ok: false, reason: "tooLarge" };
  return checkGlbHeader(await file.slice(0, 12).arrayBuffer(), file.size);
}
