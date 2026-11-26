"use client";

import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn } from "@/lib/auth/client";

import { signInSchema, type AuthValidationKey } from "../schemas";

import { authErrorCode } from "./auth-error";
import { PasswordInput } from "./password-input";
import { useAfterAuthRedirect } from "./use-after-auth-redirect";

type FieldErrors = Partial<Record<"email" | "password", AuthValidationKey>>;

export function SignInForm() {
  const t = useTranslations("auth");
  const tErrors = useTranslations("errors");
  const redirectAfterAuth = useAfterAuthRedirect();
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const data = new FormData(event.currentTarget);
    const parsed = signInSchema.safeParse({
      email: data.get("email"),
      password: data.get("password"),
    });
    if (!parsed.success) {
      setFieldErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [issue.path[0], issue.message as AuthValidationKey]),
        ),
      );
      return;
    }
    setFieldErrors({});

    setPending(true);
    const { error } = await signIn.email(parsed.data);
    if (error) {
      const code = authErrorCode(error.code);
      setFormError(code ? t(`errors.${code}`) : tErrors("UNKNOWN"));
      setPending(false);
      return;
    }
    await redirectAfterAuth();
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
            {t(`validation.${fieldErrors.email}`)}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">{t("password")}</Label>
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
