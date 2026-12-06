/**
 * Photos des plats : stockage, mise à jour de dishes.image_key et nettoyage des fichiers.
 * Serveur uniquement, appelé par les actions APRÈS requireTenant() et la validation Zod.
 *
 * Ordre d'un envoi : plat relu dans l'organisation → contrôle et ré-encodage de l'image →
 * écriture du nouveau fichier → mise à jour de image_key → suppression de l'ancien fichier.
 * Si la mise à jour en base échoue, le nouveau fichier est supprimé (pas de fichier orphelin).
 */
import { randomUUID } from "node:crypto";

import type { TenantContext } from "@/lib/db/tenant";
import { getTenantStorage, PUBLIC_SEGMENT, tenantStorageKey } from "@/lib/storage";

import { DISH_IMAGE_MAX_BYTES, DishImageError, processDishImage } from "./dish-image";
import * as repository from "./repository";

/**
 * Supprime des fichiers de l'organisation, au mieux : une erreur est journalisée (code
 * système seulement, jamais de chemin) sans faire échouer l'opération déjà faite en base.
 */
export async function deleteStoredFiles(
  ctx: TenantContext,
  keys: readonly string[],
): Promise<void> {
  if (keys.length === 0) return;
  const storage = getTenantStorage(ctx);
  const results = await Promise.allSettled(keys.map((key) => storage.delete(key)));
  for (const result of results) {
    if (result.status === "rejected") {
      const code = (result.reason as NodeJS.ErrnoException | undefined)?.code ?? "inconnue";
      console.error(`[menu] Suppression d'une photo de plat impossible (erreur ${code}).`);
    }
  }
}

/**
 * Enregistre la photo d'un plat de l'organisation et remplace la précédente.
 * @returns l'URL de prévisualisation pour le dashboard (/api/files/..., accès contrôlé).
 * @throws DishImageError (fichier refusé) ou NotFoundError (plat absent ou d'une autre organisation).
 */
export async function storeDishImage(
  ctx: TenantContext,
  dishId: string,
  file: File,
): Promise<{ imageUrl: string }> {
  // Taille contrôlée sur l'en-tête du fichier, avant de lire son contenu.
  if (file.size > DISH_IMAGE_MAX_BYTES) throw new DishImageError("FILE_TOO_LARGE");
  if (file.size === 0) throw new DishImageError("INVALID_IMAGE");

  const restaurantId = await repository.getDishRestaurantId(ctx, dishId);
  const webp = await processDishImage(new Uint8Array(await file.arrayBuffer()));

  // Nom aléatoire : jamais d'écrasement, et une nouvelle URL à chaque photo (cache navigateur sûr).
  const key = tenantStorageKey(
    ctx,
    restaurantId,
    PUBLIC_SEGMENT,
    "dishes",
    `${dishId}-${randomUUID()}.webp`,
  );
  const storage = getTenantStorage(ctx);
  await storage.put(key, webp, { contentType: "image/webp" });

  let previous: string | null;
  try {
    previous = await repository.replaceDishImageKey(ctx, dishId, key);
  } catch (error) {
    await deleteStoredFiles(ctx, [key]);
    throw error;
  }
  if (previous && previous !== key) await deleteStoredFiles(ctx, [previous]);
  return { imageUrl: storage.getUrl(key) };
}

/** Retire la photo d'un plat de l'organisation (image_key à null, puis fichier supprimé). */
export async function removeStoredDishImage(ctx: TenantContext, dishId: string): Promise<void> {
  const previous = await repository.replaceDishImageKey(ctx, dishId, null);
  if (previous) await deleteStoredFiles(ctx, [previous]);
}
