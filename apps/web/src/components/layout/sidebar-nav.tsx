"use client";

import {
  BarChart3Icon,
  BoxIcon,
  CreditCardIcon,
  LayoutDashboardIcon,
  QrCodeIcon,
  SettingsIcon,
  SparklesIcon,
  UsersIcon,
  UtensilsIcon,
  type LucideIcon,
} from "lucide-react";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";

/** Icônes disponibles (clé sérialisable : les composants ne passent pas du serveur au client). */
const ICONS = {
  overview: LayoutDashboardIcon,
  menu: UtensilsIcon,
  models: BoxIcon,
  qrCodes: QrCodeIcon,
  import: SparklesIcon,
  analytics: BarChart3Icon,
  settings: SettingsIcon,
  billing: CreditCardIcon,
  team: UsersIcon,
} satisfies Record<string, LucideIcon>;

export type SidebarIcon = keyof typeof ICONS;

export type SidebarItem = {
  href: string;
  label: string;
  icon: SidebarIcon;
  /** Actif uniquement sur l'URL exacte (ex. vue d'ensemble), sinon aussi sur les sous-pages. */
  exact?: boolean;
  disabled?: boolean;
};

export type SidebarSection = { title?: string; items: SidebarItem[] };

export function SidebarNav({
  sections,
  onNavigate,
}: {
  sections: SidebarSection[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-6">
      {sections.map((section, index) => (
        <div key={section.title ?? index} className="flex flex-col gap-1">
          {section.title && (
            <p className="px-3 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {section.title}
            </p>
          )}
          {section.items.map((item) => {
            const Icon = ICONS[item.icon];
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const className = cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
              item.disabled && "pointer-events-none opacity-40",
            );

            return item.disabled ? (
              <span key={item.href} className={className} aria-disabled="true">
                <Icon className="size-4" />
                {item.label}
              </span>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className={className}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
              >
                <Icon className={cn("size-4", active && "text-primary")} />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
