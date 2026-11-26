import { getTranslations } from "next-intl/server";

import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Link } from "@/i18n/navigation";

/** Pages d'authentification : formulaire à gauche (à droite en arabe), visuel de marque à côté. */
export default async function AuthLayout({ children }: LayoutProps<"/[locale]">) {
  const t = await getTranslations("auth");

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col">
        <header className="flex items-center justify-between p-4 sm:p-6">
          <Link href="/">
            <Logo />
          </Link>
          <div className="flex items-center gap-1">
            <LocaleSwitcher compact />
            <ThemeToggle />
          </div>
        </header>
        <main className="flex flex-1 items-center justify-center px-4 pb-16 sm:px-6">
          <div className="w-full max-w-sm">{children}</div>
        </main>
      </div>

      <aside className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-end">
        <div className="absolute inset-0 [background-image:radial-gradient(circle_at_1px_1px,currentColor_1px,transparent_0)] [background-size:22px_22px] opacity-20" />
        <div className="absolute -end-24 -top-24 size-96 rounded-full bg-primary-foreground/10 blur-2xl" />
        <figure className="relative space-y-4 p-12">
          <blockquote className="font-display text-3xl leading-snug font-medium text-balance">
            {t("asideTitle")}
          </blockquote>
          <figcaption className="text-sm opacity-80">{t("asideAuthor")}</figcaption>
        </figure>
      </aside>
    </div>
  );
}
