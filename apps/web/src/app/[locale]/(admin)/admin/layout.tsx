import { Suspense } from "react";

import { AdminGate } from "@/features/admin";

/**
 * Back-office : réservé aux super_admin (requireSuperAdmin(), relu en base).
 * Sans session : redirection vers la connexion ; sans droit : page 403 (forbidden()).
 * Chaque page appelle AUSSI requireAdminAccess() : un layout ne protège pas seul ses pages.
 */
export default function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  return (
    <Suspense fallback={null}>
      {params.then(({ locale }) => (
        <AdminGate locale={locale}>{children}</AdminGate>
      ))}
    </Suspense>
  );
}
