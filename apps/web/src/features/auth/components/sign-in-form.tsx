"use client";

import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "@/i18n/navigation";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/constants";

import { signIn } from "../actions";
import { signInSchema } from "../schemas";

import {
  authErrorCode,
  fieldErrorKeys,
  type AuthField,
  type AuthValidationKey,
} from "./auth-error";
import { PasswordInput } from "./password-input";
import { useAfterAuthRedirect } from "./use-after-auth-redirect";

/** Connexion : action signIn (erreur toujours générique, rate limiting côté serveur). */
export function SignInForm() {
  const t = useTranslations("auth");
  const tErrors = useTranslations("errors");
  const redirectAfterAuth = useAfterAuthRedirect();
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<AuthField, AuthValidationKey>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const data = new FormData(event.currentTarget);
    const input = { email: data.get("email"), password: data.get("password") };
    const parsed = signInSchema.safeParse(input);
    if (!parsed.success) {
      setFieldErrors(fieldErrorKeys(parsed.error.issues.map((issue) => issue.path[0]!)));
      return;
    }
    setFieldErrors({});

    setPending(true);
    const result = await signIn(parsed.data);
    if (!result.ok) {
      const code = authErrorCode(result.error);
      setFormError(code ? t(`errors.${code}`) : tErrors("UNKNOWN"));
      setPending(false);
      return;
    }
    redirectAfterAuth(result.data.organizationSlug);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          dir="ltr"
          aria-invalid={!!fieldErrors.email}
          aria-describedby={fieldErrors.email ? "email-error" : undefined}
        />
        {fieldErrors.email && (
          <p id="email-error" className="text-sm text-destructive">
            {t(`validation.${fieldErrors.email}`, { min: PASSWORD_MIN_LENGTH })}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">{t("password")}</Label>
          <Link href="/forgot-password" className="text-xs text-primary hover:underline">
            {t("forgotPassword")}
          </Link>
        </div>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          aria-invalid={!!fieldErrors.password}
        />
      </div>

      {formError && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader2Icon className="animate-spin" />}
        {t("loginButton")}
      </Button>
    </form>
  );
}
