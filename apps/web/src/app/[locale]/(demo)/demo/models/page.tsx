import { getLocale, getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ModelsManager, type DishModelRecord } from "@/features/dish-models";
import { DEMO_MENU } from "@/features/menu";
import { ModelGenerator } from "@/features/model-generation";
import { isLocale, defaultLocale } from "@/i18n/config";
import { localize } from "@/lib/localized-text";

export default async function DemoModelsPage() {
  const t = await getTranslations("dashboard.nav");
  const tModels = await getTranslations("models");
  const tGeneration = await getTranslations("modelGeneration");
  const raw = await getLocale();
  const locale = isLocale(raw) ? raw : defaultLocale;

  const dishes = DEMO_MENU.categories.flatMap((category) => category.dishes);
  const models: DishModelRecord[] = dishes.flatMap((dish) =>
    dish.model
      ? [
          {
            id: dish.model.id,
            fileName: dish.model.glbUrl.split("/").pop() ?? "model.glb",
            glbUrl: dish.model.glbUrl,
            sizeBytes: 8_110_040,
            realWidthCm: dish.model.realWidthCm,
            dishId: dish.id,
          },
        ]
      : [],
  );

  const options = dishes.map((dish) => ({ id: dish.id, name: localize(dish.name, locale, "fr") }));

  return (
    <>
      <PageHeader title={t("models")} description={tModels("description")} />
      <Tabs defaultValue="upload" className="gap-6">
        <TabsList>
          <TabsTrigger value="upload">{tGeneration("tabUpload")}</TabsTrigger>
          <TabsTrigger value="generate">{tGeneration("tabGenerate")}</TabsTrigger>
        </TabsList>
        <TabsContent value="upload">
          <ModelsManager source={{ kind: "demo" }} initialModels={models} dishes={options} />
        </TabsContent>
        <TabsContent value="generate">
          <ModelGenerator dishes={options} source={{ kind: "demo" }} />
        </TabsContent>
      </Tabs>
    </>
  );
}
