import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { DEMO_MENU } from "@/features/menu";
import { QrCodesManager } from "@/features/qr-codes";
import { getPublicEnv } from "@/lib/env";

export default async function DemoQrCodesPage() {
  const t = await getTranslations("dashboard.nav");
  const tQr = await getTranslations("qrCodes");
  return (
    <>
      <PageHeader title={t("qrCodes")} description={tQr("description")} />
      <QrCodesManager
        appUrl={getPublicEnv().NEXT_PUBLIC_APP_URL}
        restaurant={{ name: DEMO_MENU.restaurant.name, slug: "demo", isPublished: true }}
        initialTables={["1", "2", "3", "4", "5", "6"]}
      />
    </>
  );
}
