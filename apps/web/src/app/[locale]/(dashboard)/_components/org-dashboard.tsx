"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";

import { DashboardShell } from "@/components/layout/dashboard-shell";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { Logo } from "@/components/layout/logo";
import { OrgSwitcher } from "@/components/layout/org-switcher";
import { RestaurantSwitcher, type RestaurantOption } from "@/components/layout/restaurant-switcher";
import { SidebarNav, type SidebarSection } from "@/components/layout/sidebar-nav";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import { Separator } from "@/components/ui/separator";
import { Link } from "@/i18n/navigation";

/**
 * Assemble le dashboard d'une organisation à partir de données sérialisables
 * (chargées côté serveur par le layout, après requireTenant()).
 */
export function OrgDashboard({
  orgSlug,
  restaurants,
  userMenuItems,
  children,
}: {
  orgSlug: string;
  restaurants: RestaurantOption[];
  /** Entrées du menu utilisateur (ex. déconnexion), rendues par le layout serveur. */
  userMenuItems: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("dashboard");
  const params = useParams<{ restaurantId?: string }>();
  // Restaurant courant : celui de l'URL, sinon le premier (liens de la barre latérale).
  const restaurantId = params.restaurantId ?? restaurants[0]?.id;
  const org = `/app/${orgSlug}`;
  const restaurantBase = restaurantId ? `${org}/r/${restaurantId}` : org;

  const sections: SidebarSection[] = [
    {
      items: [{ href: org, label: t("nav.overview"), icon: "overview", exact: true }],
    },
    {
      title: t("nav.restaurantSection"),
      items: (
        [
          { path: "menu", label: t("nav.menu"), icon: "menu" },
          { path: "models", label: t("nav.models"), icon: "models" },
          { path: "qr-codes", label: t("nav.qrCodes"), icon: "qrCodes" },
          { path: "import", label: t("nav.import"), icon: "import" },
          { path: "analytics", label: t("nav.analytics"), icon: "analytics" },
          { path: "settings", label: t("nav.restaurantSettings"), icon: "settings" },
        ] as const
      ).map((item) => ({
        href: `${restaurantBase}/${item.path}`,
        label: item.label,
        icon: item.icon,
        disabled: !restaurantId,
      })),
    },
    {
      title: t("nav.organizationSection"),
      items: [
        { href: `${org}/billing`, label: t("nav.billing"), icon: "billing" },
        { href: `${org}/team`, label: t("nav.team"), icon: "team" },
      ],
    },
  ];

  return (
    <DashboardShell
      openSidebarLabel={t("openSidebar")}
      sidebar={(close) => (
        <div className="flex h-full flex-col">
          <div className="flex h-14 items-center px-5">
            <Link href="/" onClick={close}>
              <Logo />
            </Link>
          </div>
          <div className="space-y-3 px-3 pt-2">
            <OrgSwitcher
              orgSlug={orgSlug}
              labels={{ label: t("orgSwitcher.label"), create: t("orgSwitcher.create") }}
            />
            <RestaurantSwitcher
              orgSlug={orgSlug}
              restaurants={restaurants}
              labels={{
                label: t("restaurantSwitcher.label"),
                placeholder: t("restaurantSwitcher.placeholder"),
                none: t("restaurantSwitcher.none"),
              }}
            />
          </div>
          <Separator className="my-4" />
          <div className="flex-1 overflow-y-auto px-3 pb-6">
            <SidebarNav sections={sections} onNavigate={close} />
          </div>
        </div>
      )}
      header={
        <div className="ms-auto flex items-center gap-1">
          <LocaleSwitcher compact />
          <ThemeToggle />
          <UserMenu label={t("userMenu.label")}>{userMenuItems}</UserMenu>
        </div>
      }
    >
      {children}
    </DashboardShell>
  );
}
