import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { AdminConsole, SAMPLE_ADMIN_ROWS, SAMPLE_ADMIN_STATS } from "@/features/admin";

export default async function DemoAdminPage() {
  const t = await getTranslations("admin");
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <AdminConsole stats={SAMPLE_ADMIN_STATS} initialRows={SAMPLE_ADMIN_ROWS} demo />
    </>
  );
}
