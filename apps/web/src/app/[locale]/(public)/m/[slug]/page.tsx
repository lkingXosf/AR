import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { getPublicMenu, PublicMenuContent, publicMenuMetadata } from "@/features/public-menu";

/**
 * Menu public d'un restaurant, consulté via QR code. Rendu côté serveur ; seuls la navigation
 * des catégories et la fiche du plat sont interactifs. Restaurant inconnu, non publié ou slug
 * invalide : 404 traduite (not-found.tsx).
 */
export default function PublicMenuPage({ params }: PageProps<"/[locale]/m/[slug]">) {
  return (
    <Suspense fallback={null}>
      {params.then(({ locale, slug }) => (
        <PublicMenuContent locale={locale} slug={slug} />
      ))}
    </Suspense>
  );
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/m/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  // Lecture en base à la requête (mysql2 lit l'heure courante : jamais pendant un prérendu).
  await connection();
  // Même requête que la page : getPublicMenu est dédupliquée par requête (React cache).
  return publicMenuMetadata(await getPublicMenu(slug), locale);
}
