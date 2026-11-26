import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CreateOrganizationForm } from "@/features/organizations";
import { getPublicEnv } from "@/lib/env";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("onboarding");
  return { title: t("metaTitle") };
}

/** Création de la première organisation après l'inscription (protégée par le proxy). */
export default async function OnboardingPage() {
  const t = await getTranslations("onboarding");
  const appHost = new URL(getPublicEnv().NEXT_PUBLIC_APP_URL).host;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>
      <CreateOrganizationForm appHost={appHost} />
    </div>
  );
}
