import { Suspense } from "react";

import { getOrganizationRestaurant } from "@/features/restaurants";

import { withTenantGuard } from "../../../../_lib/tenant-guard";

/**
 * Espace d'un restaurant. Vérifie côté serveur que le restaurant appartient bien à
 * l'organisation de l'URL (404 sinon, même s'il existe dans une autre organisation).
 */
export default function RestaurantLayout({
  children,
  params,
}: LayoutProps<"/[locale]/app/[org]/r/[restaurantId]">) {
  return (
    <Suspense>
      <RestaurantGuard params={params}>{children}</RestaurantGuard>
    </Suspense>
  );
}

async function RestaurantGuard({
  children,
  params,
}: Pick<LayoutProps<"/[locale]/app/[org]/r/[restaurantId]">, "children" | "params">) {
  const { org, restaurantId } = await params;
  await withTenantGuard(() => getOrganizationRestaurant(org, restaurantId));
  return children;
}
