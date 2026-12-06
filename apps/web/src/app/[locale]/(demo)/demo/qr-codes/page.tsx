import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { DEMO_MENU } from "@/features/menu";
import { QrCodesManager, type QrCodeItem } from "@/features/qr-codes";
import { getPublicEnv } from "@/lib/env";

export default async function DemoQrCodesPage() {
  const t = await getTranslations("dashboard.nav");
  const tQr = await getTranslations("qrCodes");
  const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const code = (id: string, label: string | null): QrCodeItem => ({
    id,
    label,
    isActive: true,
    url: `${appUrl}/fr/m/demo?qr=${id}`,
  });
  const codes = [
    code("demo-general", null),
    ...[1, 2, 3, 4, 5, 6].map((table) =>
      code(`demo-table-${table}`, tQr("tableLabel", { label: String(table) })),
    ),
  ];

  return (
    <>
      <PageHeader title={t("qrCodes")} description={tQr("description")} />
      <QrCodesManager
        source={{ kind: "demo" }}
        restaurant={{ name: DEMO_MENU.restaurant.name, slug: "demo", isPublished: true }}
        initialCodes={codes}
      />
    </>
  );
}
