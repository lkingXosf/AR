"use client";

import { Loader2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/constants";
import { slugify } from "@/lib/slug";

import { signUp } from "../actions";
import { signUpSchema } from "../schemas";

import {
  authErrorCode,
  fieldErrorKeys,
  type AuthField,
  type AuthValidationKey,
} from "./auth-error";
import { PasswordInput } from "./password-input";
import { useAfterAuthRedirect } from "./use-after-auth-redirect";

/**
 * Inscription : action signUp, qui crée le compte ET l'organisation (l'utilisateur en
 * devient owner), puis redirige vers son dashboard.
 */
export function SignUpForm({ appHost }: { appHost: string }) {
  const t = useTranslations("auth");
  const tErrors = useTranslations("errors");
  const locale = useLocale();
  const redirectAfterAuth = useAfterAuthRedirect();
  const [pending, setPending] = useState(false);
  const [organizationName, setOrganizationName] = useState("");
  const [organizationSlug, setOrganizationSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<AuthField, AuthValidationKey>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const data = new FormData(event.currentTarget);
    const parsed = signUpSchema.safeParse({
      name: data.get("name"),
      email: data.get("email"),
      password: data.get("password"),
      organizationName,
      organizationSlug,
      locale,
    });
    if (!parsed.success) {
      setFieldErrors(fieldErrorKeys(parsed.error.issues.map((issue) => issue.path[0]!)));
      return;
    }
    setFieldErrors({});

    setPending(true);
    const result = await signUp(parsed.data);
    if (!result.ok) {
      if (result.fieldErrors) setFieldErrors(fieldErrorKeys(Object.keys(result.fieldErrors)));
      const code = authErrorCode(result.error);
      setFormError(code ? t(`errors.${code}`) : tErrors("UNKNOWN"));
      setPending(false);
      return;
    }
    redirectAfterAuth(result.data.organizationSlug);
  }

  const errorText = (field: AuthField) =>
    fieldErrors[field] ? (
      <p id={`${field}-error`} className="text-sm text-destructive">
        {t(`validation.${fieldErrors[field]}`, { min: PASSWORD_MIN_LENGTH })}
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
            {t("passwordHint", { min: PASSWORD_MIN_LENGTH })}
          </p>
        )}
      </div>

      <Separator />

      <div className="space-y-2">
        <Label htmlFor="organizationName">{t("organizationName")}</Label>
        <Input
          id="organizationName"
          value={organizationName}
          autoComplete="organization"
          placeholder={t("organizationPlaceholder")}
          aria-invalid={!!fieldErrors.organizationName}
          onChange={(event) => {
            setOrganizationName(event.target.value);
            if (!slugEdited) setOrganizationSlug(slugify(event.target.value));
          }}
        />
        {errorText("organizationName")}
      </div>

      <div className="space-y-2">
        <Label htmlFor="organizationSlug">{t("organizationSlug")}</Label>
        <div
          dir="ltr"
          className="flex items-center rounded-md border border-input shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50"
        >
          <span className="ps-3 text-sm whitespace-nowrap text-muted-foreground">
            {appHost}/app/
          </span>
          <input
            id="organizationSlug"
            value={organizationSlug}
            aria-invalid={!!fieldErrors.organizationSlug}
            className="h-9 min-w-0 flex-1 bg-transparent pe-3 text-sm outline-none"
            onChange={(event) => {
              setSlugEdited(true);
              setOrganizationSlug(event.target.value.toLowerCase());
            }}
          />
        </div>
        {errorText("organizationSlug") ?? (
          <p className="text-sm text-muted-foreground">{t("slugHint")}</p>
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
