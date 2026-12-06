import { auditLogs } from "./schema";
import { db } from "./client";
import type { TenantContext } from "./tenant";

/**
 * Journal d'audit (table audit_logs) : SEUL point d'écriture.
 * - Organisation : passer le TenantContext (organisation et auteur viennent de requireTenant).
 * - Plateforme (back-office) : organizationId explicite ou null, auteur = super_admin.
 * Ne jamais y mettre de secret ni de donnée personnelle superflue (pas de mot de passe, pas d'IP).
 */
export type AuditEntry = {
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
};

export async function auditTenant(ctx: TenantContext, entry: AuditEntry): Promise<void> {
  await db.insert(auditLogs).values({
    organizationId: ctx.organizationId,
    actorUserId: ctx.userId,
    ...entry,
  });
}

export async function auditPlatform(
  actor: { userId: string | null },
  organizationId: string | null,
  entry: AuditEntry,
): Promise<void> {
  await db.insert(auditLogs).values({ organizationId, actorUserId: actor.userId, ...entry });
}
