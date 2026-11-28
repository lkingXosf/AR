import { MailIcon } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/features/auth";
import { InvitationActions } from "@/features/organizations";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("invitation");
  return { title: t("metaTitle") };
}

/**
 * Lien d'invitation reçu par e-mail. Pour accepter, il faut être connecté avec l'adresse
 * invitée et l'avoir vérifiée (contrôlé côté serveur par acceptInvitation).
 */
export default async function InvitationPage({
  params,
}: PageProps<"/[locale]/invitation/[invitationId]">) {
  const t = await getTranslations("invitation");
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <MailIcon className="size-5" />
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>
      <Suspense fallback={<Skeleton className="h-24 rounded-xl" />}>
        <InvitationContent params={params} />
      </Suspense>
    </div>
  );
}

async function InvitationContent({
  params,
}: Pick<PageProps<"/[locale]/invitation/[invitationId]">, "params">) {
  const { locale, invitationId } = await params;
  const t = await getTranslations("invitation");
  const user = await getCurrentUser();
  const next = `/${locale}/invitation/${encodeURIComponent(invitationId)}`;

  if (!user) {
    return (
      <div className="space-y-4">
        <p className="text-sm">{t("signInFirst")}</p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href={{ pathname: "/login", query: { next } }}>{t("signIn")}</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={{ pathname: "/signup", query: { next } }}>{t("signUp")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {t("loggedInAs", { email: user.email })} {t("wrongAccount")}
      </p>
      {!user.emailVerified && (
        <p className="rounded-md bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          {t("verifyFirst")}
        </p>
      )}
      <InvitationActions invitationId={invitationId} />
    </div>
  );
}
