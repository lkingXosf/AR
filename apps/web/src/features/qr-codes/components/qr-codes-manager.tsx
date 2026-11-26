"use client";

import {
  CopyIcon,
  DownloadIcon,
  FileDownIcon,
  InfoIcon,
  Loader2Icon,
  PlusIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { buildQrPdf, downloadBlob, renderQrCard, type QrCard } from "../print";
import { publicMenuUrl, tableRange } from "../qr";

import { QrPreview } from "./qr-preview";

/**
 * QR codes d'un restaurant : QR code général + un QR code par table, téléchargement PNG
 * unitaire et PDF A4 à imprimer.
 * TODO(qr-codes) : la liste des tables est locale ; la brancher sur la table et les actions
 * des QR codes (plateforme) quand elles existeront.
 */
export function QrCodesManager({
  appUrl,
  restaurant,
  initialTables = [],
}: {
  appUrl: string;
  restaurant: { name: string; slug: string; isPublished: boolean };
  initialTables?: string[];
}) {
  const t = useTranslations("qrCodes");
  const [tables, setTables] = useState<string[]>(initialTables);
  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("10");
  const [rangeError, setRangeError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const card = (table: string | null): QrCard => ({
    url: publicMenuUrl(appUrl, restaurant.slug, table ?? undefined),
    restaurantName: restaurant.name,
    label: table ? t("tableLabel", { label: table }) : null,
    title: t("scanTitle"),
    subtitle: t("scanSubtitle"),
  });

  function addTables(event: FormEvent) {
    event.preventDefault();
    const range = tableRange(Number(from), Number(to));
    setRangeError(!range);
    if (!range) return;
    setTables((current) =>
      [...new Set([...current, ...range])].sort((a, b) => Number(a) - Number(b)),
    );
  }

  async function downloadPng(table: string | null) {
    setBusy(table ?? "general");
    try {
      const blob = await renderQrCard(card(table));
      downloadBlob(blob, `qr-${restaurant.slug}${table ? `-table-${table}` : ""}.png`);
    } finally {
      setBusy(null);
    }
  }

  async function downloadPdf() {
    setBusy("pdf");
    try {
      const blob = await buildQrPdf([card(null), ...tables.map((table) => card(table))]);
      downloadBlob(blob, `qr-codes-${restaurant.slug}.pdf`);
    } finally {
      setBusy(null);
    }
  }

  async function copy(url: string) {
    await navigator.clipboard.writeText(url);
    toast.success(t("copied"));
  }

  const generalUrl = publicMenuUrl(appUrl, restaurant.slug);

  return (
    <div className="space-y-6">
      {!restaurant.isPublished && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          <InfoIcon className="mt-0.5 size-4 shrink-0 text-amber-600" />
          {t("notPublished")}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_1fr]">
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle>{t("generalCode")}</CardTitle>
            <CardDescription>{t("generalHint")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <QrPreview url={generalUrl} className="mx-auto w-48" />
            <p className="truncate text-center text-xs text-muted-foreground" dir="ltr">
              {generalUrl}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" onClick={() => copy(generalUrl)}>
                <CopyIcon />
                {t("copyLink")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={busy !== null}
                onClick={() => downloadPng(null)}
              >
                {busy === "general" ? <Loader2Icon className="animate-spin" /> : <DownloadIcon />}
                {t("downloadPng")}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle>{t("tables")}</CardTitle>
            <Button onClick={downloadPdf} disabled={busy !== null}>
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
              <Button type="submit" variant="secondary">
                <PlusIcon />
                {t("add")}
              </Button>
              {rangeError && <p className="w-full text-sm text-destructive">{t("rangeInvalid")}</p>}
            </form>

            {tables.length === 0 ? (
              <EmptyState title={t("noTables")} className="py-10" />
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {tables.map((table) => (
                  <li key={table} className="relative rounded-xl border p-3">
                    <button
                      type="button"
                      aria-label={`${t("remove")} — ${t("tableLabel", { label: table })}`}
                      onClick={() =>
                        setTables((current) => current.filter((item) => item !== table))
                      }
                      className="absolute end-1.5 top-1.5 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <XIcon className="size-3.5" />
                    </button>
                    <p className="mb-2 text-sm font-medium">{t("tableLabel", { label: table })}</p>
                    <QrPreview
                      url={publicMenuUrl(appUrl, restaurant.slug, table)}
                      className="w-full"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 w-full"
                      disabled={busy !== null}
                      onClick={() => downloadPng(table)}
                    >
                      {busy === table ? <Loader2Icon className="animate-spin" /> : <DownloadIcon />}
                      {t("downloadPng")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
