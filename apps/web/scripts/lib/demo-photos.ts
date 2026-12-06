/**
 * Photos d'exemple du seed de démo (LOCAL uniquement).
 *
 * Aucune image téléchargée : chaque photo est GÉNÉRÉE localement avec sharp (aplat de couleur
 * et dégradé, sans texte, 1200×900), puis passée par la MÊME fonction que l'action
 * uploadDishImage (storeDishImage : validation par les octets, ré-encodage WebP sans
 * métadonnées, clé tenantStorageKey, remplacement de l'ancien fichier). Pas de chemin parallèle.
 *
 * Idempotent : une photo déjà en base dont le fichier existe est réutilisée ; un plat sans
 * photo dans les données perd la sienne (fichier supprimé).
 */
import sharp from "sharp";

import { removeStoredDishImage, storeDishImage } from "../../src/features/menu/dish-photos";
import type { TenantContext } from "../../src/lib/db/tenant";
import { getTenantStorage } from "../../src/lib/storage";

export const DEMO_PHOTO_WIDTH = 1200;
export const DEMO_PHOTO_HEIGHT = 900;

/** Plat du seed et sa photo attendue (couleurs) / actuelle (clé en base). */
export type DemoPhotoTarget = {
  dishId: string;
  photo?: readonly [string, string];
  imageKey: string | null;
};

export type DemoPhotoReport = { created: number; reused: number; removed: number };

/** Couleur CSS hexadécimale #rrggbb (les couleurs viennent des données du seed). */
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/**
 * Image d'exemple : aplat de la première couleur, dégradé diagonal vers la seconde et halo
 * clair, sans aucun texte. JPEG, comme une photo de téléphone : le pipeline le ré-encode en WebP.
 */
export async function generateDemoPhoto([from, to]: readonly [string, string]): Promise<File> {
  if (!HEX_COLOR.test(from) || !HEX_COLOR.test(to)) {
    throw new Error("Couleurs de photo de démo invalides (format #rrggbb attendu).");
  }
  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${DEMO_PHOTO_WIDTH}" height="${DEMO_PHOTO_HEIGHT}">
  <defs>
    <linearGradient id="d" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${from}" stop-opacity="0"/>
      <stop offset="1" stop-color="${to}"/>
    </linearGradient>
    <radialGradient id="h" cx="0.35" cy="0.4" r="0.55">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#d)"/>
  <rect width="100%" height="100%" fill="url(#h)"/>
</svg>`;
  const jpeg = await sharp({
    create: { width: DEMO_PHOTO_WIDTH, height: DEMO_PHOTO_HEIGHT, channels: 3, background: from },
  })
    .composite([{ input: Buffer.from(overlay) }])
    .jpeg({ quality: 90 })
    .toBuffer();
  return new File([new Uint8Array(jpeg)], "photo-demo.jpg", { type: "image/jpeg" });
}

/** Met les photos des plats du seed en conformité avec les données (voir l'en-tête). */
export async function syncDemoPhotos(
  ctx: TenantContext,
  targets: readonly DemoPhotoTarget[],
): Promise<DemoPhotoReport> {
  const report: DemoPhotoReport = { created: 0, reused: 0, removed: 0 };
  const storage = getTenantStorage(ctx);

  for (const target of targets) {
    if (!target.photo) {
      if (target.imageKey) {
        await removeStoredDishImage(ctx, target.dishId);
        report.removed += 1;
      }
      continue;
    }
    if (target.imageKey && (await storage.get(target.imageKey))) {
      report.reused += 1;
      continue;
    }
    // Fichier absent (premier seed, stockage vidé...) : storeDishImage remplace aussi la clé.
    await storeDishImage(ctx, target.dishId, await generateDemoPhoto(target.photo));
    report.created += 1;
  }
  return report;
}
