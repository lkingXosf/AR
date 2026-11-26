"use client";

import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { localeDirection, localeNames, type Locale } from "@/i18n/config";
import type { LocalizedText } from "@/lib/localized-text";
import { cn } from "@/lib/utils/cn";

export type LocalizedValues = { name: LocalizedText; description: LocalizedText };

/**
 * Nom + description dans chaque langue activée du restaurant, un onglet par langue.
 * Chaque champ prend la direction de SA langue (l'arabe s'écrit en RTL même si
 * l'interface est en français). Un point signale une traduction manquante.
 */
export function LocalizedFields({
  locales,
  defaultLocale,
  value,
  onChange,
  nameLabel,
  descriptionLabel,
  error,
}: {
  locales: Locale[];
  defaultLocale: Locale;
  value: LocalizedValues;
  onChange: (value: LocalizedValues) => void;
  nameLabel: string;
  descriptionLabel: string;
  error?: string | null;
}) {
  const t = useTranslations("menuEditor");

  const set = (field: keyof LocalizedValues, locale: Locale, text: string) =>
    onChange({ ...value, [field]: { ...value[field], [locale]: text } });

  return (
    <Tabs defaultValue={defaultLocale} className="gap-3">
      <TabsList className="w-full">
        {locales.map((locale) => {
          const missing = !value.name[locale]?.trim();
          return (
            <TabsTrigger key={locale} value={locale} lang={locale} className="gap-1.5">
              {localeNames[locale]}
              {missing && (
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    locale === defaultLocale ? "bg-destructive" : "bg-amber-500",
                  )}
                />
              )}
            </TabsTrigger>
          );
        })}
      </TabsList>

      {locales.map((locale) => (
        <TabsContent key={locale} value={locale} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor={`name-${locale}`}>
              {nameLabel}
              {locale === defaultLocale && (
                <span className="font-normal text-muted-foreground">({t("defaultLanguage")})</span>
              )}
            </Label>
            <Input
              id={`name-${locale}`}
              lang={locale}
              dir={localeDirection(locale)}
              value={value.name[locale] ?? ""}
              onChange={(event) => set("name", locale, event.target.value)}
              aria-invalid={locale === defaultLocale && !!error}
            />
            {locale === defaultLocale && error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor={`description-${locale}`}>{descriptionLabel}</Label>
            <Textarea
              id={`description-${locale}`}
              lang={locale}
              dir={localeDirection(locale)}
              rows={3}
              value={value.description[locale] ?? ""}
              onChange={(event) => set("description", locale, event.target.value)}
            />
          </div>
        </TabsContent>
      ))}
    </Tabs>
  );
}
