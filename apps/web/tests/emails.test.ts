/** Rendu des e-mails : langue, direction, sujet, lien d'action et texte brut. */
import { describe, expect, it } from "vitest";

import { renderInvitationEmail, renderWelcomeEmail } from "@/emails/render";

describe("renderInvitationEmail", () => {
  it("traduit le sujet et le rôle, et contient le lien d'acceptation", async () => {
    const email = await renderInvitationEmail({
      locale: "fr",
      inviterName: "Salma",
      organizationName: "Dar Atlas",
      role: "manager",
      acceptUrl: "https://armenu.example/fr/invite/abc",
    });
    expect(email.subject).toBe("Salma vous invite à rejoindre Dar Atlas sur AR Menu");
    expect(email.html).toContain('lang="fr"');
    expect(email.html).toContain("gérant");
    expect(email.html).toContain("https://armenu.example/fr/invite/abc");
    expect(email.text).toContain("Accepter l'invitation");
  });

  it("passe en RTL pour l'arabe", async () => {
    const email = await renderInvitationEmail({
      locale: "ar",
      inviterName: "سلمى",
      organizationName: "دار أطلس",
      role: "staff",
      acceptUrl: "https://armenu.example/ar/invite/abc",
    });
    expect(email.html).toContain('dir="rtl"');
    expect(email.subject).toContain("دار أطلس");
  });
});

describe("renderWelcomeEmail", () => {
  it("liste les trois étapes", async () => {
    const email = await renderWelcomeEmail({
      locale: "en",
      name: "Sam",
      dashboardUrl: "https://armenu.example/en/app/sam",
    });
    expect(email.subject).toBe("Welcome to AR Menu, Sam!");
    expect(email.text).toMatch(/Import your menu[\s\S]*Add your dishes in 3D[\s\S]*QR codes/);
  });
});
