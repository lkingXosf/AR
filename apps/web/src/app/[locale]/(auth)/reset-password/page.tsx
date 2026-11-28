import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/features/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return { title: t("resetTitle") };
}

/** Lien reçu par e-mail : /[locale]/reset-password?token=... (valable 1 h). */
export default async function ResetPasswordPage() {
  const t = await getTranslations("auth");
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t("resetTitle")}</h1>
        <p className="text-muted-foreground">{t("resetSubtitle")}</p>
      </div>
      {/* Suspense : le formulaire lit ?token= (useSearchParams). */}
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
