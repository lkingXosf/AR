import { CheckIcon } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";

/**
 * Formules affichées sur le site vitrine. Tarifs INDICATIFS : la source de vérité des
 * plans et quotas sera la table `plans` (phase 4, features/billing).
 */
const PLANS = [
  { key: "free", price: 0, highlighted: false },
  { key: "pro", price: 299, highlighted: true },
  { key: "business", price: 899, highlighted: false },
] as const;

const CURRENCY = "MAD";
const FAQ = ["app", "models", "cancel"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pricing");
  return { title: t("metaTitle") };
}

export default async function PricingPage() {
  const t = await getTranslations("pricing");
  const format = await getFormatter();

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
      <div className="mx-auto max-w-2xl space-y-4 text-center">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          {t("title")}
        </h1>
        <p className="text-lg text-muted-foreground">{t("subtitle")}</p>
        <p className="text-xs text-muted-foreground">{t("provisional")}</p>
      </div>

      <div className="mt-14 grid gap-6 lg:grid-cols-3">
        {PLANS.map((plan) => {
          const name = t(`plans.${plan.key}.name`);
          const features = t(`plans.${plan.key}.features`).split("|");
          return (
            <Card
              key={plan.key}
              className={cn(
                "relative rounded-2xl",
                plan.highlighted && "border-primary shadow-lg ring-1 ring-primary",
              )}
            >
              {plan.highlighted && (
                <Badge className="absolute start-6 -top-3">{t("popular")}</Badge>
              )}
              <CardHeader>
                <CardTitle className="font-display text-2xl">{name}</CardTitle>
                <CardDescription>{t(`plans.${plan.key}.description`)}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 space-y-6">
                <p className="flex items-baseline gap-1.5">
                  <span className="text-4xl font-semibold tracking-tight">
                    {format.number(plan.price, {
                      style: "currency",
                      currency: CURRENCY,
                      maximumFractionDigits: 0,
                    })}
                  </span>
                  <span className="text-sm text-muted-foreground">{t("perMonth")}</span>
                </p>
                <ul className="space-y-2.5 text-sm">
                  {features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <CheckIcon className="mt-0.5 size-4 shrink-0 text-olive" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                <Button
                  className="w-full"
                  variant={plan.highlighted ? "default" : "outline"}
                  asChild
                >
                  {plan.key === "business" ? (
                    <Link href="/contact">{t("contactUs")}</Link>
                  ) : (
                    <Link href="/signup">{t("choose", { plan: name })}</Link>
                  )}
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <section className="mx-auto mt-24 max-w-3xl">
        <h2 className="text-center font-display text-3xl font-semibold tracking-tight">
          {t("faqTitle")}
        </h2>
        <div className="mt-10 divide-y rounded-2xl border bg-card">
          {FAQ.map((key) => (
            <details key={key} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {t(`faq.${key}.q`)}
                <span className="text-xl text-muted-foreground transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {t(`faq.${key}.a`)}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
