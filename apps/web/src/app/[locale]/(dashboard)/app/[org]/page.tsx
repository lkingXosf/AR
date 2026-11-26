import { ArrowRightIcon, ExternalLinkIcon, StoreIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { EmptyState, PageHeader } from "@/components/layout/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getOrganizationRestaurants } from "@/features/restaurants";
import { Link } from "@/i18n/navigation";

import { withTenantGuard } from "../../_lib/tenant-guard";

/** Vue d'ensemble : les restaurants de l'organisation. */
export default async function DashboardPage({ params }: PageProps<"/[locale]/app/[org]">) {
  const t = await getTranslations("dashboard.overview");

  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <h2 className="mb-4 text-sm font-medium text-muted-foreground">{t("restaurants")}</h2>
      <Suspense fallback={<RestaurantsSkeleton />}>
        <RestaurantList params={params} />
      </Suspense>
    </>
  );
}

async function RestaurantList({ params }: Pick<PageProps<"/[locale]/app/[org]">, "params">) {
  const { org } = await params;
  const t = await getTranslations("dashboard");
  const restaurants = await withTenantGuard(() => getOrganizationRestaurants(org));

  if (restaurants.length === 0) {
    return (
      <EmptyState
        icon={<StoreIcon />}
        title={t("overview.emptyTitle")}
        body={t("overview.emptyBody")}
        // TODO(restaurants) : brancher l'action de création de restaurant (plateforme).
        action={<Button disabled>{t("overview.create")}</Button>}
      />
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {restaurants.map((restaurant) => (
        <Card key={restaurant.id} className="rounded-2xl">
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <CardTitle className="font-display text-xl">{restaurant.name}</CardTitle>
              <Badge variant={restaurant.isPublished ? "default" : "secondary"}>
                {restaurant.isPublished ? t("published") : t("draft")}
              </Badge>
            </div>
            <CardDescription>
              {restaurant.currency} ·{" "}
              {t("overview.languages", { count: restaurant.enabledLocales.length })}
            </CardDescription>
          </CardHeader>
          <CardFooter className="gap-2">
            <Button asChild size="sm">
              <Link href={`/app/${org}/r/${restaurant.id}/menu`}>
                {t("overview.open")}
                <ArrowRightIcon className="rtl:rotate-180" />
              </Link>
            </Button>
            {restaurant.isPublished && (
              <Button asChild size="sm" variant="ghost">
                <Link href={`/m/${restaurant.slug}`} target="_blank">
                  <ExternalLinkIcon />
                  {t("viewPublicMenu")}
                </Link>
              </Button>
            )}
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}

function RestaurantsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-40 rounded-2xl" />
      ))}
    </div>
  );
}
