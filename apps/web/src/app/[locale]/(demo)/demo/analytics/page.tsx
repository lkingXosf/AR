import { getLocale, getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { AnalyticsDashboard } from "@/features/analytics";
import { DEMO_MENU } from "@/features/menu";
import { defaultLocale, isLocale } from "@/i18n/config";
import { localize } from "@/lib/localized-text";

export default async function DemoAnalyticsPage() {
  const t = await getTranslations("dashboard.nav");
  const tAnalytics = await getTranslations("analytics");
  const raw = await getLocale();
  const locale = isLocale(raw) ? raw : defaultLocale;
  const dishes = DEMO_MENU.categories
    .flatMap((category) => category.dishes)
    .map((dish) => ({ id: dish.id, name: localize(dish.name, locale, "fr") }));

  return (
    <>
      <PageHeader title={t("analytics")} description={tAnalytics("description")} />
      <AnalyticsDashboard source={{ kind: "demo", dishes }} />
    </>
  );
}
