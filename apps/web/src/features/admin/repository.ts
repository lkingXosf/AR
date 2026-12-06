/**
 * Accès base de données du back-office (SEUL fichier du module autorisé à importer drizzle-orm
 * et @/lib/db/client).
 *
 * EXCEPTION À LA RÈGLE DU TenantContext : le back-office lit TOUTES les organisations.
 * Ces fonctions ne sont donc jamais exportées hors du module (index.ts n'exporte que les
 * queries/actions), et chaque query/action qui les appelle commence par requireSuperAdmin().
 */
import { count } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { organization, restaurants, user } from "@/lib/db/schema";

import type { PlatformStats } from "./types";

/** Compteurs globaux de la plateforme (toutes organisations confondues). */
export async function countPlatformStats(): Promise<PlatformStats> {
  const [[organizations], [users], [restaurantRows]] = await Promise.all([
    db.select({ value: count() }).from(organization),
    db.select({ value: count() }).from(user),
    db.select({ value: count() }).from(restaurants),
  ]);
  return {
    organizations: organizations?.value ?? 0,
    users: users?.value ?? 0,
    restaurants: restaurantRows?.value ?? 0,
  };
}
