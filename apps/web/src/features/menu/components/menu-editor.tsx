"use client";

import {
  BoxIcon,
  EyeOffIcon,
  InfoIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  UtensilsIcon,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/layout/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DragHandle, SortableItem, SortableList } from "@/components/ui/sortable";
import { Switch } from "@/components/ui/switch";
import { localeNames, type Locale } from "@/i18n/config";
import { localize } from "@/lib/localized-text";
import { centsToAmount } from "@/lib/money";
import { cn } from "@/lib/utils/cn";

import type {
  EditorCategory as Category,
  EditorDish as Dish,
  EditorMenu,
  MenuActionResult,
  MenuApi,
} from "../editor-types";

import { CategoryDialog, type CategoryFormValues } from "./category-dialog";
import { ConfirmDelete } from "./confirm-delete";
import { DishDialog, type DishFormValues } from "./dish-dialog";
import { DishThumb } from "@/components/ui/dish-thumb";
import { createMockMenuApi } from "./mock-menu-api";
import { createServerMenuApi } from "./server-menu-api";

/** Source des données : démo (sans base) ou menu réel (server actions de la plateforme). */
export type MenuEditorSource = { kind: "demo" } | { kind: "live"; orgSlug: string; menuId: string };

type DishDialogState = { open: boolean; categoryId?: string; dish?: Dish };
type CategoryDialogState = { open: boolean; category?: Category };
type DeleteState = { kind: "category"; category: Category } | { kind: "dish"; dish: Dish } | null;

const byPosition = <T extends { position: number }>(items: T[]) =>
  [...items].sort((a, b) => a.position - b.position);

/**
 * Dashboard « Menu » : catégories et plats, formulaires multilingues, photos,
 * tri par glisser-déposer et bascule de disponibilité.
 * Mises à jour OPTIMISTES : l'écran change tout de suite, et revient en arrière avec un
 * message si l'action échoue.
 */
