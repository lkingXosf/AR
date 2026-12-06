"use client";

import { InfoIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState, useSyncExternalStore } from "react";

import { BarList } from "@/components/charts/bar-list";
import { LineChart } from "@/components/charts/line-chart";
import { StatTile } from "@/components/charts/stat-tile";
import { EmptyState } from "@/components/layout/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRouter } from "@/i18n/navigation";

import { sampleAnalytics } from "../sample";
import { ANALYTICS_RANGES, type AnalyticsRange, type RestaurantAnalytics } from "../types";

const noSubscribe = () => () => {};
/** Date du jour (AAAA-MM-JJ) côté navigateur ; null pendant le rendu serveur / pré-rendu. */
const todayOnClient = () => new Date().toISOString().slice(0, 10);
const todayOnServer = () => null;

/**
 * Tableau de statistiques : chiffres clés, vues du menu par jour, plats les plus vus en AR.
 * Deux sources : live (agrégats des événements menu_view / dish_view / ar_open, calculés
 * côté serveur ; la période est dans l'URL ?range=) ou démo (données d'exemple).
 */
export type AnalyticsSource =
  | { kind: "demo"; dishes: { id: string; name: string }[] }
  | { kind: "live"; data: RestaurantAnalytics; basePath: string };

export function AnalyticsDashboard({ source }: { source: AnalyticsSource }) {
  const t = useTranslations("analytics");
  const format = useFormatter();
  const router = useRouter();
  const [demoRange, setDemoRange] = useState<AnalyticsRange>("30d");
  const range = source.kind === "live" ? source.data.range : demoRange;
  const demoDishes = source.kind === "demo" ? source.dishes : null;
  // Démo : calculée dans le navigateur (la date du jour n'est pas lue pendant le pré-rendu).
  const today = useSyncExternalStore(noSubscribe, todayOnClient, todayOnServer);
  const demoData = useMemo(
    () =>
      demoDishes && today
        ? sampleAnalytics(demoRange, new Date(`${today}T12:00:00`), demoDishes)
        : null,
    [today, demoRange, demoDishes],
  );
  const data = source.kind === "live" ? source.data : demoData;

  function changeRange(next: AnalyticsRange) {
    if (source.kind === "live") router.push({ pathname: source.basePath, query: { range: next } });
    else setDemoRange(next);
  }

  const compact = (value: number) => format.number(value, { notation: "compact" });
  const full = (value: number) => format.number(value);

  function delta(current: number, previous: number) {
    if (!previous) return undefined;
    const change = (current - previous) / previous;
    const direction = change >= 0 ? "up" : "down";
    return {
      value: format.number(Math.abs(change), { style: "percent", maximumFractionDigits: 0 }),
      direction,
      label: `${t(direction)} ${t("vsPrevious")}`,
      good: change >= 0,
    } as const;
  }

  return (
    <div className="space-y-6">
      {source.kind === "demo" && (
        <p className="flex items-start gap-2 rounded-lg border border-dashed bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          {t("demoNotice")}
        </p>
      )}

      {/* Filtre de période : une seule ligne, au-dessus de tous les graphiques. */}
      <Tabs value={range} onValueChange={(value) => changeRange(value as AnalyticsRange)}>
        <TabsList aria-label={t("range")}>
          {ANALYTICS_RANGES.map((item) => (
            <TabsTrigger key={item} value={item}>
              {t(`ranges.${item}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {!data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              label={t("menuViews")}
              value={compact(data.totals.menuViews)}
              delta={delta(data.totals.menuViews, data.previous.menuViews)}
            />
            <StatTile
              label={t("dishViews")}
              value={compact(data.totals.dishViews)}
              delta={delta(data.totals.dishViews, data.previous.dishViews)}
            />
            <StatTile
              label={t("arOpens")}
              value={compact(data.totals.arOpens)}
              delta={delta(data.totals.arOpens, data.previous.arOpens)}
            />
            <StatTile
              label={t("arRate")}
              value={format.number(
                data.totals.dishViews ? data.totals.arOpens / data.totals.dishViews : 0,
                { style: "percent", maximumFractionDigits: 0 },
              )}
              hint={t("arRateHint")}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle>{t("viewsOverTime")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <LineChart
                  label={t("chartLabel", { title: t("viewsOverTime"), count: data.daily.length })}
                  data={data.daily.map((day) => ({ x: day.date, y: day.menuViews }))}
                  formatY={compact}
                  formatX={(date) =>
                    format.dateTime(new Date(`${date}T12:00:00`), {
                      day: "numeric",
                      month: "short",
                    })
                  }
                  formatTooltipX={(date) =>
                    format.dateTime(new Date(`${date}T12:00:00`), {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })
                  }
                />
                <DataTable
                  summary={t("showTable")}
                  headers={[t("date"), t("views")]}
                  rows={data.daily.map((day) => [
                    format.dateTime(new Date(`${day.date}T12:00:00`), { dateStyle: "medium" }),
                    full(day.menuViews),
                  ])}
                />
              </CardContent>
            </Card>

            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle>{t("topArDishes")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {data.topArDishes.length === 0 ? (
                  <EmptyState title={t("noArData")} className="py-10" />
                ) : (
                  <>
                    <BarList
                      items={data.topArDishes.map((dish) => ({
                        id: dish.dishId,
                        label: dish.name,
                        value: dish.arOpens,
                      }))}
                      formatValue={full}
                    />
                    <DataTable
                      summary={t("showTable")}
                      headers={[t("dish"), t("opens")]}
                      rows={data.topArDishes.map((dish) => [dish.name, full(dish.arOpens)])}
                    />
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

/** Vue tableau d'un graphique (accessibilité : les valeurs ne dépendent pas du visuel). */
function DataTable({
  summary,
  headers,
  rows,
}: {
  summary: string;
  headers: [string, string];
  rows: [string, string][];
}) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
        {summary}
      </summary>
      <div className="mt-3 max-h-64 overflow-y-auto rounded-lg border">
        <table className="w-full">
          <thead className="sticky top-0 bg-muted">
            <tr>
              <th className="px-3 py-2 text-start font-medium">{headers[0]}</th>
              <th className="px-3 py-2 text-end font-medium">{headers[1]}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(([label, value]) => (
              <tr key={label}>
                <td className="px-3 py-1.5">{label}</td>
                <td className="px-3 py-1.5 text-end tabular-nums">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
