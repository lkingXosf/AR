"use client";

import { ExternalLinkIcon, InfoIcon, SearchIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useDeferredValue, useState } from "react";
import { toast } from "sonner";

import { StatTile } from "@/components/charts/stat-tile";
import { EmptyState } from "@/components/layout/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PLAN_IDS, type PlanId, type SubscriptionStatus } from "@/features/billing";
import { Link } from "@/i18n/navigation";
import { centsToAmount } from "@/lib/money";

import type { AdminConsoleStats as AdminStats, AdminRestaurantRow } from "../console-types";

const STATUSES: SubscriptionStatus[] = ["active", "trialing", "past_due", "canceled"];
const ALL = "__all__";

const STATUS_VARIANT: Record<
  SubscriptionStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  active: "default",
  trialing: "secondary",
  past_due: "destructive",
  canceled: "outline",
};

/**
 * Back-office super_admin : chiffres de la plateforme, liste des restaurants, changement de
 * formule et activation / suspension manuelle des abonnements.
 * TODO(admin) : brancher sur les queries et actions de la plateforme (requireSuperAdmin()).
 */
export function AdminConsole({
  stats,
  initialRows,
  demo = false,
}: {
  stats: AdminStats;
  initialRows: AdminRestaurantRow[];
  demo?: boolean;
}) {
  const t = useTranslations("admin");
  const tBilling = useTranslations("billing");
  const tPlans = useTranslations("pricing");
  const format = useFormatter();
  const [rows, setRows] = useState(initialRows);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>(ALL);
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const visible = rows.filter(
    (row) =>
      (status === ALL || row.status === status) &&
      (!deferredQuery ||
        row.name.toLowerCase().includes(deferredQuery) ||
        row.organizationName.toLowerCase().includes(deferredQuery) ||
        row.slug.includes(deferredQuery)),
  );

  const planName = (id: PlanId) => tPlans(`plans.${id}.name`);

  function update(row: AdminRestaurantRow, patch: Partial<AdminRestaurantRow>, message: string) {
    setRows((current) =>
      current.map((item) => (item.id === row.id ? { ...item, ...patch } : item)),
    );
    toast.success(message);
  }

  return (
    <div className="space-y-6">
      {demo && (
        <p className="flex items-start gap-2 rounded-lg border border-dashed bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          {t("demoNotice")}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label={t("stats.organizations")}
          value={format.number(stats.organizations)}
          hint={stats.users === null ? undefined : t("stats.users", { count: stats.users })}
        />
        <StatTile label={t("stats.restaurants")} value={format.number(stats.restaurants)} />
        <StatTile
          label={t("stats.activeSubscriptions")}
          value={
            stats.activeSubscriptions === null ? "—" : format.number(stats.activeSubscriptions)
          }
        />
        <StatTile
          label={t("stats.mrr")}
          value={
            stats.mrr === null
              ? "—"
              : format.number(centsToAmount(stats.mrr), {
                  style: "currency",
                  currency: stats.currency,
                  notation: "compact",
                })
          }
        />
      </div>

      <Card className="rounded-2xl">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>
            {t("restaurants")}{" "}
            <span className="text-sm font-normal text-muted-foreground">
              ({t("count", { count: visible.length })})
            </span>
          </CardTitle>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <SearchIcon className="absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("search")}
                aria-label={t("search")}
                className="w-72 ps-8"
              />
            </div>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger aria-label={t("filterStatus")} className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("allStatuses")}</SelectItem>
                {STATUSES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {tBilling(`status.${item}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {visible.length === 0 ? (
            <EmptyState title={t("noResults")} className="py-10" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.restaurant")}</TableHead>
                  <TableHead>{t("columns.organization")}</TableHead>
                  <TableHead>{t("columns.plan")}</TableHead>
                  <TableHead>{t("columns.status")}</TableHead>
                  <TableHead>{t("columns.published")}</TableHead>
                  <TableHead>{t("columns.created")}</TableHead>
                  <TableHead className="text-end">{t("columns.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <p className="font-medium">{row.name}</p>
                      <p className="text-xs text-muted-foreground" dir="ltr">
                        /m/{row.slug}
                      </p>
                    </TableCell>
                    <TableCell>{row.organizationName}</TableCell>
                    <TableCell>
                      <Select
                        value={row.planId}
                        onValueChange={(value) =>
                          update(
                            row,
                            { planId: value as PlanId },
                            t("planChanged", { name: row.name, plan: planName(value as PlanId) }),
                          )
                        }
                      >
                        <SelectTrigger
                          size="sm"
                          aria-label={t("changePlanFor", { name: row.name })}
                          className="w-32"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PLAN_IDS.map((id) => (
                            <SelectItem key={id} value={id}>
                              {planName(id)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[row.status]}>
                        {tBilling(`status.${row.status}`)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.isPublished ? t("published") : t("unpublished")}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format.dateTime(new Date(row.createdAt), { dateStyle: "medium" })}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {row.status === "active" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              update(
                                row,
                                { status: "canceled" },
                                t("suspended", { name: row.name }),
                              )
                            }
                          >
                            {t("suspend")}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() =>
                              update(row, { status: "active" }, t("activated", { name: row.name }))
                            }
                          >
                            {t("activate")}
                          </Button>
                        )}
                        {row.isPublished && (
                          <Button size="icon-sm" variant="ghost" asChild>
                            <Link
                              href={`/m/${row.slug}`}
                              target="_blank"
                              aria-label={t("openMenu")}
                            >
                              <ExternalLinkIcon />
                            </Link>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
