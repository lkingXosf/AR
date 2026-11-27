import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/empty-state";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminConsole, SAMPLE_ADMIN_ROWS, SAMPLE_ADMIN_STATS } from "@/features/admin";
import { Link } from "@/i18n/navigation";
import { requireSuperAdmin } from "@/lib/db/tenant";

import { withTenantGuard } from "../../(dashboard)/_lib/tenant-guard";

/** Back-office de la plateforme : réservé aux super_admin (vérifié côté serveur). */
export default async function AdminPage() {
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
          <AdminContent />
        </Suspense>
      </main>
    </div>
  );
}

async function AdminContent() {
  // 401 -> connexion ; utilisateur non super_admin -> 404 (on ne révèle pas le back-office).
  await withTenantGuard(() => requireSuperAdmin());
  // TODO(admin) : queries de la plateforme (restaurants, abonnements, chiffres).
  return <AdminConsole stats={SAMPLE_ADMIN_STATS} initialRows={SAMPLE_ADMIN_ROWS} demo />;
}
