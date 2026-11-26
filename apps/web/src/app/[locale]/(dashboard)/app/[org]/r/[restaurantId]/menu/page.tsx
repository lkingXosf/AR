import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { MenuEditor, toMenuRestaurant } from "@/features/menu";
import { getOrganizationRestaurant } from "@/features/restaurants";

import { withTenantGuard } from "../../../../../_lib/tenant-guard";

export default async function MenuPage({
  params,
}: PageProps<"/[locale]/app/[org]/r/[restaurantId]/menu">) {
  const t = await getTranslations("dashboard.nav");
  const tEditor = await getTranslations("menuEditor");

  return (
    <>
      <PageHeader title={t("menu")} description={tEditor("description")} />
      <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
        <MenuLoader params={params} />
      </Suspense>
    </>
  );
}

async function MenuLoader({
  params,
}: Pick<PageProps<"/[locale]/app/[org]/r/[restaurantId]/menu">, "params">) {
  const { org, restaurantId } = await params;
  const restaurant = await withTenantGuard(() => getOrganizationRestaurant(org, restaurantId));

  // TODO(menu) : charger les catégories et plats via la query du module menu (plateforme).
  // En attendant, l'éditeur démarre vide et fonctionne sur des données fictives.
  return (
    <MenuEditor demo initialMenu={{ restaurant: toMenuRestaurant(restaurant), categories: [] }} />
  );
}
