import { defaultLocale as appDefaultLocale, isLocale } from "@/i18n/config";

import type { EditorRestaurant } from "./editor-types";

/** Restaurant lu en base (features/restaurants) -> forme attendue par le module menu. */
export function toEditorRestaurant(row: {
  id: string;
  name: string;
  slug: string;
  currency: string;
  defaultLocale: string;
  enabledLocales: string[];
}): EditorRestaurant {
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
