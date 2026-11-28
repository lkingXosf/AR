"use client";

import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";

import { acceptInvitation, rejectInvitation } from "../actions";

/**
 * Accepter / refuser une invitation (/[locale]/invitation/[invitationId]).
 * Conditions côté serveur : connecté avec l'adresse invitée, adresse vérifiée.
 */
export function InvitationActions({ invitationId }: { invitationId: string }) {
  const t = useTranslations("invitation");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [pending, setPending] = useState<"accept" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejected, setRejected] = useState(false);

  function message(code: string) {
    switch (code) {
      case "INVITATION_INVALID":
      case "NOT_RECIPIENT":
      case "EMAIL_NOT_VERIFIED":
        return t(`errors.${code}`);
      case "RATE_LIMITED":
        return tErrors("RATE_LIMITED");
      default:
        return tErrors("UNKNOWN");
    }
  }

  async function accept() {
    setPending("accept");
    setError(null);
    const result = await acceptInvitation({ invitationId });
    setPending(null);
    if (!result.ok) return setError(message(result.error));
    router.replace(`/app/${result.data.organizationSlug}`);
    router.refresh();
  }

  async function reject() {
    setPending("reject");
    setError(null);
    const result = await rejectInvitation({ invitationId });
    setPending(null);
    if (!result.ok) return setError(message(result.error));
    setRejected(true);
  }

  if (rejected) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">{t("rejected")}</p>
        <Button variant="outline" asChild>
          <Link href="/">{t("backHome")}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={accept} disabled={pending !== null}>
          {pending === "accept" && <Loader2Icon className="animate-spin" />}
          {t("accept")}
        </Button>
        <Button variant="ghost" onClick={reject} disabled={pending !== null}>
          {pending === "reject" && <Loader2Icon className="animate-spin" />}
          {t("reject")}
        </Button>
      </div>
    </div>
  );
}
