import {
  ArrowRightIcon,
  BarChart3Icon,
  BoxIcon,
  LanguagesIcon,
  QrCodeIcon,
  SparklesIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

import { PhoneMockup } from "./_components/phone-mockup";

/** Restaurant de démo créé par `pnpm db:seed`. */
const DEMO_MENU_HREF = "/m/atlas-marrakech";

const FEATURES = [
  { key: "ar", icon: BoxIcon },
  { key: "import", icon: SparklesIcon },
  { key: "languages", icon: LanguagesIcon },
  { key: "qr", icon: QrCodeIcon },
  { key: "realtime", icon: ZapIcon },
  { key: "analytics", icon: BarChart3Icon },
] as const satisfies readonly { key: string; icon: LucideIcon }[];

const STEPS = ["import", "models", "share"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home");
  return { title: t("metaTitle") };
}

export default async function HomePage() {
  const t = await getTranslations("home");

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.15fr_1fr]">
          <div className="space-y-7 text-center lg:text-start">
            <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-primary" />
              {t("eyebrow")}
            </span>
            <h1 className="font-display text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              {t("title")}
            </h1>
            <p className="mx-auto max-w-xl text-lg text-pretty text-muted-foreground lg:mx-0">
              {t("subtitle")}
            </p>
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Button size="lg" asChild>
                <Link href="/signup">
                  {t("ctaPrimary")}
                  <ArrowRightIcon className="rtl:rotate-180" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href={DEMO_MENU_HREF}>{t("ctaSecondary")}</Link>
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">{t("trust")}</p>
          </div>

          <PhoneMockup dish={t("mockDish")} price={t("mockPrice")} arLabel={t("mockAr")} />
        </div>
      </section>

      {/* Fonctionnalités */}
      <section id="features" className="scroll-mt-20 border-t bg-secondary/40">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              {t("featuresTitle")}
            </h2>
            <p className="text-muted-foreground">{t("featuresSubtitle")}</p>
          </div>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ key, icon: Icon }) => (
              <div key={key} className="rounded-2xl border bg-card p-6 shadow-xs">
                <div className="mb-4 inline-flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </div>
                <h3 className="mb-2 font-semibold">{t(`features.${key}.title`)}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {t(`features.${key}.body`)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comment ça marche */}
      <section id="how-it-works" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-center font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("howTitle")}
          </h2>
          <ol className="mt-14 grid gap-8 md:grid-cols-3">
            {STEPS.map((key, index) => (
              <li key={key} className="relative space-y-3">
                <span className="font-display text-5xl font-semibold text-primary/25">
                  {index + 1}
                </span>
                <h3 className="text-lg font-semibold">{t(`steps.${key}.title`)}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {t(`steps.${key}.body`)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Appel à l'action */}
      <section className="px-4 pb-20 sm:px-6">
        <div className="mx-auto max-w-6xl rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {t("ctaTitle")}
          </h2>
          <p className="mt-3 opacity-85">{t("ctaBody")}</p>
          <Button size="lg" variant="secondary" asChild className="mt-8">
            <Link href="/signup">{t("ctaButton")}</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
