/**
 * Données de la page « QR codes » du dashboard (Server Components) : QR du restaurant avec
 * l'URL qu'ils encodent, calculée par buildQrCodeUrl comme pour les téléchargements.
 */
import { getOrganizationRestaurant } from "@/features/restaurants";
import { getPublicEnv } from "@/lib/env";

import type { QrCodeItem } from "./components/qr-codes-manager";
import { listQrCodes } from "./queries";
import { buildQrCodeUrl } from "./render";

export async function getQrCodesPageData(orgSlug: string, restaurantId: string) {
  const restaurant = await getOrganizationRestaurant(orgSlug, restaurantId);
  const codes = await listQrCodes(orgSlug, restaurant.id);
  const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL;
  const items: QrCodeItem[] = codes.map((code) => ({
    id: code.id,
    label: code.label,
    isActive: code.isActive,
    url: buildQrCodeUrl({
      appUrl,
      locale: restaurant.defaultLocale,
      slug: restaurant.slug,
      qrCodeId: code.id,
    }),
  }));
  return {
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      slug: restaurant.slug,
      isPublished: restaurant.isPublished,
    },
    codes: items,
  };
}
