import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";

import { defaultLocale, isLocale } from "@/i18n/config";
import { redirect } from "@/i18n/navigation";
import { AppError } from "@/lib/errors";

/**
 * Exécute une lecture protégée par requireTenant() et transforme ses erreurs en navigation :
 *  - 401 (pas de session) -> page de connexion ;
 *  - 403 / 404 (pas membre, autre organisation, introuvable) -> 404, sans révéler l'existence.
 * Toute autre erreur (dont les signaux internes de Next.js) est relancée telle quelle.
 */
export async function withTenantGuard<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    if (error.status === 401) {
      const locale = await rootLocale();
      redirect({ href: "/login", locale: isLocale(locale) ? locale : defaultLocale });
    }
    notFound();
  }
}
