/** Lectures du module (Server Components) : requireTenant() puis repository. */
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";
import { requireTenant } from "@/lib/db/tenant";
import { localize } from "@/lib/localized-text";
import { getStorage } from "@/lib/storage";

import { listModels, listRestaurantDishes } from "./repository";
import type { DishModelRecord, DishOption } from "./types";

/** Modèles 3D d'un restaurant et plats pouvant leur être associés (noms dans `locale`). */
export async function getRestaurantModels(
  orgSlug: string,
  restaurantId: string,
  locale: string,
): Promise<{ models: DishModelRecord[]; dishes: DishOption[] }> {
  const ctx = await requireTenant(orgSlug);
  const storage = getStorage();
  const [rows, dishRows] = await Promise.all([
    listModels(ctx, restaurantId),
    listRestaurantDishes(ctx, restaurantId),
  ]);
  const uiLocale: Locale = isLocale(locale) ? locale : defaultLocale;

  return {
    models: rows.map((row) => ({
      id: row.id,
      fileName: row.fileName,
      // /api/files contrôle l'accès (membre de l'organisation ou restaurant publié).
      glbUrl: storage.getUrl(row.fileKey),
      sizeBytes: row.sizeBytes,
      realWidthCm: row.realWidthCm,
      dishId: row.dishId,
    })),
    dishes: dishRows.map((dish) => ({ id: dish.id, name: localize(dish.name, uiLocale) })),
  };
}
