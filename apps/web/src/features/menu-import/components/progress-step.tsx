"use client";

import { AlertTriangleIcon, CheckIcon, Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

import type { ImportStatus, MenuImportJob } from "../types";

const STEPS: ImportStatus[] = ["pending", "reading", "extracting", "translating"];

/** Étape 2 : suivi de l'analyse (statut rafraîchi automatiquement par l'assistant). */
export function ProgressStep({
  job,
  errorText,
  onRetry,
}: {
  job: MenuImportJob;
  /** Raison traduite de l'échec. */
  errorText: string;
  onRetry: () => void;
}) {
  const t = useTranslations("menuImport");

  if (job.status === "failed") {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border bg-card px-6 py-16 text-center">
        <AlertTriangleIcon className="size-8 text-destructive" />
        <p className="font-medium">{t("status.failed")}</p>
        {job.error && <p className="max-w-md text-sm text-muted-foreground">{errorText}</p>}
        <Button onClick={onRetry}>{t("retry")}</Button>
      </div>
    );
  }

  const currentIndex = STEPS.indexOf(job.status);

  return (
    <div className="mx-auto max-w-xl space-y-8 rounded-2xl border bg-card px-6 py-10">
      <div className="space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium" aria-live="polite">
            {t(`status.${job.status}`)}
          </span>
          <span className="text-muted-foreground tabular-nums">{job.progress} %</span>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={job.progress}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-700"
            style={{ width: `${job.progress}%` }}
          />
        </div>
      </div>

      <ol className="space-y-3">
        {STEPS.map((step, index) => {
          const done = currentIndex > index;
          const active = currentIndex === index;
          return (
            <li key={step} className="flex items-center gap-3 text-sm">
              <span
                className={cn(
                  "flex size-6 items-center justify-center rounded-full border",
                  done && "border-primary bg-primary text-primary-foreground",
                  active && "border-primary text-primary",
                )}
              >
                {done ? (
                  <CheckIcon className="size-3.5" />
                ) : active ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : null}
              </span>
              <span className={cn(!done && !active && "text-muted-foreground")}>
                {t(`status.${step}`)}
              </span>
            </li>
          );
        })}
      </ol>

      <p className="text-center text-xs text-muted-foreground">{t("progressHint")}</p>
    </div>
  );
}
