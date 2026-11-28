import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { SignOutMenuItem } from "@/features/auth";
import { getOrganizationRestaurants } from "@/features/restaurants";

import { OrgDashboard } from "../../_components/org-dashboard";
import { withTenantGuard } from "../../_lib/tenant-guard";

/**
 * Layout du dashboard d'une organisation. L'accès est vérifié côté serveur par
 * getOrganizationRestaurants() -> requireTenant(org) (session + appartenance en base).
 */
export default function OrgLayout({ children, params }: LayoutProps<"/[locale]/app/[org]">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <OrgLayoutContent params={params}>{children}</OrgLayoutContent>
    </Suspense>
  );
}

async function OrgLayoutContent({
  children,
  params,
}: Pick<LayoutProps<"/[locale]/app/[org]">, "children" | "params">) {
  const { org } = await params;
  const restaurants = await withTenantGuard(() => getOrganizationRestaurants(org));

  return (
    <OrgDashboard
      orgSlug={org}
      restaurants={restaurants.map(({ id, name }) => ({ id, name }))}
      userMenuItems={<SignOutMenuItem />}
    >
      {children}
    </OrgDashboard>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex min-h-dvh">
      <div className="hidden w-64 shrink-0 space-y-4 border-e bg-sidebar p-4 lg:block">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-9 w-full" />
        <div className="space-y-2 pt-6">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className="h-8 w-full" />
          ))}
        </div>
      </div>
      <div className="flex-1 space-y-6 p-8">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}
