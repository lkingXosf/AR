import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ANALYTICS_RANGES, AnalyticsDashboard, getRestaurantAnalytics } from "@/features/analytics";

import { withTenantGuard } from "../../../../../_lib/tenant-guard";

type Props = PageProps<"/[locale]/app/[org]/r/[restaurantId]/analytics">;

export default async function AnalyticsPage({ params, searchParams }: Props) {
  const t = await getTranslations("dashboard.nav");
  const tAnalytics = await getTranslations("analytics");
  return (
    <>
      <PageHeader title={t("analytics")} description={tAnalytics("description")} />
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <AnalyticsLoader params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function AnalyticsLoader({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { locale, org, restaurantId } = await params;
  const { range: rawRange } = await searchParams;
  const range = ANALYTICS_RANGES.find((item) => item === rawRange) ?? "30d";
  const data = await withTenantGuard(() =>
    getRestaurantAnalytics(org, restaurantId, range, locale),
  );
  return (
    <AnalyticsDashboard
      source={{ kind: "live", data, basePath: `/app/${org}/r/${restaurantId}/analytics` }}
    />
  );
}
