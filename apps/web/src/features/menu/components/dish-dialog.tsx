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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { localeNames, type Locale } from "@/i18n/config";
import { requireLocale } from "@/lib/localized-text";
import { parsePrice, priceToInput } from "@/lib/money";
import { cn } from "@/lib/utils/cn";

import { DISH_TAGS, type DishTag, type EditorDish } from "../editor-types";

import { LocalizedFields, type LocalizedValues } from "./localized-fields";
import { PhotoField } from "./photo-field";

export type DishFormValues = LocalizedValues & {
  price: number;
  tags: DishTag[];
  isAvailable: boolean;
  photo: { key: string | null; url: string | null };
};

type DishDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dish?: EditorDish;
  locales: Locale[];
  defaultLocale: Locale;
  currency: string;
  /** Afficher le choix des étiquettes (pas encore stockées en base hors démo). */
  showTags: boolean;
  onSubmit: (values: DishFormValues) => Promise<boolean>;
  onUploadPhoto: (file: File) => Promise<{ key: string; url: string } | string>;
};

export function DishDialog(props: DishDialogProps) {
  const t = useTranslations("menuEditor");
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{props.dish ? t("editDish") : t("addDish")}</DialogTitle>
        </DialogHeader>
        <DishForm key={`${props.open}-${props.dish?.id ?? "new"}`} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function DishForm({
  dish,
  locales,
  defaultLocale,
  currency,
  showTags,
  onSubmit,
  onUploadPhoto,
  onOpenChange,
}: DishDialogProps) {
  const t = useTranslations("menuEditor");
  const tCommon = useTranslations("common");
  const tTags = useTranslations("dishTags");

  const [values, setValues] = useState<Omit<DishFormValues, "price">>({
    name: dish?.name ?? {},
    description: dish?.description ?? {},
    tags: dish?.tags ?? [],
    isAvailable: dish?.isAvailable ?? true,
    photo: { key: null, url: dish?.photoUrl ?? null },
  });
  const [priceInput, setPriceInput] = useState(dish ? priceToInput(dish.price) : "");
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({});
  const [pending, setPending] = useState(false);

  function toggleTag(tag: DishTag) {
    setValues((current) => ({
      ...current,
      tags: current.tags.includes(tag)
        ? current.tags.filter((item) => item !== tag)
        : [...current.tags, tag],
    }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const price = parsePrice(priceInput);
    const nextErrors = {
      name: requireLocale(values.name, defaultLocale)
        ? undefined
        : t("requiredInDefault", { language: localeNames[defaultLocale] }),
      price: price === null ? t("priceInvalid") : undefined,
    };
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.price || price === null) return;

    setPending(true);
    const ok = await onSubmit({ ...values, price });
    setPending(false);
    if (ok) onOpenChange(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <LocalizedFields
        locales={locales}
        defaultLocale={defaultLocale}
        value={values}
        onChange={(localized) => setValues({ ...values, ...localized })}
        nameLabel={t("dishName")}
        descriptionLabel={t("dishDescription")}
        error={errors.name}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="dish-price">{t("price", { currency })}</Label>
          <Input
            id="dish-price"
            inputMode="decimal"
            dir="ltr"
            placeholder="0.00"
            value={priceInput}
            onChange={(event) => setPriceInput(event.target.value)}
            aria-invalid={!!errors.price}
          />
          {errors.price && <p className="text-sm text-destructive">{errors.price}</p>}
        </div>
        <div className="flex items-center justify-between self-end rounded-lg border p-3">
          <Label htmlFor="dish-available">{t("available")}</Label>
          <Switch
            id="dish-available"
            checked={values.isAvailable}
            onCheckedChange={(isAvailable) => setValues({ ...values, isAvailable })}
          />
        </div>
      </div>

      {showTags && (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">{t("tags")}</legend>
          <div className="flex flex-wrap gap-2">
            {DISH_TAGS.map((tag) => {
              const active = values.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleTag(tag)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:border-primary/50",
                  )}
                >
                  {tTags(tag)}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="space-y-2">
        <Label>{t("photo")}</Label>
        <PhotoField
          url={values.photo.url}
          onRemove={() => setValues({ ...values, photo: { key: null, url: null } })}
          onUpload={async (file) => {
            const result = await onUploadPhoto(file);
            if (typeof result === "string") return result;
            setValues((current) => ({ ...current, photo: result }));
            return null;
          }}
        />
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
          {tCommon("cancel")}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" />}
          {tCommon("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
