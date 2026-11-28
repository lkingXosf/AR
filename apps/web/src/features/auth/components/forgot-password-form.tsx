"use client";

import { Loader2Icon, MailCheckIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { requestPasswordReset } from "../actions";
import { requestPasswordResetSchema } from "../schemas";

/**
 * Mot de passe oublié : action requestPasswordReset. Le message de confirmation est le même
 * que le compte existe ou non (on ne révèle pas les adresses inscrites).
 */
export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const tErrors = useTranslations("errors");
  const locale = useLocale();
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsed = requestPasswordResetSchema.safeParse({
      email: new FormData(event.currentTarget).get("email"),
      locale,
    });
    if (!parsed.success) return setError(t("validation.emailInvalid"));

    setPending(true);
    const result = await requestPasswordReset(parsed.data);
    setPending(false);
    if (!result.ok) {
      return setError(
        result.error === "RATE_LIMITED" ? t("errors.RATE_LIMITED") : tErrors("UNKNOWN"),
      );
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-lg bg-secondary/60 p-4 text-sm">
        <MailCheckIcon className="mt-0.5 size-5 shrink-0 text-primary" />
        {t("resetEmailSent")}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input id="email" name="email" type="email" autoComplete="email" dir="ltr" />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader2Icon className="animate-spin" />}
        {t("sendResetLink")}
      </Button>
    </form>
  );
}
