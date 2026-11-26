"use client";

import { MenuIcon } from "lucide-react";
import { useLocale } from "next-intl";
import { useState } from "react";

import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { localeDirection } from "@/i18n/config";
import { Link } from "@/i18n/navigation";

type NavLink = { href: string; label: string };

/** Menu mobile du site vitrine : s'ouvre depuis le côté « fin » de la ligne (droite en FR, gauche en AR). */
export function MobileNav({
  links,
  login,
  signup,
  openLabel,
}: {
  links: NavLink[];
  login: NavLink;
  signup: NavLink;
  openLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const side = localeDirection(useLocale()) === "rtl" ? "left" : "right";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label={openLabel}>
          <MenuIcon />
        </Button>
      </SheetTrigger>
      <SheetContent side={side} className="w-72">
        <SheetHeader>
          <SheetTitle>
            <Logo />
          </SheetTitle>
        </SheetHeader>
        <nav className="flex flex-col gap-1 px-4">
          {links.map((link) => (
            <Button
              key={link.href}
              variant="ghost"
              asChild
              className="justify-start"
              onClick={() => setOpen(false)}
            >
              <Link href={link.href}>{link.label}</Link>
            </Button>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2 p-4">
          <Button variant="outline" asChild>
            <Link href={login.href}>{login.label}</Link>
          </Button>
          <Button asChild>
            <Link href={signup.href}>{signup.label}</Link>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
