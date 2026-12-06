import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { FirstMenuPrompt, getMenuEditorData, MenuEditor, MenuTabs } from "@/features/menu";

import { withTenantGuard } from "../../../../../_lib/tenant-guard";

type Props = PageProps<"/[locale]/app/[org]/r/[restaurantId]/menu">;

/** Dashboard « Menu » : menus du restaurant (onglets), catégories et plats (données réelles). */
export default async function MenuPage({ params, searchParams }: Props) {
  const t = await getTranslations("dashboard.nav");
  const tEditor = await getTranslations("menuEditor");

  return (
    <>
      <PageHeader title={t("menu")} description={tEditor("description")} />
      <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
        <MenuLoader params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function MenuLoader({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { org, restaurantId } = await params;
  const { menu } = await searchParams;
  const data = await withTenantGuard(() =>
    getMenuEditorData(org, restaurantId, typeof menu === "string" ? menu : undefined),
  );
  const basePath = `/app/${org}/r/${restaurantId}/menu`;
  const common = {
    orgSlug: org,
    restaurantId: data.restaurant.id,
    defaultLocale: data.restaurant.defaultLocale,
    basePath,
  };

  if (!data.activeMenuId) return <FirstMenuPrompt {...common} />;

  return (
    <div className="space-y-6">
      <MenuTabs {...common} menus={data.menus} activeMenuId={data.activeMenuId} />
      <MenuEditor
        // key : l'éditeur repart des données du serveur quand on change de menu.
        key={data.activeMenuId}
        initialMenu={{ restaurant: data.restaurant, categories: data.categories }}
        source={{ kind: "live", orgSlug: org, menuId: data.activeMenuId }}
      />
    </div>
  );
}
