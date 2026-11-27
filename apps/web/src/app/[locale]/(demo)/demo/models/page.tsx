import { getLocale, getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/empty-state";
import { ModelsManager, type DishModelRecord } from "@/features/ar-viewer";
import { DEMO_MENU } from "@/features/menu";
import { isLocale, defaultLocale } from "@/i18n/config";
import { localize } from "@/lib/localized-text";

export default async function DemoModelsPage() {
  const t = await getTranslations("dashboard.nav");
  const tModels = await getTranslations("models");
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

  return (
    <>
      <PageHeader title={t("models")} description={tModels("description")} />
      <ModelsManager
        initialModels={models}
        dishes={dishes.map((dish) => ({ id: dish.id, name: localize(dish.name, locale, "fr") }))}
      />
    </>
  );
}
