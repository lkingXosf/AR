import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { BillingOverview, getSubscriptionOverview } from "@/features/billing";

import { withTenantGuard } from "../../../_lib/tenant-guard";

type Props = PageProps<"/[locale]/app/[org]/billing">;

/** Abonnement de l'organisation (réservé aux owners : facturation). */
export default async function BillingPage({ params }: Props) {
  const t = await getTranslations("dashboard.nav");
  const tBilling = await getTranslations("billing");
  return (
    <>
      <PageHeader title={t("billing")} description={tBilling("description")} />
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <BillingLoader params={params} />
      </Suspense>
    </>
  );
}

async function BillingLoader({ params }: Pick<Props, "params">) {
  const { org } = await params;
  const subscription = await withTenantGuard(() => getSubscriptionOverview(org));
  return <BillingOverview subscription={subscription} orgSlug={org} />;
}
