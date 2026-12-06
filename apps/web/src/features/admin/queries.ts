/**
 * Lectures du back-office (Server Components).
 * RÈGLE : chaque fonction exportée commence par requireSuperAdmin(), même si la page appelle
 * déjà requireAdminAccess() (défense en profondeur ; vérifié par tests/admin-access.test.ts).
 */
import { requireSuperAdmin } from "@/lib/db/tenant";

import { countPlatformStats } from "./repository";
import type { PlatformStats } from "./types";

/** Compteurs globaux de la plateforme. */
export async function getPlatformStats(): Promise<PlatformStats> {
  await requireSuperAdmin();
  return countPlatformStats();
}
