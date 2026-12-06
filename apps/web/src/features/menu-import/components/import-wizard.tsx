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
import { createServerImportApi } from "./server-import-api";
import { ProgressStep } from "./progress-step";
import { ReviewStep } from "./review-step";
import { SourceStep, type SourceSubmission } from "./source-step";

const POLL_INTERVAL_MS = 1500;

/** Source des données : démo (simulée) ou import réel (actions + route de suivi). */
export type ImportSourceMode =
  | { kind: "demo"; restaurantId: string }
  | {
      kind: "live";
      orgSlug: string;
      restaurantId: string;
      /** Menus existants (cible de l'import) ; sinon un nouveau menu est créé. */
      menus: { id: string; name: string }[];
      /** Import en cours ou à vérifier, repris à l'ouverture de la page. */
      initialJob: MenuImportJob | null;
      aiAvailable: boolean;
    };

/**
 * Assistant d'import IA : source -> analyse (polling du statut) -> vérification -> import.
 * Démo : l'id du job est gardé en sessionStorage. Live : l'import en cours vient du serveur.
 */
export function ImportWizard({
  source,
  currency,
  menuHref,
}: {
  source: ImportSourceMode;
  currency: string;
  menuHref: string;
}) {
  const t = useTranslations("menuImport");
  const tErrors = useTranslations("errors");
  const live = source.kind === "live" ? source : null;
  const orgSlug = live?.orgSlug ?? null;
  const restaurantId = source.restaurantId;
  const api = useMemo(
    () => (orgSlug ? createServerImportApi(orgSlug, restaurantId) : createMockImportApi()),
    [orgSlug, restaurantId],
  );
  const storageKey = `ar-menu-import:${restaurantId}`;

  const [job, setJob] = useState<MenuImportJob | null>(live?.initialJob ?? null);
  const [imported, setImported] = useState<number | null>(null);
  const [targetMenuId, setTargetMenuId] = useState<string | null>(live?.menus[0]?.id ?? null);

  /** Message traduit d'un code d'erreur (import, actions, ou erreur commune). */
  const errorMessage = useCallback(
    (code: string | null | undefined) => {
      if (code && t.has(`errors.${code}` as "errors.AI_ERROR"))
        return t(`errors.${code}` as "errors.AI_ERROR");
      if (code && tErrors.has(code as "UNKNOWN")) return tErrors(code as "UNKNOWN");
      return tErrors("UNKNOWN");
    },
    [t, tErrors],
  );

  const reset = useCallback(() => {
    if (!live) sessionStorage.removeItem(storageKey);
    setJob(null);
    setImported(null);
  }, [live, storageKey]);

  // Démo : reprise d'une analyse en cours (live : fournie par le serveur).
  useEffect(() => {
    if (orgSlug) return;
    const saved = sessionStorage.getItem(storageKey);
    if (!saved) return;
    void api.getStatus(saved).then((result) => {
      if (result.ok) setJob(result.data);
      else sessionStorage.removeItem(storageKey);
    });
  }, [api, storageKey, orgSlug]);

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
      toast.error(errorMessage(result.error));
      return;
    }
    if (!live) sessionStorage.setItem(storageKey, result.data.id);
    setJob(result.data);
  }

  async function confirm(menu: ExtractedMenu) {
    if (!job) return;
    const result = await api.confirm(job.id, menu, targetMenuId);
    if (!result.ok) {
      toast.error(errorMessage(result.error));
      return;
    }
    if (!live) sessionStorage.removeItem(storageKey);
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
        <SourceStep onSubmit={start} aiUnavailable={live ? !live.aiAvailable : false} />
      ) : job.status === "needs_review" && job.result ? (
        <ReviewStep
          job={job}
          currency={currency}
          onConfirm={confirm}
          onCancel={reset}
          target={
            live
              ? { menus: live.menus, menuId: targetMenuId, onChange: setTargetMenuId }
              : undefined
          }
        />
      ) : (
        <ProgressStep job={job} errorText={errorMessage(job.error)} onRetry={reset} />
      )}
    </div>
  );
}
