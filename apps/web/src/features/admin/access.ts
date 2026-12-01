/**
 * Contrôle d'accès du back-office /admin (super_admin uniquement).
 *
 * user.is_super_admin est relu EN BASE à chaque requête par requireSuperAdmin()
 * (src/lib/db/tenant.ts). Il n'est jamais modifiable par l'app : input: false dans Better Auth,
 * aucune action ni route ne l'écrit (seul le seed local le fait). Voir docs/security.md.
 *
 * Le layout /admin ne suffit pas : layouts et pages s'affichent en parallèle. Chaque page
 * appelle donc requireAdminAccess(), et chaque query/action du module appelle
 * requireSuperAdmin() (vérifié par tests/admin-access.test.ts).
 */
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";

import { requireSuperAdmin } from "@/lib/db/tenant";
import { ForbiddenError, UnauthenticatedError } from "@/lib/errors";

/** Une seule vérification par requête, même si le layout et la page l'appellent tous les deux. */
const checkSuperAdmin = cache(requireSuperAdmin);

/**
 * Garde des pages /[locale]/admin :
 *  - sans session : redirection vers /[locale]/login?next=/[locale]/admin ;
 *  - session sans droit super_admin : forbidden() (page 403 app/[locale]/forbidden.tsx) ;
 *  - super_admin : renvoie son userId.
 */
export async function requireAdminAccess(locale: string): Promise<{ userId: string }> {
  let failure: unknown;
  try {
    return await checkSuperAdmin();
  } catch (error) {
    failure = error;
  }
  if (failure instanceof UnauthenticatedError) {
    redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/admin`)}`);
  }
  if (failure instanceof ForbiddenError) forbidden();
  throw failure;
}
