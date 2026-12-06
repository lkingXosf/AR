"use client";

import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { localeNames, type Locale } from "@/i18n/config";
import { requireLocale } from "@/lib/localized-text";

import type { EditorCategory } from "../editor-types";

import { LocalizedFields, type LocalizedValues } from "./localized-fields";

export type CategoryFormValues = LocalizedValues & { isVisible: boolean };

export function CategoryDialog({
  open,
  onOpenChange,
  category,
  locales,
  defaultLocale,
  showVisibility,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Catégorie à modifier ; absente = création. */
  category?: EditorCategory;
  locales: Locale[];
  defaultLocale: Locale;
  /** Afficher « Visible sur le menu » (pas encore stocké en base hors démo). */
  showVisibility: boolean;
  onSubmit: (values: CategoryFormValues) => Promise<boolean>;
}) {
  const t = useTranslations("menuEditor");
  const tCommon = useTranslations("common");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? t("editCategory") : t("addCategory")}</DialogTitle>
        </DialogHeader>
        {/* key : formulaire réinitialisé à chaque ouverture / changement de catégorie. */}
        <CategoryForm
          key={`${open}-${category?.id ?? "new"}`}
          category={category}
          locales={locales}
          defaultLocale={defaultLocale}
          showVisibility={showVisibility}
          onSubmit={onSubmit}
          onCancel={() => onOpenChange(false)}
          labels={{ save: tCommon("save"), cancel: tCommon("cancel") }}
        />
      </DialogContent>
    </Dialog>
  );
}

function CategoryForm({
  category,
  locales,
  defaultLocale,
  showVisibility,
  onSubmit,
  onCancel,
  labels,
}: {
  category?: EditorCategory;
  locales: Locale[];
  defaultLocale: Locale;
  showVisibility: boolean;
  onSubmit: (values: CategoryFormValues) => Promise<boolean>;
  onCancel: () => void;
  labels: { save: string; cancel: string };
}) {
  const t = useTranslations("menuEditor");
  const [values, setValues] = useState<CategoryFormValues>({
    name: category?.name ?? {},
    description: category?.description ?? {},
    isVisible: category?.isVisible ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!requireLocale(values.name, defaultLocale)) {
      setError(t("requiredInDefault", { language: localeNames[defaultLocale] }));
      return;
    }
    setPending(true);
    const ok = await onSubmit(values);
    setPending(false);
    if (ok) onCancel();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <LocalizedFields
        locales={locales}
        defaultLocale={defaultLocale}
        value={values}
        onChange={(localized) => setValues({ ...values, ...localized })}
        nameLabel={t("categoryName")}
        descriptionLabel={t("categoryDescription")}
        error={error}
      />
      {showVisibility && (
        <div className="flex items-center justify-between rounded-lg border p-3">
          <Label htmlFor="category-visible">{t("visible")}</Label>
          <Switch
            id="category-visible"
            checked={values.isVisible}
            onCheckedChange={(isVisible) => setValues({ ...values, isVisible })}
          />
        </div>
      )}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel}>
          {labels.cancel}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" />}
          {labels.save}
        </Button>
      </DialogFooter>
    </form>
  );
}
