import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SignUpForm } from "@/features/auth";
import { Link } from "@/i18n/navigation";
import { getPublicEnv } from "@/lib/env";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("signupTitle") };
}

/** Inscription : crée le compte ET l'organisation (action signUp de la plateforme). */
export default async function SignupPage() {
  const t = await getTranslations("auth");
  const appHost = new URL(getPublicEnv().NEXT_PUBLIC_APP_URL).host;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t("signupTitle")}</h1>
        <p className="text-muted-foreground">{t("signupSubtitle")}</p>
      </div>
      {/* Suspense : le formulaire lit ?next= (useSearchParams). */}
      <Suspense>
        <SignUpForm appHost={appHost} />
      </Suspense>
      <p className="text-center text-sm text-muted-foreground">
        {t("hasAccount")}{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          {t("goToLogin")}
        </Link>
      </p>
    </div>
  );
}
