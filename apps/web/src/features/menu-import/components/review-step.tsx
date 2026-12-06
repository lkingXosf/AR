"use client";

import { AlertTriangleIcon, ExternalLinkIcon, Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { localeDirection } from "@/i18n/config";
import { parsePrice, priceToInput } from "@/lib/money";
import { cn } from "@/lib/utils/cn";

import { doubtfulFields } from "../rules";
import type { ExtractedMenu, MenuImportJob } from "../types";

type ReviewDish = {
  key: string;
  include: boolean;
  name: string;
  description: string;
  price: string;
  page: number;
  /** Champs signalés par l'IA ; un champ modifié par l'utilisateur n'est plus signalé. */
  doubtful: Set<"name" | "description" | "price">;
};
type ReviewCategory = { key: string; name: string; dishes: ReviewDish[] };

function toReview(menu: ExtractedMenu): ReviewCategory[] {
  return menu.categories.map((category, categoryIndex) => ({
    key: `c${categoryIndex}`,
    name: category.name,
    dishes: category.dishes.map((dish, dishIndex) => ({
      key: `c${categoryIndex}d${dishIndex}`,
      include: true,
      name: dish.name,
      description: dish.description,
      price: dish.price === null ? "" : priceToInput(dish.price),
      page: dish.page,
      doubtful: new Set(doubtfulFields(dish.confidence, dish.price)),
    })),
  }));
}

/**
 * Étape 3 : vérification. Document d'origine à côté du formulaire ; les champs incertains
 * sont signalés ; cliquer sur un plat affiche la page où il a été lu.
 */
export function ReviewStep({
  job,
  currency,
  onConfirm,
  onCancel,
  target,
}: {
  job: MenuImportJob;
  currency: string;
  /** Choix du menu de destination (import réel) ; absent en démo. */
  target?: {
    menus: { id: string; name: string }[];
    menuId: string | null;
    onChange: (menuId: string | null) => void;
  };
  onConfirm: (menu: ExtractedMenu) => Promise<void>;
  onCancel: () => void;
}) {
  const t = useTranslations("menuImport");
  const language = job.result!.language;
  const [categories, setCategories] = useState(() => toReview(job.result!));
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState(false);

  const included = categories.flatMap((category) => category.dishes.filter((dish) => dish.include));
  const doubtfulCount = included.reduce(
    (sum, dish) =>
      sum +
      dish.doubtful.size +
      (parsePrice(dish.price) === null && !dish.doubtful.has("price") ? 1 : 0),
    0,
  );
  const usedCategories = categories.filter((category) =>
    category.dishes.some((dish) => dish.include),
  );
  // Un plat importé doit avoir un prix (colonne obligatoire en base).
  const missingPrices = included.filter((dish) => parsePrice(dish.price) === null).length;

  function updateDish(key: string, patch: Partial<Omit<ReviewDish, "doubtful">>) {
    setCategories((current) =>
      current.map((category) => ({
        ...category,
        dishes: category.dishes.map((dish) => {
          if (dish.key !== key) return dish;
          const doubtful = new Set(dish.doubtful);
          for (const field of ["name", "description", "price"] as const) {
            if (field in patch) doubtful.delete(field);
          }
          return { ...dish, ...patch, doubtful };
        }),
      })),
    );
  }

  async function confirm() {
    setPending(true);
    await onConfirm({
      ...job.result!,
      categories: usedCategories.map((category) => ({
        name: category.name,
        dishes: category.dishes
          .filter((dish) => dish.include)
          .map((dish) => ({
            name: dish.name.trim(),
            description: dish.description.trim(),
            price: parsePrice(dish.price),
            page: dish.page,
            confidence: { name: 1, description: 1, price: 1 },
          })),
      })),
    });
    setPending(false);
  }

  const fieldClass = (doubtful: boolean) =>
    cn(doubtful && "border-amber-500 bg-amber-500/5 focus-visible:ring-amber-500/30");

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">{t("reviewHint")}</p>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card className="h-fit rounded-2xl xl:sticky xl:top-20">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>{t("original")}</CardTitle>
            {job.pages.length > 1 && (
              <div className="flex gap-1">
                {job.pages.map((_, index) => (
                  <Button
                    key={index}
                    size="xs"
                    variant={page === index + 1 ? "default" : "outline"}
                    onClick={() => setPage(index + 1)}
                  >
                    {index + 1}
                  </Button>
                ))}
              </div>
            )}
          </CardHeader>
          <CardContent>
            <OriginalViewer job={job} page={page} />
          </CardContent>
        </Card>

        <div className="space-y-6">
          {categories.map((category) => (
            <section key={category.key} className="space-y-3">
              <Input
                aria-label={t("categoryName")}
                lang={language}
                dir={localeDirection(language)}
                value={category.name}
                onChange={(event) =>
                  setCategories((current) =>
                    current.map((item) =>
                      item.key === category.key ? { ...item, name: event.target.value } : item,
                    ),
                  )
                }
                className="font-display text-lg font-semibold"
              />
              <ul className="space-y-3">
                {category.dishes.map((dish) => (
                  <li
                    key={dish.key}
                    onFocus={() => setPage(dish.page)}
                    onClick={() => setPage(dish.page)}
                    className={cn(
                      "space-y-3 rounded-2xl border bg-card p-4",
                      !dish.include && "opacity-50",
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={dish.include}
                          onCheckedChange={(value) =>
                            updateDish(dish.key, { include: value === true })
                          }
                        />
                        {t("include")}
                      </label>
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        {dish.doubtful.size > 0 && (
                          <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-400">
                            <AlertTriangleIcon className="size-3" />
                            {t("doubtful")}
                          </span>
                        )}
                        {t("page", { number: dish.page })}
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
                      <Input
                        aria-label={t("dishName")}
                        lang={language}
                        dir={localeDirection(language)}
                        value={dish.name}
                        onChange={(event) => updateDish(dish.key, { name: event.target.value })}
                        className={fieldClass(dish.doubtful.has("name"))}
                      />
                      <Input
                        aria-label={t("price", { currency })}
                        inputMode="decimal"
                        dir="ltr"
                        placeholder={t("priceMissing")}
                        value={dish.price}
                        onChange={(event) => updateDish(dish.key, { price: event.target.value })}
                        className={fieldClass(
                          dish.doubtful.has("price") || parsePrice(dish.price) === null,
                        )}
                      />
                    </div>
                    <Textarea
                      aria-label={t("dishDescription")}
                      lang={language}
                      dir={localeDirection(language)}
                      rows={2}
                      value={dish.description}
                      onChange={(event) =>
                        updateDish(dish.key, { description: event.target.value })
                      }
                      className={fieldClass(dish.doubtful.has("description"))}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t bg-background/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="text-sm">
          <p className="font-medium">
            {t("summary", { dishes: included.length, categories: usedCategories.length })}
          </p>
          <p
            className={cn(
              doubtfulCount > 0 ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground",
            )}
          >
            {t("doubtfulCount", { count: doubtfulCount })}
          </p>
          {missingPrices > 0 && (
            <p className="text-destructive">{t("pricesRequired", { count: missingPrices })}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {target && (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">{t("targetMenu")}</span>
              <select
                value={target.menuId ?? ""}
                onChange={(event) => target.onChange(event.target.value || null)}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              >
                {target.menus.map((menu) => (
                  <option key={menu.id} value={menu.id}>
                    {menu.name}
                  </option>
                ))}
                <option value="">{t("newMenu")}</option>
              </select>
            </label>
          )}
          <Button variant="ghost" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button
            onClick={confirm}
            disabled={pending || included.length === 0 || missingPrices > 0}
            title={missingPrices > 0 ? t("pricesRequired", { count: missingPrices }) : undefined}
          >
            {pending && <Loader2Icon className="animate-spin" />}
            {t("confirm")}
          </Button>
        </div>
      </div>
    </div>
  );
}

function OriginalViewer({ job, page }: { job: MenuImportJob; page: number }) {
  const t = useTranslations("menuImport");
  const current = job.pages[Math.min(page, job.pages.length) - 1];

  if (job.source === "url" && job.sourceUrl) {
    return (
      <Button variant="outline" asChild className="w-full">
        <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer">
          <ExternalLinkIcon />
          {t("openOriginal")}
        </a>
      </Button>
    );
  }
  if (!current) return null;
  if (current.kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- fichier local de l'utilisateur
      <img
        src={current.url}
        alt={t("page", { number: page })}
        className="w-full rounded-lg border"
      />
    );
  }
  if (current.kind === "pdf") {
    return (
      <object
        data={current.url}
        type="application/pdf"
        className="h-[70dvh] w-full rounded-lg border"
      >
        <a href={current.url} target="_blank" rel="noopener noreferrer">
          {t("openOriginal")}
        </a>
      </object>
    );
  }
  return (
    <p className="truncate text-sm text-muted-foreground" dir="ltr">
      {current.name}
    </p>
  );
}
