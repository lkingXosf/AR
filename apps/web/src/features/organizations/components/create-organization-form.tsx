"use client";

import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";

import { createOrganizationSchema, ORGANIZATION_SLUG_PATTERN, slugify } from "../schemas";

const SLUG_TAKEN_CODES = new Set([
  "ORGANIZATION_SLUG_ALREADY_TAKEN",
  "ORGANIZATION_ALREADY_EXISTS",
]);

/**
 * Création de la première organisation (onboarding). Le créateur en devient owner
 * (creatorRole du plugin organization, voir src/lib/auth/server.ts).
 */
export function CreateOrganizationForm({ appHost }: { appHost: string }) {
  const t = useTranslations("onboarding");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slugInvalid = slug.length > 0 && !ORGANIZATION_SLUG_PATTERN.test(slug);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = createOrganizationSchema.safeParse({ name, slug });
    if (!parsed.success) {
      setError(t("slugInvalid"));
      return;
    }

    setPending(true);
    const { error: apiError } = await authClient.organization.create(parsed.data);
    if (apiError) {
      setError(SLUG_TAKEN_CODES.has(apiError.code ?? "") ? t("slugTaken") : tErrors("UNKNOWN"));
      setPending(false);
      return;
    }
    router.replace(`/app/${parsed.data.slug}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="org-name">{t("name")}</Label>
        <Input
          id="org-name"
          value={name}
          placeholder={t("namePlaceholder")}
          autoComplete="organization"
          required
          onChange={(event) => {
            setName(event.target.value);
            if (!slugEdited) setSlug(slugify(event.target.value));
          }}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="org-slug">{t("slug")}</Label>
        <div
          dir="ltr"
          className="flex items-center rounded-md border border-input bg-transparent shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50"
        >
          <span className="ps-3 text-sm whitespace-nowrap text-muted-foreground">
            {appHost}/app/
          </span>
          <input
            id="org-slug"
            value={slug}
            required
            aria-invalid={slugInvalid}
            className="h-9 min-w-0 flex-1 bg-transparent pe-3 text-sm outline-none"
            onChange={(event) => {
              setSlugEdited(true);
              setSlug(event.target.value.toLowerCase());
            }}
          />
        </div>
        <p className={slugInvalid ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {slugInvalid ? t("slugInvalid") : t("slugHint")}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={pending || slugInvalid}>
        {pending && <Loader2Icon className="animate-spin" />}
        {t("submit")}
      </Button>
    </form>
  );
}
