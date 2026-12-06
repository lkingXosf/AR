import type { AdminConsoleStats as AdminStats, AdminRestaurantRow } from "./console-types";

/** Données d'EXEMPLE du back-office (démo et en attendant les queries de la plateforme). */
export const SAMPLE_ADMIN_ROWS: AdminRestaurantRow[] = [
  {
    id: "r1",
    name: "Dar Demo",
    slug: "demo",
    organizationName: "Demo Group",
    planId: "pro",
    status: "active",
    isPublished: true,
    createdAt: "2026-09-12T12:00:00",
  },
  {
    id: "r2",
    name: "Atlas Marrakech",
    slug: "atlas-marrakech",
    organizationName: "Atlas Food",
    planId: "business",
    status: "active",
    isPublished: true,
    createdAt: "2026-10-02T12:00:00",
  },
  {
    id: "r3",
    name: "Atlas Agadir",
    slug: "atlas-agadir",
    organizationName: "Atlas Food",
    planId: "business",
    status: "active",
    isPublished: false,
    createdAt: "2026-10-20T12:00:00",
  },
  {
    id: "r4",
    name: "Babel Paris",
    slug: "babel-paris",
    organizationName: "Babel Group",
    planId: "pro",
    status: "past_due",
    isPublished: true,
    createdAt: "2026-10-05T12:00:00",
  },
  {
    id: "r5",
    name: "Café Zellige",
    slug: "cafe-zellige",
    organizationName: "Zellige SARL",
    planId: "free",
    status: "trialing",
    isPublished: true,
    createdAt: "2026-11-18T12:00:00",
  },
  {
    id: "r6",
    name: "Riad Saveurs",
    slug: "riad-saveurs",
    organizationName: "Riad Saveurs",
    planId: "free",
    status: "canceled",
    isPublished: false,
    createdAt: "2026-08-30T12:00:00",
  },
];

export const SAMPLE_ADMIN_STATS: AdminStats = {
  organizations: 5,
  restaurants: SAMPLE_ADMIN_ROWS.length,
  users: 7,
  activeSubscriptions: 3,
  mrr: 29900 + 89900 + 29900,
  currency: "MAD",
};
