import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getImportPageData, ImportWizard } from "@/features/menu-import";
import { defaultLocale, isLocale } from "@/i18n/config";
import { localize } from "@/lib/localized-text";

import { withTenantGuard } from "../../../../../_lib/tenant-guard";

type Props = PageProps<"/[locale]/app/[org]/r/[restaurantId]/import">;

export default async function ImportPage({ params }: Props) {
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

async function ImportLoader({ params }: Pick<Props, "params">) {
  const { locale, org, restaurantId } = await params;
  const data = await withTenantGuard(() => getImportPageData(org, restaurantId));
  const uiLocale = isLocale(locale) ? locale : defaultLocale;
  return (
    <ImportWizard
      source={{
        kind: "live",
        orgSlug: org,
        restaurantId: data.restaurant.id,
        menus: data.menus.map((menu) => ({ id: menu.id, name: localize(menu.name, uiLocale) })),
        initialJob: data.openJob,
        aiAvailable: data.aiAvailable,
      }}
      currency={data.restaurant.currency}
      menuHref={`/app/${org}/r/${data.restaurant.id}/menu`}
    />
  );
}
