import { getTranslations } from "next-intl/server";

import { Logo } from "@/components/layout/logo";
import { Link } from "@/i18n/navigation";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");

  const columns = [
    {
      title: t("product"),
      links: [
        { href: "/#features", label: nav("features") },
        { href: "/pricing", label: nav("pricing") },
        { href: "/login", label: nav("login") },
      ],
    },
    {
      title: t("company"),
      links: [
        { href: "/contact", label: nav("contact") },
        // TODO : pages légales à rédiger avant la mise en production.
        { href: "/contact", label: t("legal") },
        { href: "/contact", label: t("privacy") },
      ],
    },
  ];

  return (
    <footer className="border-t bg-secondary/40">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[2fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-xs text-sm text-muted-foreground">{t("tagline")}</p>
        </div>
        {columns.map((column) => (
          <div key={column.title} className="space-y-3">
            <h3 className="text-sm font-semibold">{column.title}</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="transition-colors hover:text-foreground">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t py-6 text-center text-xs text-muted-foreground">
        © AR Menu. {t("rights")}
      </div>
    </footer>
  );
}
