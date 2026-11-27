import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { BillingOverview, type SubscriptionOverview } from "@/features/billing";

const DEMO_SUBSCRIPTION: SubscriptionOverview = {
  planId: "pro",
  status: "active",
  currentPeriodEnd: "2026-12-31",
  usage: { restaurants: 1, dishes: 15, arModels: 1, aiImports: 8 },
};

export default async function DemoBillingPage() {
  const t = await getTranslations("dashboard.nav");
  const tBilling = await getTranslations("billing");
  return (
    <>
      <PageHeader title={t("billing")} description={tBilling("description")} />
      <BillingOverview subscription={DEMO_SUBSCRIPTION} demo />
    </>
  );
}
