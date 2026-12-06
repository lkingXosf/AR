/**
 * Traitement des photos de plats (serveur uniquement) : contrôle du type RÉEL par les octets,
 * puis ré-encodage avec sharp. Aucune donnée du fichier d'origine n'est conservée.
 *
 *  - taille max 5 Mo (DISH_IMAGE_MAX_BYTES), vérifiée avant de lire le fichier ;
 *  - types acceptés d'après les octets (magic bytes), jamais d'après l'extension ou le
 *    Content-Type : JPEG, PNG, WebP ; HEIC seulement si sharp sait le décoder (pas avec les
 *    binaires précompilés, qui ne lisent que l'AVIF : refus avec HEIC_NOT_SUPPORTED) ;
 *  - refus des images animées (GIF, WebP animé) et de tout le reste (SVG, texte...) ;
 *  - refus des images démesurées en pixels (limitInputPixels : bombes de décompression) ;
 *  - sortie : WebP qualité 80, 1600 px max de côté sans agrandir, rotation EXIF appliquée
 *    PUIS toutes les métadonnées supprimées (EXIF, GPS, XMP, IPTC, ICC : sortie sRGB).
 */
import sharp from "sharp";

/** Taille maximale du fichier envoyé. */
export const DISH_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
/** Côté maximal de l'image produite, en pixels. */
export const DISH_IMAGE_MAX_SIDE = 1600;
/** Qualité WebP de l'image produite. */
export const DISH_IMAGE_WEBP_QUALITY = 80;
/** Nombre maximal de pixels de l'image d'origine (50 Mpx : un capteur 48 Mpx passe). */
export const DISH_IMAGE_MAX_INPUT_PIXELS = 50_000_000;

export type DishImageErrorCode =
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_IMAGE_TYPE"
  | "HEIC_NOT_SUPPORTED"
  | "IMAGE_TOO_LARGE"
  | "INVALID_IMAGE";

/** Refus attendu d'un fichier : le code est renvoyé tel quel par l'action. */
export class DishImageError extends Error {
  constructor(readonly code: DishImageErrorCode) {
    super(code);
    this.name = "DishImageError";
  }
}

export type DetectedImageType = "jpeg" | "png" | "webp" | "heic";

/** Marques ISO-BMFF (ftyp) des fichiers HEIC / HEIF. */
const HEIF_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"]);

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.subarray(start, end));
}

/** Type réel d'après les premiers octets ; null pour tout type non accepté. */
export function detectImageType(bytes: Uint8Array): DetectedImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && png.every((byte, index) => bytes[index] === byte)) return "png";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") {
    return "webp";
  }
  if (bytes.length >= 12 && ascii(bytes, 4, 8) === "ftyp" && HEIF_BRANDS.has(ascii(bytes, 8, 12))) {
    return "heic";
  }
  return null;
}

/** Format annoncé par sharp attendu pour chaque type détecté. */
const SHARP_FORMAT: Record<DetectedImageType, string> = {
  jpeg: "jpeg",
  png: "png",
  webp: "webp",
  heic: "heif",
};

/**
 * Contrôle puis ré-encode une photo de plat.
 * @returns l'image WebP, sans aucune métadonnée.
 * @throws DishImageError pour tout fichier refusé.
 */
export async function processDishImage(bytes: Uint8Array): Promise<Uint8Array> {
  if (bytes.byteLength > DISH_IMAGE_MAX_BYTES) throw new DishImageError("FILE_TOO_LARGE");
  const type = detectImageType(bytes);
  if (!type) throw new DishImageError("UNSUPPORTED_IMAGE_TYPE");

  const options = { limitInputPixels: DISH_IMAGE_MAX_INPUT_PIXELS, failOn: "error" as const };
  try {
    const metadata = await sharp(bytes, options).metadata();
    if (metadata.format !== SHARP_FORMAT[type]) throw new DishImageError("UNSUPPORTED_IMAGE_TYPE");
    if ((metadata.pages ?? 1) > 1) throw new DishImageError("UNSUPPORTED_IMAGE_TYPE");
    if ((metadata.width ?? 0) * (metadata.height ?? 0) > DISH_IMAGE_MAX_INPUT_PIXELS) {
      throw new DishImageError("IMAGE_TOO_LARGE");
    }

    const output = await sharp(bytes, options)
      .rotate() // applique l'orientation EXIF avant la suppression des métadonnées
      .resize({
        width: DISH_IMAGE_MAX_SIDE,
        height: DISH_IMAGE_MAX_SIDE,
        fit: "inside",
        withoutEnlargement: true,
      })
      // Sans withMetadata()/keepExif() : sharp n'écrit aucune métadonnée en sortie.
      .webp({ quality: DISH_IMAGE_WEBP_QUALITY })
      .toBuffer();
    return new Uint8Array(output);
  } catch (error) {
    if (error instanceof DishImageError) throw error;
    const message = error instanceof Error ? error.message : "";
    if (message.includes("pixel limit")) throw new DishImageError("IMAGE_TOO_LARGE");
    // HEIC reconnu par ses octets mais non décodable par ce build de sharp (codec HEVC absent).
    throw new DishImageError(type === "heic" ? "HEIC_NOT_SUPPORTED" : "INVALID_IMAGE");
  }
}
