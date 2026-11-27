import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ImportWizard } from "@/features/menu-import";
import { getOrganizationRestaurant } from "@/features/restaurants";

import { withTenantGuard } from "../../../../../_lib/tenant-guard";

export default async function ImportPage({
  params,
}: PageProps<"/[locale]/app/[org]/r/[restaurantId]/import">) {
  const t = await getTranslations("dashboard.nav");
  const tImport = await getTranslations("menuImport");
  return (
    <>
      <PageHeader title={t("import")} description={tImport("description")} />
      <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
        <ImportLoader params={params} />
      </Suspense>
    </>
  );
}

async function ImportLoader({
  params,
}: Pick<PageProps<"/[locale]/app/[org]/r/[restaurantId]/import">, "params">) {
  const { org, restaurantId } = await params;
  const restaurant = await withTenantGuard(() => getOrganizationRestaurant(org, restaurantId));
  return (
    <ImportWizard
      restaurantId={restaurant.id}
      currency={restaurant.currency}
      menuHref={`/app/${org}/r/${restaurant.id}/menu`}
    />
  );
}
