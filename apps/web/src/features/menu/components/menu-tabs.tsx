"use client";

import { EyeOffIcon, Loader2Icon, PlusIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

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
import { localeNames, type Locale } from "@/i18n/config";
import { Link, useRouter } from "@/i18n/navigation";
import { localize, type LocalizedText } from "@/lib/localized-text";
import { cn } from "@/lib/utils/cn";

import { createMenu } from "../actions";

/**
 * Onglets des menus d'un restaurant (ex. « Midi », « Soir », « Boissons ») et création d'un
 * menu (action createMenu). Le menu ouvert est dans l'URL : ?menu={id}.
 */
export function MenuTabs({
  orgSlug,
  restaurantId,
  defaultLocale,
  menus,
  activeMenuId,
  basePath,
}: {
  orgSlug: string;
  restaurantId: string;
  defaultLocale: Locale;
  menus: { id: string; name: LocalizedText; isActive: boolean }[];
  activeMenuId: string | null;
  /** Chemin de la page (sans langue), ex. /app/atlas/r/{id}/menu. */
  basePath: string;
}) {
  const t = useTranslations("menuEditor");
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {menus.map((menu) => (
          <Link
            key={menu.id}
            href={{ pathname: basePath, query: { menu: menu.id } }}
            aria-current={menu.id === activeMenuId ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              menu.id === activeMenuId
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card hover:border-primary/50",
            )}
          >
            {localize(menu.name, locale, defaultLocale)}
            {!menu.isActive && <EyeOffIcon className="size-3.5" aria-label={t("menuInactive")} />}
          </Link>
        ))}
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
          <PlusIcon />
          {t("newMenu")}
        </Button>
      </div>
      <NewMenuDialog
        open={open}
        onOpenChange={setOpen}
        orgSlug={orgSlug}
        restaurantId={restaurantId}
        defaultLocale={defaultLocale}
        basePath={basePath}
      />
    </>
  );
}

/** Invitation à créer le premier menu d'un restaurant. */
export function FirstMenuPrompt(props: {
  orgSlug: string;
  restaurantId: string;
  defaultLocale: Locale;
  basePath: string;
}) {
  const t = useTranslations("menuEditor");
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-16 text-center">
      <h2 className="font-semibold">{t("firstMenuTitle")}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{t("firstMenuBody")}</p>
      <Button className="mt-2" onClick={() => setOpen(true)}>
        <PlusIcon />
        {t("newMenu")}
      </Button>
      <NewMenuDialog open={open} onOpenChange={setOpen} {...props} />
    </div>
  );
}

function NewMenuDialog({
  open,
  onOpenChange,
  orgSlug,
  restaurantId,
  defaultLocale,
  basePath,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgSlug: string;
  restaurantId: string;
  defaultLocale: Locale;
  basePath: string;
}) {
  const t = useTranslations("menuEditor");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setPending(true);
    const result = await createMenu(orgSlug, {
      restaurantId,
      name: { [defaultLocale]: name.trim() },
    });
    setPending(false);
    if (!result.ok) {
      toast.error(
        tErrors.has(result.error as "UNKNOWN")
          ? tErrors(result.error as "UNKNOWN")
          : tErrors("UNKNOWN"),
      );
      return;
    }
    onOpenChange(false);
    setName("");
    router.push({ pathname: basePath, query: { menu: result.data.id } });
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("newMenu")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="menu-name">
              {t("menuName")}{" "}
              <span className="font-normal text-muted-foreground">
                ({localeNames[defaultLocale]})
              </span>
            </Label>
            <Input
              id="menu-name"
              value={name}
              placeholder={t("menuNamePlaceholder")}
              onChange={(event) => setName(event.target.value)}
              required
            />
            <p className="text-xs text-muted-foreground">{t("menuNameHint")}</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" disabled={pending || !name.trim()}>
              {pending && <Loader2Icon className="animate-spin" />}
              {tCommon("add")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
