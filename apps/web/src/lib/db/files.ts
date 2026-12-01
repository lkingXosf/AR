import { and, eq } from "drizzle-orm";

import { db } from "./client";
import { organization, restaurants } from "./schema";

export type StoredFileOwner = Readonly<{ orgSlug: string; isPublished: boolean }>;

/**
 * Propriétaire d'un fichier stocké sous {organizationId}/{restaurantId}/..., pour le contrôle
 * d'accès de /api/files. Renvoie null si le restaurant n'existe pas OU n'appartient pas à
 * cette organisation (clé incohérente : traitée comme introuvable).
 * Ne donne AUCUN droit : l'appelant applique requireTenant(orgSlug) aux fichiers privés.
 */
export async function getStoredFileOwner(
  organizationId: string,
  restaurantId: string,
): Promise<StoredFileOwner | null> {
  const rows = await db
    .select({ orgSlug: organization.slug, isPublished: restaurants.isPublished })
    .from(restaurants)
    .innerJoin(organization, eq(restaurants.organizationId, organization.id))
    .where(and(eq(restaurants.id, restaurantId), eq(restaurants.organizationId, organizationId)))
    .limit(1);
  return rows[0] ?? null;
}
