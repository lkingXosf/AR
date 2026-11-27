import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { ModelsManager } from "@/features/ar-viewer";

// L'appartenance du restaurant est vérifiée par le layout r/[restaurantId].
export default async function ModelsPage() {
  const t = await getTranslations("dashboard.nav");
  const tModels = await getTranslations("models");
  return (
    <>
      <PageHeader title={t("models")} description={tModels("description")} />
      {/* TODO(ar-viewer) : plats et modèles du restaurant via les queries de la plateforme. */}
      <ModelsManager dishes={[]} />
    </>
  );
}
