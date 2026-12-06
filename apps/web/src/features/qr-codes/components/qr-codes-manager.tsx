"use client";

import {
  CopyIcon,
  DownloadIcon,
  FileDownIcon,
  InfoIcon,
  Loader2Icon,
  MoreHorizontalIcon,
  PlusIcon,
  PowerIcon,
  PrinterIcon,
  Trash2Icon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/layout/empty-state";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";

import { createQrCode, deleteQrCode, updateQrCode } from "../actions";
import { buildQrPdf, downloadBlob, renderQrCard, type QrCard } from "../print";
import { tableRange } from "../qr";

import { QrPreview } from "./qr-preview";

/** Un QR code tel qu'affiché : l'URL encodée est calculée côté serveur (buildQrCodeUrl). */
export type QrCodeItem = { id: string; label: string | null; isActive: boolean; url: string };

export type QrCodesSource =
  { kind: "demo" } | { kind: "live"; orgSlug: string; restaurantId: string };

/**
 * QR codes d'un restaurant : un QR général et un QR par table (libellé « Table N »).
 *  - live : table qr_codes et actions de la plateforme ; téléchargement SVG / PNG brut par
 *    /api/qr-codes/{id} ; désactiver plutôt que supprimer (historique des scans) ;
 *  - cartes imprimables (nom du restaurant, numéro de table) en PNG et en PDF A4.
 */
export function QrCodesManager({
  source,
  restaurant,
  initialCodes,
}: {
  source: QrCodesSource;
  restaurant: { name: string; slug: string; isPublished: boolean };
  initialCodes: QrCodeItem[];
}) {
  const t = useTranslations("qrCodes");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const live = source.kind === "live" ? source : null;

  // Démo : état local. Live : la liste vient du serveur (router.refresh() après chaque action).
  const [demoCodes, setDemoCodes] = useState(initialCodes);
  const codes = live ? initialCodes : demoCodes;

  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("10");
  const [rangeError, setRangeError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<QrCodeItem | null>(null);

  const general = codes.find((code) => code.label === null);
  const tableCodes = codes.filter((code) => code.label !== null);

  const errorMessage = (code: string) =>
    tErrors.has(code as "UNKNOWN") ? tErrors(code as "UNKNOWN") : tErrors("UNKNOWN");

  const card = (code: QrCodeItem): QrCard => ({
    url: code.url,
    restaurantName: restaurant.name,
    label: code.label,
    title: t("scanTitle"),
    subtitle: t("scanSubtitle"),
  });

  async function run(key: string, task: () => Promise<void>) {
    setBusy(key);
    try {
      await task();
    } finally {
      setBusy(null);
    }
  }

  /** Crée les QR manquants (libellés inexistants) : général et/ou tables. */
  async function create(labels: (string | null)[]) {
    const existing = new Set(codes.map((code) => code.label));
    const missing = labels.filter((label) => !existing.has(label));
    if (!live) {
      setDemoCodes((current) => [
        ...current,
        ...missing.map((label) => {
          const id = crypto.randomUUID();
          return { id, label, isActive: true, url: `${window.location.origin}/fr/m/demo?qr=${id}` };
        }),
      ]);
      return;
    }
    for (const label of missing) {
      const result = await createQrCode(live.orgSlug, {
        restaurantId: live.restaurantId,
        ...(label ? { label } : {}),
      });
      if (!result.ok) {
        toast.error(errorMessage(result.error));
        break;
      }
    }
    router.refresh();
  }

  function addTables(event: FormEvent) {
    event.preventDefault();
    const range = tableRange(Number(from), Number(to));
    setRangeError(!range);
    if (!range) return;
    void run("add", () => create(range.map((table) => t("tableLabel", { label: table }))));
  }

  async function setActive(code: QrCodeItem, isActive: boolean) {
    if (!live) {
      setDemoCodes((current) =>
        current.map((item) => (item.id === code.id ? { ...item, isActive } : item)),
      );
      return;
    }
    const result = await updateQrCode(live.orgSlug, { qrCodeId: code.id, isActive });
    if (!result.ok) toast.error(errorMessage(result.error));
    router.refresh();
  }

  async function remove(code: QrCodeItem) {
    setToDelete(null);
    if (!live) {
      setDemoCodes((current) => current.filter((item) => item.id !== code.id));
      return;
    }
    const result = await deleteQrCode(live.orgSlug, { qrCodeId: code.id });
    if (!result.ok) toast.error(errorMessage(result.error));
    router.refresh();
  }

  async function downloadCard(code: QrCodeItem) {
    const blob = await renderQrCard(card(code));
    downloadBlob(blob, `qr-${restaurant.slug}-${code.label ?? "general"}.png`.replace(/\s+/g, "-"));
  }

  async function downloadPdf() {
    const printable = codes.filter((code) => code.isActive);
    downloadBlob(await buildQrPdf(printable.map(card)), `qr-codes-${restaurant.slug}.pdf`);
  }

  async function copy(url: string) {
    await navigator.clipboard.writeText(url);
    toast.success(t("copied"));
  }

  const codeMenu = (code: QrCodeItem) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={t("actions")}>
          <MoreHorizontalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => void copy(code.url)}>
          <CopyIcon />
          {t("copyLink")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void run(code.id, () => downloadCard(code))}>
          <PrinterIcon />
          {t("downloadCard")}
        </DropdownMenuItem>
        {live && (
          <>
            <DropdownMenuItem asChild>
              <a href={`/api/qr-codes/${code.id}?format=svg`} download>
                <DownloadIcon />
                {t("downloadSvg")}
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={`/api/qr-codes/${code.id}?format=png`} download>
                <DownloadIcon />
                {t("downloadPng")}
              </a>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void run(code.id, () => setActive(code, !code.isActive))}>
          <PowerIcon />
          {code.isActive ? t("deactivate") : t("activate")}
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => setToDelete(code)}>
          <Trash2Icon />
          {t("remove")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="space-y-6">
      {!restaurant.isPublished && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          <InfoIcon className="mt-0.5 size-4 shrink-0 text-amber-600" />
          {t("notPublished")}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_1fr]">
        <Card className="h-fit rounded-2xl">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div className="space-y-1.5">
              <CardTitle>{t("generalCode")}</CardTitle>
              <p className="text-sm text-muted-foreground">{t("generalHint")}</p>
            </div>
            {general && codeMenu(general)}
          </CardHeader>
          <CardContent className="space-y-4">
            {general ? (
              <>
                <QrPreview
                  url={general.url}
                  className={cn("mx-auto w-48", !general.isActive && "opacity-40")}
                />
                {!general.isActive && (
                  <Badge variant="secondary" className="mx-auto flex w-fit">
                    {t("inactive")}
                  </Badge>
                )}
                <p className="truncate text-center text-xs text-muted-foreground" dir="ltr">
                  {general.url}
                </p>
              </>
            ) : (
              <Button
                className="w-full"
                variant="outline"
                disabled={busy !== null}
                onClick={() => void run("general", () => create([null]))}
              >
                {busy === "general" ? <Loader2Icon className="animate-spin" /> : <PlusIcon />}
                {t("createGeneral")}
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle>{t("tables")}</CardTitle>
            <Button
              onClick={() => void run("pdf", downloadPdf)}
              disabled={busy !== null || codes.every((code) => !code.isActive)}
            >
              {busy === "pdf" ? <Loader2Icon className="animate-spin" /> : <FileDownIcon />}
              {busy === "pdf" ? t("generating") : t("downloadPdf")}
            </Button>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={addTables} className="flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="from">{t("from")}</Label>
                <Input
                  id="from"
                  type="number"
                  min={1}
                  max={500}
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  className="w-24"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="to">{t("to")}</Label>
                <Input
                  id="to"
                  type="number"
                  min={1}
                  max={500}
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  className="w-24"
                />
              </div>
              <Button type="submit" variant="secondary" disabled={busy !== null}>
                {busy === "add" ? <Loader2Icon className="animate-spin" /> : <PlusIcon />}
                {t("add")}
              </Button>
              {rangeError && <p className="w-full text-sm text-destructive">{t("rangeInvalid")}</p>}
            </form>

            {tableCodes.length === 0 ? (
              <EmptyState title={t("noTables")} className="py-10" />
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {tableCodes.map((code) => (
                  <li
                    key={code.id}
                    className={cn("rounded-xl border p-3", !code.isActive && "opacity-60")}
                  >
                    <div className="mb-2 flex items-center justify-between gap-1">
                      <p className="truncate text-sm font-medium">{code.label}</p>
                      {busy === code.id ? (
                        <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
                      ) : (
                        codeMenu(code)
                      )}
                    </div>
                    <QrPreview url={code.url} className="w-full" />
                    {!code.isActive && (
                      <Badge variant="secondary" className="mt-2">
                        {t("inactive")}
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("deleteTitle", { label: toDelete?.label ?? t("generalCode") })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("deleteBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => toDelete && void remove(toDelete)}
            >
              {t("remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
