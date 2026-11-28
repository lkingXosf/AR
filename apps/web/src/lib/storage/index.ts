import type { TenantContext } from "@/lib/db/tenant";
import { getStorageEnv } from "@/lib/env";

import { scopeStorageKey } from "./keys";
import { createLocalStorage } from "./local";
import { createR2Storage } from "./r2";
import { getStorageRoot } from "./root";
import type { StorageDriver } from "./types";

export type { StorageDriver } from "./types";
export {
  assertValidStorageKey,
  parseStorageKey,
  PUBLIC_SEGMENT,
  scopeStorageKey,
  storageKeyOrganizationId,
  tenantStorageKey,
} from "./keys";
export { contentTypeFor } from "./content-type";

let driver: StorageDriver | undefined;

/**
 * Pilote de stockage configuré par STORAGE_DRIVER (serveur uniquement), SANS restriction
 * d'organisation : réservé à /api/files (qui contrôle l'accès lui-même). Le code métier
 * utilise getTenantStorage(ctx).
 */
export function getStorage(): StorageDriver {
  driver ??=
    getStorageEnv().driver === "r2" ? createR2Storage() : createLocalStorage(getStorageRoot());
  return driver;
}

/**
 * Valide la configuration du stockage (appelé au démarrage du serveur par instrumentation.ts) :
 * une erreur de configuration apparaît au lancement, pas au premier upload.
 */
export function assertStorageConfig(): void {
  if (getStorageEnv().driver === "local") getStorageRoot();
}

/** Restreint un pilote à une organisation : chaque clé est préfixée par son organizationId. */
export function scopeStorage(base: StorageDriver, organizationId: string): StorageDriver {
  const scoped = (key: string) => scopeStorageKey(organizationId, key);
  // Méthodes async : une clé invalide donne une promesse rejetée, comme pour le pilote.
  return {
    put: async (key, data, options) => base.put(scoped(key), data, options),
    get: async (key) => base.get(scoped(key)),
    delete: async (key) => base.delete(scoped(key)),
    getUrl: (key) => base.getUrl(scoped(key)),
  };
}

/** Stockage de l'organisation du contexte (clés relatives : {restaurantId}/...). */
export function getTenantStorage(ctx: TenantContext): StorageDriver {
  return scopeStorage(getStorage(), ctx.organizationId);
}
