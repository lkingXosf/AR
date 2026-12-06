import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { DEMO_MENU, MenuEditor } from "@/features/menu";

export default async function DemoMenuPage() {
  const t = await getTranslations("dashboard.nav");
  const tEditor = await getTranslations("menuEditor");

  return (
    <>
      <PageHeader title={t("menu")} description={tEditor("description")} />
      <MenuEditor initialMenu={DEMO_MENU} source={{ kind: "demo" }} />
    </>
  );
}
