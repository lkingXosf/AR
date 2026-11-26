"use client";

import { ExternalLinkIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { DashboardShell } from "@/components/layout/dashboard-shell";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { Logo } from "@/components/layout/logo";
import { SidebarNav, type SidebarSection } from "@/components/layout/sidebar-nav";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Link } from "@/i18n/navigation";

/**
 * Dashboard de DÉMONSTRATION (/[locale]/demo/...) : mêmes écrans que le vrai dashboard,
 * sur le restaurant fictif, sans connexion ni base de données. Pour tester l'interface.
 */
export function DemoDashboard({
  restaurantName,
  children,
}: {
  restaurantName: string;
  children: ReactNode;
}) {
  const t = useTranslations("dashboard");
  const tDemo = useTranslations("demo");

  const sections: SidebarSection[] = [
    {
      title: t("nav.restaurantSection"),
      items: [
        { href: "/demo/menu", label: t("nav.menu"), icon: "menu" },
        { href: "/demo/models", label: t("nav.models"), icon: "models" },
        { href: "/demo/qr-codes", label: t("nav.qrCodes"), icon: "qrCodes" },
        { href: "/demo/import", label: t("nav.import"), icon: "import" },
        { href: "/demo/analytics", label: t("nav.analytics"), icon: "analytics" },
      ],
    },
    {
      title: t("nav.organizationSection"),
      items: [
        { href: "/demo/billing", label: t("nav.billing"), icon: "billing" },
        { href: "/demo/admin", label: tDemo("admin"), icon: "settings" },
      ],
    },
  ];

  return (
    <DashboardShell
      openSidebarLabel={t("openSidebar")}
      sidebar={(close) => (
        <div className="flex h-full flex-col">
          <div className="flex h-14 items-center gap-2 px-5">
            <Link href="/" onClick={close}>
              <Logo />
            </Link>
            <Badge variant="secondary">{tDemo("badge")}</Badge>
          </div>
          <div className="px-5 pt-2 text-sm font-semibold">{restaurantName}</div>
          <Separator className="my-4" />
          <div className="flex-1 overflow-y-auto px-3 pb-6">
            <SidebarNav sections={sections} onNavigate={close} />
          </div>
        </div>
      )}
      header={
        <div className="flex flex-1 items-center gap-2">
          <p className="hidden truncate text-sm text-muted-foreground md:block">
            {tDemo("notice")}
          </p>
          <div className="ms-auto flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/m/demo" target="_blank">
                <ExternalLinkIcon />
                <span className="hidden sm:inline">{t("viewPublicMenu")}</span>
              </Link>
            </Button>
            <LocaleSwitcher compact />
            <ThemeToggle />
          </div>
        </div>
      }
    >
      {children}
    </DashboardShell>
  );
}
