import { defaultLocale as appDefaultLocale, isLocale } from "@/i18n/config";

import type { MenuRestaurant } from "./types";

/** Restaurant lu en base (features/restaurants) -> forme attendue par le module menu. */
export function toMenuRestaurant(row: {
  id: string;
  name: string;
  slug: string;
  currency: string;
  defaultLocale: string;
  enabledLocales: string[];
}): MenuRestaurant {
  const enabledLocales = row.enabledLocales.filter(isLocale);
  const defaultLocale = isLocale(row.defaultLocale) ? row.defaultLocale : appDefaultLocale;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    currency: row.currency,
    defaultLocale,
    enabledLocales: enabledLocales.length > 0 ? enabledLocales : [defaultLocale],
  };
}
