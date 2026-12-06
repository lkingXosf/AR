/** Lectures de l'import (Server Components, route de suivi) : requireTenant() puis repository. */
import { getRestaurantMenus } from "@/features/menu";
import { isAiConfigured } from "@/lib/ai";
import { requireTenant } from "@/lib/db/tenant";

import { toImportJob } from "./job";
import { getImport, getImportRestaurant, getLatestOpenImport } from "./repository";
import type { MenuImportJob } from "./types";

/** Statut d'un import (route GET /api/menu-imports/[id], polling). */
export async function getImportStatus(orgSlug: string, importId: string): Promise<MenuImportJob> {
  const ctx = await requireTenant(orgSlug);
  return toImportJob(await getImport(ctx, importId));
}

/** Données de la page « Import IA » d'un restaurant. */
export async function getImportPageData(orgSlug: string, restaurantId: string) {
  const ctx = await requireTenant(orgSlug);
  const restaurant = await getImportRestaurant(ctx, restaurantId);
  const [menus, open] = await Promise.all([
    getRestaurantMenus(orgSlug, restaurant.id),
    getLatestOpenImport(ctx, restaurant.id),
  ]);
  return {
    restaurant: {
      id: restaurant.id,
      currency: restaurant.currency,
      defaultLocale: restaurant.defaultLocale,
    },
    menus: menus.map((menu) => ({ id: menu.id, name: menu.name })),
    /** Import en cours ou à vérifier, repris à l'ouverture de la page. */
    openJob: open ? toImportJob(open) : null,
    aiAvailable: isAiConfigured(),
  };
}