export function MenuEditor({
  initialMenu,
  source,
}: {
  initialMenu: EditorMenu;
  source: MenuEditorSource;
}) {
  const t = useTranslations("menuEditor");
  const tErrors = useTranslations("errors");
  const uiLocale = useLocale();
  const { restaurant } = initialMenu;

  const demo = source.kind === "demo";
  const orgSlug = source.kind === "live" ? source.orgSlug : null;
  const menuId = source.kind === "live" ? source.menuId : null;
  const api: MenuApi = useMemo(
    () =>
      orgSlug && menuId
        ? createServerMenuApi({ orgSlug, restaurantId: restaurant.id, menuId })
        : createMockMenuApi(),
    [orgSlug, menuId, restaurant.id],
  );

  const [categories, setCategories] = useState<Category[]>(() =>
    byPosition(initialMenu.categories).map((category) => ({
      ...category,
      dishes: byPosition(category.dishes),
    })),
  );
  const [categoryDialog, setCategoryDialog] = useState<CategoryDialogState>({ open: false });
  const [dishDialog, setDishDialog] = useState<DishDialogState>({ open: false });
  const [toDelete, setToDelete] = useState<DeleteState>(null);

  const text = (value: Category["name"]) => localize(value, uiLocale, restaurant.defaultLocale);

  function errorMessage(code: string) {
    return tErrors.has(code as "UNKNOWN") ? tErrors(code as "UNKNOWN") : tErrors("UNKNOWN");
  }

  /** Applique la modification tout de suite, puis l'annule si l'action échoue. */
  async function mutate<T>(
    update: (current: Category[]) => Category[],
    call: () => Promise<MenuActionResult<T>>,
    successMessage?: string,
  ): Promise<boolean> {
    const snapshot = categories;
    setCategories(update);
    const result = await call();
    if (!result.ok) {
      setCategories(snapshot);
      toast.error(errorMessage(result.error));
      return false;
    }
    if (successMessage) toast.success(successMessage);
    return true;
  }

  const mapCategory =
    (categoryId: string, fn: (category: Category) => Category) => (current: Category[]) =>
      current.map((category) => (category.id === categoryId ? fn(category) : category));

  const mapDish = (dishId: string, fn: (dish: Dish) => Dish) => (current: Category[]) =>
    current.map((category) => ({
      ...category,
      dishes: category.dishes.map((dish) => (dish.id === dishId ? fn(dish) : dish)),
    }));

  // --- Catégories -----------------------------------------------------------------------

  async function saveCategory(values: CategoryFormValues): Promise<boolean> {
    const editing = categoryDialog.category;
    if (editing) {
      return mutate(
        mapCategory(editing.id, (category) => ({ ...category, ...values })),
        () => api.updateCategory(editing.id, values),
        t("saved"),
      );
    }
    const result = await api.createCategory(values);
    if (!result.ok) {
      toast.error(errorMessage(result.error));
      return false;
    }
    setCategories((current) => [...current, { ...result.data, position: current.length }]);
    toast.success(t("saved"));
    return true;
  }

  function reorderCategories(ids: string[]) {
    void mutate(
      (current) =>
        ids.map((id, position) => ({
          ...current.find((category) => category.id === id)!,
          position,
        })),
      () => api.reorderCategories(ids),
    );
  }

  // --- Plats ----------------------------------------------------------------------------

  async function saveDish(values: DishFormValues): Promise<boolean> {
    const { photo, ...fields } = values;
    const editing = dishDialog.dish;
    if (editing) {
      return mutate(
        mapDish(editing.id, (dish) => ({ ...dish, ...fields, photoUrl: photo.url })),
        () =>
          api.updateDish(
            editing.id,
            fields,
            // Nouvelle photo envoyée, photo retirée, ou inchangée (undefined).
            photo.key !== null
              ? { key: photo.key }
              : photo.url === null && editing.photoUrl !== null
                ? { key: null }
                : undefined,
          ),
        t("saved"),
      );
    }
    const categoryId = dishDialog.categoryId!;
    const result = await api.createDish(categoryId, fields, { key: photo.key });
    if (!result.ok) {
      toast.error(errorMessage(result.error));
      return false;
    }
    setCategories(
      mapCategory(categoryId, (category) => ({
        ...category,
        dishes: [
          ...category.dishes,
          {
            ...result.data,
            photoUrl: result.data.photoUrl ?? photo.url,
            position: category.dishes.length,
          },
        ],
      })),
    );
    toast.success(t("saved"));
    return true;
  }

  function reorderDishes(categoryId: string, ids: string[]) {
    void mutate(
      mapCategory(categoryId, (category) => ({
        ...category,
        dishes: ids.map((id, position) => ({
          ...category.dishes.find((dish) => dish.id === id)!,
          position,
        })),
      })),
      () => api.reorderDishes(categoryId, ids),
    );
  }

  function setAvailability(dish: Dish, isAvailable: boolean) {
    void mutate(
      mapDish(dish.id, (current) => ({ ...current, isAvailable })),
      () => api.setDishAvailability(dish.id, isAvailable),
    );
  }

  async function uploadPhoto(file: File) {
    const result = await api.uploadDishPhoto(file);
    return result.ok ? result.data : errorMessage(result.error);
  }

  // --- Suppression ----------------------------------------------------------------------

  function confirmDelete() {
    if (!toDelete) return;
    if (toDelete.kind === "category") {
      const { id } = toDelete.category;
      void mutate(
        (current) => current.filter((category) => category.id !== id),
        () => api.deleteCategory(id),
        t("deleted"),
      );
    } else {
      const { id } = toDelete.dish;
      void mutate(
        (current) =>
          current.map((category) => ({
            ...category,
            dishes: category.dishes.filter((dish) => dish.id !== id),
          })),
        () => api.deleteDish(id),
        t("deleted"),
      );
    }
    setToDelete(null);
  }

  return (
    <div className="space-y-6">
      {demo && (
        <p className="flex items-start gap-2 rounded-lg border border-dashed bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          {t("demoNotice")}
        </p>
      )}

      <div className="flex justify-end">
        <Button onClick={() => setCategoryDialog({ open: true })}>
          <PlusIcon />
          {t("addCategory")}
        </Button>
      </div>

      {categories.length === 0 ? (
        <EmptyState
          icon={<UtensilsIcon />}
          title={t("emptyTitle")}
          body={t("emptyBody")}
          action={
            <Button onClick={() => setCategoryDialog({ open: true })}>
              <PlusIcon />
              {t("addCategory")}
            </Button>
          }
        />
      ) : (
        <SortableList ids={categories.map((category) => category.id)} onReorder={reorderCategories}>
          <div className="space-y-4">
            {categories.map((category) => (
              <SortableItem key={category.id} id={category.id}>
                {({ handleProps }) => (
                  <section className="rounded-2xl border bg-card shadow-xs">
                    <header className="flex items-center gap-2 border-b px-3 py-3 sm:px-4">
                      <DragHandle {...handleProps} label={t("dragHandle")} />
                      <div className="min-w-0 flex-1">
                        <h2 className="flex items-center gap-2 truncate font-display text-lg font-semibold">
                          {text(category.name)}
                          {!category.isVisible && (
                            <Badge variant="secondary" className="gap-1 font-sans">
                              <EyeOffIcon className="size-3" />
                              {t("hiddenBadge")}
                            </Badge>
                          )}
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          {t("dishCount", { count: category.dishes.length })}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDishDialog({ open: true, categoryId: category.id })}
                      >
                        <PlusIcon />
                        <span className="hidden sm:inline">{t("addDish")}</span>
                      </Button>
                      <RowMenu
                        label={t("actions")}
                        onEdit={() => setCategoryDialog({ open: true, category })}
                        onDelete={() => setToDelete({ kind: "category", category })}
                      />
                    </header>

                    {category.dishes.length === 0 ? (
                      <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                        {t("emptyCategory")}
                      </p>
                    ) : (
                      <SortableList
                        ids={category.dishes.map((dish) => dish.id)}
                        onReorder={(ids) => reorderDishes(category.id, ids)}
                      >
                        <ul className="divide-y">
                          {category.dishes.map((dish) => (
                            <SortableItem key={dish.id} id={dish.id} className="bg-card">
                              {({ handleProps: dishHandle }) => (
                                <DishRow
                                  dish={dish}
                                  name={text(dish.name)}
                                  currency={restaurant.currency}
                                  enabledLocales={restaurant.enabledLocales}
                                  handleProps={dishHandle}
                                  onToggle={(available) => setAvailability(dish, available)}
                                  onEdit={() =>
                                    setDishDialog({ open: true, categoryId: category.id, dish })
                                  }
                                  onDelete={() => setToDelete({ kind: "dish", dish })}
                                />
                              )}
                            </SortableItem>
                          ))}
                        </ul>
                      </SortableList>
                    )}
                  </section>
                )}
              </SortableItem>
            ))}
          </div>
        </SortableList>
      )}

      <CategoryDialog
        open={categoryDialog.open}
        onOpenChange={(open) => setCategoryDialog((state) => ({ ...state, open }))}
        category={categoryDialog.category}
        locales={restaurant.enabledLocales}
        defaultLocale={restaurant.defaultLocale}
        showVisibility={api.capabilities.categoryVisibility}
        onSubmit={saveCategory}
      />
      <DishDialog
        open={dishDialog.open}
        onOpenChange={(open) => setDishDialog((state) => ({ ...state, open }))}
        dish={dishDialog.dish}
        locales={restaurant.enabledLocales}
        defaultLocale={restaurant.defaultLocale}
        currency={restaurant.currency}
        showTags={api.capabilities.tags}
        onSubmit={saveDish}
        onUploadPhoto={uploadPhoto}
      />
      <ConfirmDelete
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={
          toDelete?.kind === "category"
            ? t("deleteCategoryTitle", { name: text(toDelete.category.name) })
            : toDelete
              ? t("deleteDishTitle", { name: text(toDelete.dish.name) })
              : ""
        }
        body={
          toDelete?.kind === "category"
            ? t("deleteCategoryBody", { count: toDelete.category.dishes.length })
            : t("deleteDishBody")
        }
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function DishRow({
  dish,
  name,
  currency,
  enabledLocales,
  handleProps,
  onToggle,
  onEdit,
  onDelete,
}: {
  dish: Dish;
  name: string;
  currency: string;
  enabledLocales: Locale[];
  handleProps: React.ComponentProps<"button">;
  onToggle: (available: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("menuEditor");
  const format = useFormatter();
  const missing = enabledLocales.filter((locale) => !dish.name[locale]?.trim());

  return (
    <li className="flex items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4">
      <DragHandle {...handleProps} label={t("dragHandle")} />
      <DishThumb
        name={name}
        photoUrl={dish.photoUrl}
        className={cn("size-12", !dish.isAvailable && "opacity-50 grayscale")}
      />
      <button
        type="button"
        onClick={onEdit}
        className="min-w-0 flex-1 rounded-md text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <p
          className={cn(
            "flex items-center gap-2 truncate font-medium",
            !dish.isAvailable && "text-muted-foreground line-through",
          )}
        >
          {name}
          {dish.model && (
            <Badge variant="outline" className="gap-1 border-primary/40 text-primary">
              <BoxIcon className="size-3" />
              {t("has3d")}
            </Badge>
          )}
        </p>
        <p className="truncate text-sm text-muted-foreground">
          {format.number(centsToAmount(dish.price), { style: "currency", currency })}
          {missing.length > 0 && (
            <span className="ms-2 text-xs text-amber-600 dark:text-amber-400">
              ·{" "}
              {t("missingTranslations", {
                languages: missing.map((locale) => localeNames[locale]).join(", "),
              })}
            </span>
          )}
        </p>
      </button>
      <Switch
        checked={dish.isAvailable}
        onCheckedChange={onToggle}
        aria-label={t("availabilityFor", { name })}
      />
      <RowMenu label={t("actions")} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}

function RowMenu({
  label,
  onEdit,
  onDelete,
}: {
  label: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("common");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={label}>
          <MoreHorizontalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>
          <PencilIcon />
          {t("edit")}
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2Icon />
          {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
