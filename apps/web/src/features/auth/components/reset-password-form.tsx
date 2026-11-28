"use client";

import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Link, useRouter } from "@/i18n/navigation";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/constants";

import { resetPassword } from "../actions";
import { resetPasswordSchema } from "../schemas";

import { PasswordInput } from "./password-input";

/** Nouveau mot de passe depuis le lien reçu par e-mail (?token=..., valable 1 h). */
export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tokenInvalid, setTokenInvalid] = useState(false);

  if (!token) {
    return (
      <div className="space-y-4 text-sm">
        <p className="text-destructive">{t("errors.INVALID_TOKEN")}</p>
        <Link href="/forgot-password" className="font-medium text-primary hover:underline">
          {t("requestNewLink")}
        </Link>
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsed = resetPasswordSchema.safeParse({
      token,
      newPassword: new FormData(event.currentTarget).get("newPassword"),
    });
    if (!parsed.success)
      return setError(t("validation.passwordTooShort", { min: PASSWORD_MIN_LENGTH }));

    setPending(true);
    const result = await resetPassword(parsed.data);
    setPending(false);
    if (!result.ok) {
      setTokenInvalid(result.error === "INVALID_TOKEN");
      return setError(
        result.error === "INVALID_TOKEN" ? t("errors.INVALID_TOKEN") : tErrors("UNKNOWN"),
      );
    }
    toast.success(t("passwordChanged"));
    router.replace("/login");
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="newPassword">{t("newPassword")}</Label>
        <PasswordInput id="newPassword" name="newPassword" autoComplete="new-password" />
        <p className="text-sm text-muted-foreground">
          {t("passwordHint", { min: PASSWORD_MIN_LENGTH })}
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}{" "}
          {tokenInvalid && (
            <Link href="/forgot-password" className="font-medium underline">
              {t("requestNewLink")}
            </Link>
          )}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader2Icon className="animate-spin" />}
        {t("savePassword")}
      </Button>
    </form>
  );
}
