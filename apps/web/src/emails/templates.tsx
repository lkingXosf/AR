import type { Locale } from "@/i18n/config";

import { EmailButton, EmailLayout, EmailText, EmailTitle, EMAIL_COLORS } from "./email-layout";

/** Textes déjà traduits, fournis par render.ts (les gabarits ne connaissent pas next-intl). */
type Common = { locale: Locale; footer: string; ignore: string; buttonFallback: string };

export function InvitationEmail({
  common,
  preview,
  title,
  body,
  button,
  expires,
  acceptUrl,
}: {
  common: Common;
  preview: string;
  title: string;
  body: string;
  button: string;
  expires: string;
  acceptUrl: string;
}) {
  return (
    <EmailLayout locale={common.locale} preview={preview} footer={common.footer}>
      <EmailTitle>{title}</EmailTitle>
      <EmailText>{body}</EmailText>
      <EmailButton href={acceptUrl} label={button} fallbackLabel={common.buttonFallback} />
      <EmailText muted>
        {expires} {common.ignore}
      </EmailText>
    </EmailLayout>
  );
}

export function WelcomeEmail({
  common,
  preview,
  title,
  body,
  steps,
  button,
  help,
  dashboardUrl,
}: {
  common: Common;
  preview: string;
  title: string;
  body: string;
  steps: string[];
  button: string;
  help: string;
  dashboardUrl: string;
}) {
  return (
    <EmailLayout locale={common.locale} preview={preview} footer={common.footer}>
      <EmailTitle>{title}</EmailTitle>
      <EmailText>{body}</EmailText>
      {steps.map((step, index) => (
        <EmailText key={step}>
          <span style={{ color: EMAIL_COLORS.primary, fontWeight: 700 }}>{index + 1}.</span> {step}
        </EmailText>
      ))}
      <EmailButton href={dashboardUrl} label={button} fallbackLabel={common.buttonFallback} />
      <EmailText muted>{help}</EmailText>
    </EmailLayout>
  );
}
