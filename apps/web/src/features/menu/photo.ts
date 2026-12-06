import sharp from "sharp";

/** Taille maximale d'une photo de plat envoyée (avant ré-encodage). */
export const DISH_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const DISH_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_DIMENSION = 1600;

/**
 * Ré-encode une photo en WebP (1600 px max, qualité 82) sans métadonnées (EXIF, GPS) : le
 * fichier stocké n'est jamais celui envoyé par le client. Renvoie null si ce n'est pas une image.
 */
export async function reencodeDishPhoto(input: Uint8Array): Promise<Uint8Array | null> {
  try {
    const output = await sharp(input, { limitInputPixels: 50_000_000 })
      .rotate() // applique l'orientation EXIF avant de supprimer les métadonnées
      .resize({
        width: MAX_DIMENSION,
        height: MAX_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
    return new Uint8Array(output);
  } catch {
    return null;
  }
}
