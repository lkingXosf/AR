import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { QrCodesManager } from "@/features/qr-codes";
import { getOrganizationRestaurant } from "@/features/restaurants";
import { getPublicEnv } from "@/lib/env";

import { withTenantGuard } from "../../../../../_lib/tenant-guard";

export default async function QrCodesPage({
  params,
}: PageProps<"/[locale]/app/[org]/r/[restaurantId]/qr-codes">) {
  const t = await getTranslations("dashboard.nav");
  const tQr = await getTranslations("qrCodes");
  return (
    <>
      <PageHeader title={t("qrCodes")} description={tQr("description")} />
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <QrLoader params={params} />
      </Suspense>
    </>
  );
}

async function QrLoader({
  params,
}: Pick<PageProps<"/[locale]/app/[org]/r/[restaurantId]/qr-codes">, "params">) {
  const { org, restaurantId } = await params;
  const restaurant = await withTenantGuard(() => getOrganizationRestaurant(org, restaurantId));
  return (
    <QrCodesManager
      appUrl={getPublicEnv().NEXT_PUBLIC_APP_URL}
      restaurant={{
        name: restaurant.name,
        slug: restaurant.slug,
        isPublished: restaurant.isPublished,
      }}
    />
  );
}
