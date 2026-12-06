/**
 * Utilitaires d'interface des QR codes. L'URL encodée est construite côté serveur par
 * buildQrCodeUrl (render.ts) : {appUrl}/{locale}/m/{slug}?qr={id}.
 */

/** Plage de tables « de 1 à 12 » -> ["1", ..., "12"]. */
export function tableRange(from: number, to: number): string[] | null {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > 500 || from > to) {
    return null;
  }
  return Array.from({ length: to - from + 1 }, (_, index) => String(from + index));
}
