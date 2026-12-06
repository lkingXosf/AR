"use client";

import { AlertTriangleIcon, CheckIcon, InfoIcon, OctagonAlertIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { centsToAmount } from "@/lib/money";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";

import { requestPlanChange } from "../actions";
import { getPlan, PLANS, QUOTA_KEYS, quotaLevel, type Plan, type PlanId } from "../plans";
import type { SubscriptionOverview } from "../types";

const LEVEL_STYLES = {
  ok: { fill: "bg-primary", track: "bg-primary/15" },
  warning: { fill: "bg-amber-500", track: "bg-amber-500/15" },
  exceeded: { fill: "bg-destructive", track: "bg-destructive/15" },
} as const;

/**
 * Page « Abonnement » : formule actuelle, quotas consommés, demande de changement de formule.
 * Live : données de getSubscriptionOverview, demande via requestPlanChange (facturation
 * manuelle : activée ensuite par le back-office). Démo : données d'exemple, rien n'est envoyé.
 */
export function BillingOverview({
  subscription,
  orgSlug,
  demo = false,
}: {
  subscription: SubscriptionOverview;
  /** Organisation (mode live) ; absent en démo. */
  orgSlug?: string;
  demo?: boolean;
}) {
  const t = useTranslations("billing");
  const tPlans = useTranslations("pricing");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [requested, setRequested] = useState<Plan | null>(null);
  const [pendingPlan, setPendingPlan] = useState(subscription.requestedPlanId ?? null);
  const current = getPlan(subscription.planId);
  const limits = subscription.limits ?? current.limits;

  async function sendRequest(plan: Plan) {
    setRequested(null);
    if (orgSlug) {
      const result = await requestPlanChange(orgSlug, { planId: plan.id });
      if (!result.ok) {
        toast.error(
          tErrors.has(result.error as "UNKNOWN")
            ? tErrors(result.error as "UNKNOWN")
            : tErrors("UNKNOWN"),
        );
        return;
      }
      router.refresh();
    }
    setPendingPlan(plan.id);
    toast.success(t("requestSent"));
  }

  const price = (plan: Plan) =>
    format.number(centsToAmount(plan.monthlyPrice), {
      style: "currency",
      currency: plan.currency,
      maximumFractionDigits: 0,
    });
  const planName = (id: PlanId) => tPlans(`plans.${id}.name`);

  return (
    <div className="space-y-6">
      {demo && (
        <p className="flex items-start gap-2 rounded-lg border border-dashed bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          {t("demoNotice")}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <Card className="rounded-2xl">
          <CardHeader>
            <CardDescription>{t("currentPlan")}</CardDescription>
            <CardTitle className="flex items-center gap-3 font-display text-3xl">
              {planName(current.id)}
              <Badge variant={subscription.status === "past_due" ? "destructive" : "secondary"}>
                {t(`status.${subscription.status}`)}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-2xl font-semibold tabular-nums">
              {price(current)}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                {tPlans("perMonth")}
              </span>
            </p>
            {subscription.currentPeriodEnd && current.monthlyPrice > 0 && (
              <p className="text-muted-foreground">
                {t("renews", {
                  date: format.dateTime(new Date(subscription.currentPeriodEnd), {
                    dateStyle: "long",
                  }),
                })}
              </p>
            )}
            {pendingPlan && (
              <p className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
                {t("pendingRequest", { plan: planName(pendingPlan) })}
              </p>
            )}
            <p className="rounded-lg bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">
              {t("manualBilling")}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle>{t("usage")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            {QUOTA_KEYS.map((key) => {
              const used = subscription.usage[key];
              const limit = limits[key];
              const level = quotaLevel(used, limit);
              const ratio = limit === null ? 0 : Math.min(used / limit, 1);
              return (
                <div key={key} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{t(`quotas.${key}`)}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {limit === null
                        ? t("unlimited", { used: format.number(used) })
                        : t("usageValue", {
                            used: format.number(used),
                            limit: format.number(limit),
                          })}
                    </span>
                  </div>
                  <div
                    role="meter"
                    aria-label={t(`quotas.${key}`)}
                    aria-valuemin={0}
                    aria-valuemax={limit ?? used}
                    aria-valuenow={used}
                    className={cn("h-2 overflow-hidden rounded-full", LEVEL_STYLES[level].track)}
                  >
                    <div
                      className={cn("h-full rounded-full", LEVEL_STYLES[level].fill)}
                      style={{ width: `${limit === null ? 100 : Math.max(ratio * 100, 2)}%` }}
                    />
                  </div>
                  {level !== "ok" && (
                    <p
                      className={cn(
                        "flex items-center gap-1 text-xs font-medium",
                        level === "warning"
                          ? "text-amber-700 dark:text-amber-400"
                          : "text-destructive",
                      )}
                    >
                      {level === "warning" ? (
                        <AlertTriangleIcon className="size-3.5" />
                      ) : (
                        <OctagonAlertIcon className="size-3.5" />
                      )}
                      {level === "warning" ? t("nearLimit") : t("limitReached")}
                    </p>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">{t("changePlan")}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {PLANS.map((plan) => {
            const isCurrent = plan.id === current.id;
            return (
              <Card
                key={plan.id}
                className={cn("rounded-2xl", isCurrent && "border-primary ring-1 ring-primary")}
              >
                <CardHeader>
                  <CardTitle className="font-display text-xl">{planName(plan.id)}</CardTitle>
                  <CardDescription>{tPlans(`plans.${plan.id}.description`)}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xl font-semibold tabular-nums">
                    {price(plan)}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      {tPlans("perMonth")}
                    </span>
                  </p>
                  <ul className="space-y-1.5 text-sm">
                    {tPlans(`plans.${plan.id}.features`)
                      .split("|")
                      .map((feature) => (
                        <li key={feature} className="flex items-start gap-2">
                          <CheckIcon className="mt-0.5 size-4 shrink-0 text-olive" />
                          {feature}
                        </li>
                      ))}
                  </ul>
                  <Button
                    className="w-full"
                    variant={isCurrent ? "secondary" : "outline"}
                    disabled={isCurrent}
                    onClick={() => setRequested(plan)}
                  >
                    {isCurrent ? t("current") : t("choose", { plan: planName(plan.id) })}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <AlertDialog open={requested !== null} onOpenChange={(open) => !open && setRequested(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {requested && t("requestTitle", { plan: planName(requested.id) })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("requestBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCommon("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (requested) void sendRequest(requested);
              }}
            >
              {t("requestConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
