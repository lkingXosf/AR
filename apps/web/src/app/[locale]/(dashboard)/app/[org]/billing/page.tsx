import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { BillingOverview, type SubscriptionOverview } from "@/features/billing";

/**
 * TODO(billing) : abonnement et consommation réels via la query de la plateforme
 * (requireTenant(org, "owner") : seuls les owners voient la facturation).
 */
const SAMPLE: SubscriptionOverview = {
  planId: "free",
  status: "trialing",
  currentPeriodEnd: "2026-12-31",
  usage: { restaurants: 1, dishes: 0, arModels: 0, aiImports: 0 },
};

export default async function BillingPage() {
  const t = await getTranslations("dashboard.nav");
  const tBilling = await getTranslations("billing");
  return (
    <>
      <PageHeader title={t("billing")} description={tBilling("description")} />
      <BillingOverview subscription={SAMPLE} demo />
    </>
  );
}
