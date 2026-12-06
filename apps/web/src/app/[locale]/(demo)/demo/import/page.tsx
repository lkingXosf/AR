import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { DEMO_MENU } from "@/features/menu";
import { ImportWizard } from "@/features/menu-import";

export default async function DemoImportPage() {
  const t = await getTranslations("dashboard.nav");
  const tImport = await getTranslations("menuImport");
  return (
    <>
      <PageHeader title={t("import")} description={tImport("description")} />
      <ImportWizard
        source={{ kind: "demo", restaurantId: DEMO_MENU.restaurant.id }}
        currency={DEMO_MENU.restaurant.currency}
        menuHref="/demo/menu"
      />
    </>
  );
}
