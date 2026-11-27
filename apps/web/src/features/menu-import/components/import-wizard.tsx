"use client";

import { CheckCircle2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";

import { TERMINAL_STATUSES, type ExtractedMenu, type MenuImportJob } from "../types";

import { createMockImportApi } from "./mock-import-api";
import { ProgressStep } from "./progress-step";
import { ReviewStep } from "./review-step";
import { SourceStep, type SourceSubmission } from "./source-step";

const POLL_INTERVAL_MS = 1500;

/**
 * Assistant d'import IA : source -> analyse (polling du statut) -> vérification -> import.
 * L'id du job est gardé en sessionStorage pour retrouver l'analyse après navigation.
 */
export function ImportWizard({
  restaurantId,
  currency,
  menuHref,
}: {
  restaurantId: string;
  currency: string;
  menuHref: string;
}) {
  const t = useTranslations("menuImport");
  const tErrors = useTranslations("errors");
  // TODO(menu-import) : remplacer par les actions et la route de statut de la plateforme.
  const api = useMemo(() => createMockImportApi(), []);
  const storageKey = `ar-menu-import:${restaurantId}`;

  const [job, setJob] = useState<MenuImportJob | null>(null);
  const [imported, setImported] = useState<number | null>(null);

  const reset = useCallback(() => {
    sessionStorage.removeItem(storageKey);
    setJob(null);
    setImported(null);
  }, [storageKey]);

  // Reprise d'une analyse en cours.
  useEffect(() => {
    const saved = sessionStorage.getItem(storageKey);
    if (!saved) return;
    void api.getStatus(saved).then((result) => {
      if (result.ok) setJob(result.data);
      else sessionStorage.removeItem(storageKey);
    });
  }, [api, storageKey]);

  // Polling tant que l'analyse n'est pas terminée.
  useEffect(() => {
    if (!job || TERMINAL_STATUSES.includes(job.status)) return;
    const timer = setTimeout(async () => {
      const result = await api.getStatus(job.id);
      if (result.ok) setJob(result.data);
    }, POLL_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [api, job]);

  async function start(submission: SourceSubmission) {
    const result = await api.start(submission);
    if (!result.ok) {
      toast.error(tErrors("UNKNOWN"));
      return;
    }
    sessionStorage.setItem(storageKey, result.data.id);
    setJob(result.data);
  }

  async function confirm(menu: ExtractedMenu) {
    if (!job) return;
    const result = await api.confirm(job.id, menu);
    if (!result.ok) {
      toast.error(tErrors("UNKNOWN"));
      return;
    }
    sessionStorage.removeItem(storageKey);
    setImported(result.data.dishCount);
  }

  const step = !job ? 0 : job.status === "needs_review" || imported !== null ? 2 : 1;

  return (
    <div className="space-y-8">
      <ol className="flex items-center gap-2 text-sm">
        {[t("stepSource"), t("stepProgress"), t("stepReview")].map((label, index) => (
          <li key={label} className="flex items-center gap-2">
            {index > 0 && <span className="h-px w-6 bg-border sm:w-10" />}
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                index <= step
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {index + 1}
            </span>
            <span className={cn(index === step ? "font-medium" : "text-muted-foreground")}>
              {label}
            </span>
          </li>
        ))}
      </ol>

      {imported !== null ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border bg-card px-6 py-16 text-center">
          <CheckCircle2Icon className="size-10 text-success" />
          <p className="font-medium">{t("imported", { count: imported })}</p>
          <Button asChild>
            <Link href={menuHref}>{t("goToMenu")}</Link>
          </Button>
        </div>
      ) : !job ? (
        <SourceStep onSubmit={start} />
      ) : job.status === "needs_review" && job.result ? (
        <ReviewStep job={job} currency={currency} onConfirm={confirm} onCancel={reset} />
      ) : (
        <ProgressStep job={job} onRetry={reset} />
      )}
    </div>
  );
}
