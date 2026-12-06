import sharp from "sharp";

import type { MenuSourceContent } from "@/lib/ai";

/**
 * Source « photos de la carte » : chaque photo est ré-encodée (JPEG, 2000 px max, orientation
 * EXIF appliquée, métadonnées retirées) puis envoyée à Claude comme une image, dans l'ordre
 * des pages. Réduire la taille limite le coût en jetons sans perdre la lisibilité du texte.
 */
export async function imagesToContent(images: Uint8Array[]): Promise<MenuSourceContent> {
  const content: MenuSourceContent = [];
  for (const [index, image] of images.entries()) {
    const jpeg = await sharp(image, { limitInputPixels: 80_000_000 })
      .rotate()
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
    content.push(
      { type: "text", text: `Page ${index + 1} :` },
      {
        type: "image",
        source: { type: "base64", media_type: "image/jpeg", data: jpeg.toString("base64") },
      },
    );
  }
  return content;
}
