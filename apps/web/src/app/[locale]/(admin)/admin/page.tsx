import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/empty-state";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminConsole, getPlatformStats, requireAdminAccess } from "@/features/admin";
import { Link } from "@/i18n/navigation";

/** Back-office de la plateforme : réservé aux super_admin (layout + garde de la page). */
export default async function AdminPage({ params }: PageProps<"/[locale]/admin">) {
  const t = await getTranslations("admin");
  return (
    <div className="min-h-dvh">
      <header className="flex h-14 items-center gap-3 border-b px-4 sm:px-6">
        <Link href="/">
          <Logo />
        </Link>
        <span className="text-sm text-muted-foreground">{t("title")}</span>
        <div className="ms-auto flex items-center gap-1">
          <LocaleSwitcher compact />
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        <PageHeader title={t("title")} description={t("description")} />
        <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
          <AdminContent params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function AdminContent({ params }: Pick<PageProps<"/[locale]/admin">, "params">) {
  const { locale } = await params;
  // Garde de la page elle-même (le layout ne suffit pas, voir features/admin/access.ts).
  await requireAdminAccess(locale);
  const stats = await getPlatformStats();
  return (
    <AdminConsole
      stats={{
        organizations: stats.organizations,
        restaurants: stats.restaurants,
        users: stats.users,
        // Abonnements et revenus : disponibles avec le module billing (tables plans / subscriptions).
        activeSubscriptions: null,
        mrr: null,
        currency: "MAD",
      }}
      // TODO(admin) : liste des restaurants via la query du back-office (actions d'administration).
      initialRows={[]}
    />
  );
}
