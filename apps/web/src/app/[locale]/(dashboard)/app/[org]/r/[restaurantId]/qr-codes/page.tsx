import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getQrCodesPageData, QrCodesManager } from "@/features/qr-codes";

import { withTenantGuard } from "../../../../../_lib/tenant-guard";

type Props = PageProps<"/[locale]/app/[org]/r/[restaurantId]/qr-codes">;

export default async function QrCodesPage({ params }: Props) {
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

async function QrLoader({ params }: Pick<Props, "params">) {
  const { org, restaurantId } = await params;
  const data = await withTenantGuard(() => getQrCodesPageData(org, restaurantId));
  return (
    <QrCodesManager
      source={{ kind: "live", orgSlug: org, restaurantId: data.restaurant.id }}
      restaurant={data.restaurant}
      initialCodes={data.codes}
    />
  );
}
