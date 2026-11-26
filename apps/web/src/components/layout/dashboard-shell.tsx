"use client";

import { MenuIcon } from "lucide-react";
import { useLocale } from "next-intl";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { localeDirection } from "@/i18n/config";

/**
 * Coquille du dashboard : barre latérale fixe sur desktop, tiroir sur mobile, header en haut.
 * Les contenus (navigation, sélecteurs, menu utilisateur) sont fournis par l'appelant.
 */
export function DashboardShell({
  sidebar,
  header,
  children,
  openSidebarLabel,
}: {
  /** Contenu de la barre latérale ; reçoit `close` pour fermer le tiroir mobile après navigation. */
  sidebar: (close: () => void) => ReactNode;
  header: ReactNode;
  children: ReactNode;
  openSidebarLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const side = localeDirection(useLocale()) === "rtl" ? "right" : "left";

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-e border-sidebar-border bg-sidebar lg:flex">
        {sidebar(() => {})}
      </aside>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side={side} className="w-72 gap-0 bg-sidebar p-0">
          <SheetTitle className="sr-only">{openSidebarLabel}</SheetTitle>
          {sidebar(() => setOpen(false))}
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur sm:px-5">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label={openSidebarLabel}
            onClick={() => setOpen(true)}
          >
            <MenuIcon />
          </Button>
          {header}
        </header>
        <main id="content" className="flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
