import { Suspense } from "react";

import { getPlatformStats, requireAdminAccess } from "@/features/admin";

// TODO(admin) : back-office super_admin (UI à construire).
export default function AdminPage({ params }: PageProps<"/[locale]/admin">) {
  return (
    <main className="p-8">
      <h1 className="text-2xl font-semibold">Administration</h1>
      <Suspense fallback={<p>Chargement…</p>}>
        {params.then(({ locale }) => (
          <PlatformOverview locale={locale} />
        ))}
      </Suspense>
    </main>
  );
}

async function PlatformOverview({ locale }: { locale: string }) {
  // Garde de la page elle-même (le layout ne suffit pas, voir features/admin/access.ts).
  await requireAdminAccess(locale);
  const stats = await getPlatformStats();
  return (
    <ul>
      <li>Organisations : {stats.organizations}</li>
      <li>Utilisateurs : {stats.users}</li>
      <li>Restaurants : {stats.restaurants}</li>
    </ul>
  );
}
