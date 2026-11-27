import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { AnalyticsDashboard } from "@/features/analytics";

// L'appartenance du restaurant est vérifiée par le layout r/[restaurantId].
export default async function AnalyticsPage() {
  const t = await getTranslations("dashboard.nav");
  const tAnalytics = await getTranslations("analytics");
  return (
    <>
      <PageHeader title={t("analytics")} description={tAnalytics("description")} />
      {/* TODO(analytics) : plats et agrégats via la query de la plateforme. */}
      <AnalyticsDashboard dishes={[]} />
    </>
  );
}
