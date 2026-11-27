import { render, toPlainText } from "@react-email/render";
import { createTranslator } from "next-intl";

import type { OrgRole } from "@/lib/auth/permissions";
import type { Locale } from "@/i18n/config";

import { InvitationEmail, WelcomeEmail } from "./templates";

/**
 * Rendu des e-mails transactionnels (React Email), dans la langue du destinataire.
 * Renvoie sujet + HTML + texte brut ; l'ENVOI (Resend) est côté plateforme (src/lib/email).
 *
 *   const email = await renderInvitationEmail({ locale: "ar", ... });
 *   await sendEmail({ to, ...email });
 */
export type RenderedEmail = { subject: string; html: string; text: string };

async function translator(locale: Locale) {
  const messages = (await import(`../messages/${locale}.json`)).default;
  return createTranslator({ locale, messages, namespace: "emails" });
}

async function finish(subject: string, element: React.ReactElement): Promise<RenderedEmail> {
  const html = await render(element);
  return { subject, html, text: toPlainText(html) };
}

export async function renderInvitationEmail(input: {
  locale: Locale;
  inviterName: string;
  organizationName: string;
  role: OrgRole;
  acceptUrl: string;
}): Promise<RenderedEmail> {
  const t = await translator(input.locale);
  const values = {
    inviter: input.inviterName,
    organization: input.organizationName,
    role: t(`invitation.roles.${input.role}`),
  };
  return finish(
    t("invitation.subject", values),
    <InvitationEmail
      common={{
        locale: input.locale,
        footer: t("footer"),
        ignore: t("ignore"),
        buttonFallback: t("buttonFallback"),
      }}
      preview={t("invitation.preview", values)}
      title={t("invitation.title", values)}
      body={t("invitation.body", values)}
      button={t("invitation.button")}
      expires={t("invitation.expires")}
      acceptUrl={input.acceptUrl}
    />,
  );
}

export async function renderWelcomeEmail(input: {
  locale: Locale;
  name: string;
  dashboardUrl: string;
}): Promise<RenderedEmail> {
  const t = await translator(input.locale);
  return finish(
    t("welcome.subject", { name: input.name }),
    <WelcomeEmail
      common={{
        locale: input.locale,
        footer: t("footer"),
        ignore: t("ignore"),
        buttonFallback: t("buttonFallback"),
      }}
      preview={t("welcome.preview")}
      title={t("welcome.title", { name: input.name })}
      body={t("welcome.body")}
      steps={t("welcome.steps").split("|")}
      button={t("welcome.button")}
      help={t("welcome.help")}
      dashboardUrl={input.dashboardUrl}
    />,
  );
}
