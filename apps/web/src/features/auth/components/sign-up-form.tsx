"use client";

import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signUp } from "@/lib/auth/client";

import { signUpSchema, type AuthValidationKey } from "../schemas";

import { authErrorCode } from "./auth-error";
import { PasswordInput } from "./password-input";
import { useAfterAuthRedirect } from "./use-after-auth-redirect";

type FieldErrors = Partial<Record<"name" | "email" | "password", AuthValidationKey>>;

export function SignUpForm() {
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
    const parsed = signUpSchema.safeParse({
      name: data.get("name"),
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
    const { error } = await signUp.email(parsed.data);
    if (error) {
      const code = authErrorCode(error.code);
      setFormError(code ? t(`errors.${code}`) : tErrors("UNKNOWN"));
      setPending(false);
      return;
    }
    await redirectAfterAuth();
  }

  const errorText = (field: keyof FieldErrors) =>
    fieldErrors[field] ? (
      <p id={`${field}-error`} className="text-sm text-destructive">
        {t(`validation.${fieldErrors[field]}`)}
      </p>
    ) : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="name">{t("name")}</Label>
        <Input id="name" name="name" autoComplete="name" aria-invalid={!!fieldErrors.name} />
        {errorText("name")}
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          dir="ltr"
          aria-invalid={!!fieldErrors.email}
        />
        {errorText("email")}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">{t("password")}</Label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          aria-invalid={!!fieldErrors.password}
          aria-describedby="password-hint"
        />
        {errorText("password") ?? (
          <p id="password-hint" className="text-sm text-muted-foreground">
            {t("passwordHint")}
          </p>
        )}
      </div>

      {formError && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader2Icon className="animate-spin" />}
        {t("signupButton")}
      </Button>
      <p className="text-center text-xs text-muted-foreground">{t("terms")}</p>
    </form>
  );
}
