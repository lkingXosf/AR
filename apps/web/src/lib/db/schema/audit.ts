import { bigint, index, json, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Journal d'audit : actions sensibles (formules, activations, rôles, imports...).
 * organization_id null = action de plateforme (back-office). Aucune clé étrangère : le journal
 * doit survivre à la suppression de l'organisation ou de l'utilisateur concernés.
 * Écrit UNIQUEMENT par src/lib/db/audit.ts.
 */
export const auditLogs = mysqlTable(
  "audit_logs",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    organizationId: varchar("organization_id", { length: 36 }),
    actorUserId: varchar("actor_user_id", { length: 36 }),
    action: varchar("action", { length: 64 }).notNull(),
    targetType: varchar("target_type", { length: 32 }),
    targetId: varchar("target_id", { length: 191 }),
    metadata: json("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { fsp: 3 }).notNull().defaultNow(),
  },
  (table) => [
    index("audit_logs_organization_created_idx").on(table.organizationId, table.createdAt),
    index("audit_logs_action_idx").on(table.action),
  ],
);

export type AuditLogRow = typeof auditLogs.$inferSelect;
