import {
  Body,
  Button,
  Container,
  Head,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { ReactNode } from "react";

import { localeDirection, type Locale } from "@/i18n/config";

/**
 * Gabarit commun des e-mails : couleurs en hexadécimal et polices système (les clients
 * mail ne gèrent ni OKLCH ni les polices web de l'app), largeur 560px, RTL pour l'arabe.
 */
export const EMAIL_COLORS = {
  primary: "#c15627",
  text: "#2a201b",
  muted: "#78716c",
  border: "#ece6df",
  background: "#faf7f3",
} as const;

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Tahoma, 'Noto Sans Arabic', Arial, sans-serif";

export function EmailLayout({
  locale,
  preview,
  footer,
  children,
}: {
  locale: Locale;
  preview: string;
  footer: string;
  children: ReactNode;
}) {
  const dir = localeDirection(locale);
  return (
    <Html lang={locale} dir={dir}>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: EMAIL_COLORS.background, fontFamily: FONT_STACK, margin: 0 }}>
        <Container style={{ maxWidth: 560, margin: "0 auto", padding: "32px 16px" }}>
          <Section
            style={{
              backgroundColor: EMAIL_COLORS.primary,
              borderRadius: "16px 16px 0 0",
              padding: "20px 32px",
            }}
          >
            <Text style={{ color: "#ffffff", fontSize: 20, fontWeight: 700, margin: 0 }}>
              AR Menu
            </Text>
          </Section>
          <Section
            style={{
              backgroundColor: "#ffffff",
              border: `1px solid ${EMAIL_COLORS.border}`,
              borderTop: "none",
              borderRadius: "0 0 16px 16px",
              padding: "32px",
              textAlign: dir === "rtl" ? "right" : "left",
            }}
          >
            {children}
          </Section>
          <Text
            style={{ color: EMAIL_COLORS.muted, fontSize: 12, textAlign: "center", marginTop: 24 }}
          >
            {footer}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export function EmailTitle({ children }: { children: ReactNode }) {
  return (
    <Text
      style={{
        color: EMAIL_COLORS.text,
        fontSize: 24,
        fontWeight: 700,
        lineHeight: "32px",
        margin: "0 0 16px",
      }}
    >
      {children}
    </Text>
  );
}

export function EmailText({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return (
    <Text
      style={{
        color: muted ? EMAIL_COLORS.muted : EMAIL_COLORS.text,
        fontSize: muted ? 13 : 16,
        lineHeight: muted ? "20px" : "26px",
        margin: "0 0 16px",
      }}
    >
      {children}
    </Text>
  );
}

/** Bouton d'action + lien texte de secours (certains clients mail bloquent les boutons). */
export function EmailButton({
  href,
  label,
  fallbackLabel,
}: {
  href: string;
  label: string;
  fallbackLabel: string;
}) {
  return (
    <>
      <Section style={{ margin: "24px 0" }}>
        <Button
          href={href}
          style={{
            backgroundColor: EMAIL_COLORS.primary,
            borderRadius: 10,
            color: "#ffffff",
            fontSize: 16,
            fontWeight: 600,
            padding: "12px 24px",
          }}
        >
          {label}
        </Button>
      </Section>
      <Hr style={{ borderColor: EMAIL_COLORS.border, margin: "24px 0" }} />
      <Text style={{ color: EMAIL_COLORS.muted, fontSize: 12, margin: 0 }}>
        {fallbackLabel}{" "}
        <Link href={href} style={{ color: EMAIL_COLORS.primary, wordBreak: "break-all" }}>
          {href}
        </Link>
      </Text>
    </>
  );
}
