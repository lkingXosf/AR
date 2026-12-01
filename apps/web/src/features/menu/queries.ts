/**
 * Lectures côté serveur du menu (Server Components du dashboard).
 * Tout membre de l'organisation (staff compris) peut lire : requireTenant() puis repository.
 * Une ressource d'une autre organisation lève NotFoundError (404).
 */
import { requireTenant } from "@/lib/db/tenant";

import { getMenuTree, listMenus } from "./repository";

/** Menus d'un restaurant de l'organisation de l'URL, dans l'ordre d'affichage. */
export async function getRestaurantMenus(orgSlug: string, restaurantId: string) {
  const ctx = await requireTenant(orgSlug);
  return listMenus(ctx, restaurantId);
}

/** Un menu complet (catégories et plats triés) de l'organisation de l'URL. */
export async function getMenuWithItems(orgSlug: string, menuId: string) {
  const ctx = await requireTenant(orgSlug);
  return getMenuTree(ctx, menuId);
}
