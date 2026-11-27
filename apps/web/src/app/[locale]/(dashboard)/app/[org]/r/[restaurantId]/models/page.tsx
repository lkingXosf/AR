import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ModelsManager } from "@/features/ar-viewer";
import { ModelGenerator } from "@/features/model-generation";

// L'appartenance du restaurant est vérifiée par le layout r/[restaurantId].
export default async function ModelsPage() {
  const t = await getTranslations("dashboard.nav");
  const tModels = await getTranslations("models");
  const tGeneration = await getTranslations("modelGeneration");
  return (
    <>
      <PageHeader title={t("models")} description={tModels("description")} />
      {/* TODO(ar-viewer) : plats et modèles du restaurant via les queries de la plateforme. */}
      <Tabs defaultValue="upload" className="gap-6">
        <TabsList>
          <TabsTrigger value="upload">{tGeneration("tabUpload")}</TabsTrigger>
          <TabsTrigger value="generate">{tGeneration("tabGenerate")}</TabsTrigger>
        </TabsList>
        <TabsContent value="upload">
          <ModelsManager dishes={[]} />
        </TabsContent>
        <TabsContent value="generate">
          <ModelGenerator dishes={[]} />
        </TabsContent>
      </Tabs>
    </>
  );
}
