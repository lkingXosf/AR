import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getRestaurantModels, ModelsManager } from "@/features/dish-models";
import { ModelGenerator } from "@/features/model-generation";

import { withTenantGuard } from "../../../../../_lib/tenant-guard";

type Props = PageProps<"/[locale]/app/[org]/r/[restaurantId]/models">;

export default async function ModelsPage({ params }: Props) {
  const t = await getTranslations("dashboard.nav");
  const tModels = await getTranslations("models");
  return (
    <>
      <PageHeader title={t("models")} description={tModels("description")} />
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <ModelsLoader params={params} />
      </Suspense>
    </>
  );
}

async function ModelsLoader({ params }: Pick<Props, "params">) {
  const { locale, org, restaurantId } = await params;
  const tGeneration = await getTranslations("modelGeneration");
  const { models, dishes } = await withTenantGuard(() =>
    getRestaurantModels(org, restaurantId, locale),
  );
  return (
    <Tabs defaultValue="upload" className="gap-6">
      <TabsList>
        <TabsTrigger value="upload">{tGeneration("tabUpload")}</TabsTrigger>
        <TabsTrigger value="generate">{tGeneration("tabGenerate")}</TabsTrigger>
      </TabsList>
      <TabsContent value="upload">
        <ModelsManager
          source={{ kind: "live", orgSlug: org, restaurantId }}
          dishes={dishes}
          initialModels={models}
        />
      </TabsContent>
      <TabsContent value="generate">
        <ModelGenerator dishes={dishes} source={{ kind: "live", orgSlug: org, restaurantId }} />
      </TabsContent>
    </Tabs>
  );
}
