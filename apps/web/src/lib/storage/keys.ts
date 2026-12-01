import type { TenantContext } from "@/lib/db/tenant";

/**
 * Clés de stockage : chemins relatifs "/"-séparés, TOUJOURS préfixés par l'organisation :
 *   {organizationId}/{restaurantId}/{visibilité}/...
 * La visibilité "public" désigne les fichiers affichés sur le menu publié (photos, modèles 3D) ;
 * tout le reste (imports de menus...) est privé et réservé aux membres de l'organisation.
 */

const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const MAX_KEY_LENGTH = 512;

/** 3e segment des fichiers servis publiquement quand le restaurant est publié. */
export const PUBLIC_SEGMENT = "public";

function invalidKey(key: string): Error {
  // JSON.stringify échappe les caractères de contrôle (octet nul...) dans les journaux.
  return new Error(`Clé de stockage invalide : ${JSON.stringify(key.slice(0, 200))}`);
}

/**
 * Vérifie qu'une clé ne peut pas sortir du dossier de son organisation : refuse les octets
 * nuls, les chemins absolus (/..., C:..., \\...), les antislashs, les segments "." et "..",
 * les segments vides, encodés (%2e%2e) ou commençant par un point.
 */
export function assertValidStorageKey(key: string): void {
  if (
    key.length > MAX_KEY_LENGTH ||
    key.includes("\0") ||
    key.includes("\\") ||
    key.includes("%") ||
    key.startsWith("/")
  ) {
    throw invalidKey(key);
  }
  const segments = key.split("/");
  if (segments.length < 2 || !segments.every((segment) => SAFE_SEGMENT.test(segment))) {
    throw invalidKey(key);
  }
  if (segments.some((segment) => segment === "." || segment === "..")) {
    throw invalidKey(key);
  }
}

/**
 * Construit une clé de stockage isolée par organisation :
 *   {organizationId}/{restaurantId}/{...segments}
 * L'organizationId vient du TenantContext, jamais d'une entrée client.
 */
export function tenantStorageKey(
  ctx: TenantContext,
  restaurantId: string,
  ...segments: string[]
): string {
  const key = [ctx.organizationId, restaurantId, ...segments].join("/");
  assertValidStorageKey(key);
  return key;
}

/**
 * Préfixe une clé par l'organisation, sauf si elle l'est déjà. Une clé préfixée par une
 * AUTRE organisation est rangée sous celle-ci ({orgA}/{orgB}/...) : elle ne peut jamais
 * atteindre les fichiers de l'autre organisation.
 */
export function scopeStorageKey(organizationId: string, key: string): string {
  const scoped = key.startsWith(`${organizationId}/`) ? key : `${organizationId}/${key}`;
  assertValidStorageKey(scoped);
  return scoped;
}

/** Organisation propriétaire d'une clé (1er segment), pour le contrôle d'accès à la lecture. */
export function storageKeyOrganizationId(key: string): string {
  assertValidStorageKey(key);
  return key.split("/")[0]!;
}

/** Découpe une clé {organizationId}/{restaurantId}/... (au moins un segment après le restaurant). */
export function parseStorageKey(key: string): {
  organizationId: string;
  restaurantId: string;
  isPublic: boolean;
} {
  assertValidStorageKey(key);
  const [organizationId, restaurantId, ...rest] = key.split("/");
  if (!organizationId || !restaurantId || rest.length === 0) throw invalidKey(key);
  return { organizationId, restaurantId, isPublic: rest[0] === PUBLIC_SEGMENT && rest.length > 1 };
}
