import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import {
  DEMO_RESTAURANT_SLUG,
  getPublicMenu,
  PublicMenuView,
  toDemoPublicMenu,
  type PublicMenuViewData,
} from "@/features/public-menu";

/** Menu de démonstration (sans base) ou menu publié lu par slug, sans session. */
async function loadMenu(slug: string): Promise<PublicMenuViewData | null> {
  if (slug === DEMO_RESTAURANT_SLUG) return toDemoPublicMenu();
  // Lecture en base à chaque requête (pas encore de cache, voir le README du module) :
  // sans connection(), Next tenterait de la prérendre.
  await connection();
  // TODO(dish_models) : ajouter le modèle 3D de chaque plat quand la table existera.
  return getPublicMenu(slug);
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/m/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const menu = await loadMenu(slug);
  const t = await getTranslations("publicMenu");
  return { title: menu?.restaurant.name ?? t("notFoundTitle") };
}

/** Menu public d'un restaurant, ouvert depuis le QR code. Inconnu ou non publié : 404. */
export default function PublicMenuPage({ params }: PageProps<"/[locale]/m/[slug]">) {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <PublicMenuLoader params={params} />
    </Suspense>
  );
}

async function PublicMenuLoader({ params }: Pick<PageProps<"/[locale]/m/[slug]">, "params">) {
  const { slug } = await params;
  const menu = await loadMenu(slug);
  if (!menu) notFound();
  return <PublicMenuView menu={menu} />;
}

function MenuSkeleton() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 p-5">
      <Skeleton className="h-9 w-48" />
      <div className="flex gap-2">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-8 w-24 rounded-full" />
        ))}
      </div>
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-28 rounded-2xl" />
      ))}
    </div>
  );
}
