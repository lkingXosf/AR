import { ClockIcon, MailIcon } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ContactForm } from "../_components/contact-form";
import { CONTACT_EMAIL } from "../_components/contact-info";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("contact");
  return { title: t("metaTitle") };
}

export default async function ContactPage() {
  const t = await getTranslations("contact");

  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1fr_1.2fr]">
      <div className="space-y-6">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          {t("title")}
        </h1>
        <p className="text-lg text-muted-foreground">{t("subtitle")}</p>
        <dl className="space-y-4 pt-4">
          <div className="flex items-start gap-3">
            <MailIcon className="mt-0.5 size-5 text-primary" />
            <div>
              <dt className="text-sm font-medium">{t("emailLabel")}</dt>
              <dd className="text-sm text-muted-foreground" dir="ltr">
                {CONTACT_EMAIL}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ClockIcon className="mt-0.5 size-5 text-primary" />
            <div>
              <dt className="text-sm font-medium">{t("hoursLabel")}</dt>
              <dd className="text-sm text-muted-foreground">{t("hours")}</dd>
            </div>
          </div>
        </dl>
      </div>

      <div className="rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
        <ContactForm />
      </div>
    </div>
  );
}
