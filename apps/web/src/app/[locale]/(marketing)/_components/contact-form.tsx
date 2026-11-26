"use client";

import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { CONTACT_EMAIL } from "./contact-info";

/**
 * Formulaire de contact. En attendant une action serveur d'envoi d'e-mail (Resend,
 * côté plateforme), il ouvre la messagerie du visiteur avec le message pré-rempli.
 */
export function ContactForm() {
  const t = useTranslations("contact");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const subject = `[AR Menu] ${data.get("restaurant") || data.get("name")}`;
    const body = `${data.get("message")}\n\n— ${data.get("name")} <${data.get("email")}>`;
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    toast.success(t("sent"));
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="name">{t("name")}</Label>
        <Input id="name" name="name" autoComplete="name" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required dir="ltr" />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="restaurant">{t("restaurant")}</Label>
        <Input id="restaurant" name="restaurant" autoComplete="organization" />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="message">{t("message")}</Label>
        <Textarea id="message" name="message" rows={6} required />
      </div>
      <Button type="submit" size="lg" className="sm:col-span-2">
        {t("send")}
      </Button>
    </form>
  );
}
