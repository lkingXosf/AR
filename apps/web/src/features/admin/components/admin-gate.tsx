import type { ReactNode } from "react";

import { requireAdminAccess } from "../access";

/**
 * N'affiche `children` qu'à un super_admin (redirection vers la connexion sinon, ou 403).
 * À placer sous un <Suspense> : la session est lue à la requête (Cache Components).
 */
export async function AdminGate({ locale, children }: { locale: string; children: ReactNode }) {
  await requireAdminAccess(locale);
  return children;
}
