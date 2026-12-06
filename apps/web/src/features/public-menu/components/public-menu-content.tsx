import { notFound } from "next/navigation";
import { connection } from "next/server";

import { getPublicMenu } from "../queries";

import { PublicMenuView } from "./public-menu-view";

/**
 * Lit le menu public et l'affiche. Restaurant inconnu, non publié ou slug invalide : notFound()
 * (page 404 traduite du segment).
 */
export async function PublicMenuContent({
  locale,
  slug,
}: Readonly<{ locale: string; slug: string }>) {
  // Lecture en base à chaque requête (pas encore de cache, voir le README du module) :
  // sans connection(), Next tenterait de la prérendre (mysql2 lit l'heure courante).
  await connection();
  const menu = await getPublicMenu(slug);
  if (!menu) notFound();
  return <PublicMenuView menu={menu} locale={locale} />;
}
