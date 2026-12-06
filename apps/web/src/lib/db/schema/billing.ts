import {
  bigint,
  boolean,
  index,
  int,
  json,
  mysqlTable,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/mysql-core";

import { organization } from "./auth";

/** Quotas d'une formule ; null = illimité. */
export type PlanLimits = {
  restaurants: number | null;
  dishes: number | null;
  arModels: number | null;
  /** Imports de menus par IA par mois calendaire. */
  aiImports: number | null;
};

/**
 * Formules (table de référence, PAS de données d'organisation : pas d'organization_id).
 * Remplie par la migration 0006 ; modifiable par le back-office.
 */
export const plans = mysqlTable("plans", {
  id: varchar("id", { length: 32 }).primaryKey(),
  /** Prix mensuel en centimes. */
  monthlyPriceCents: int("monthly_price_cents", { unsigned: true }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  limits: json("limits").$type<PlanLimits>().notNull(),
  isActive: boolean("is_active").notNull().default(true),
  position: int("position").notNull().default(0),
});

export const SUBSCRIPTION_STATUSES = ["active", "trialing", "past_due", "canceled"] as const;
export type SubscriptionStatusValue = (typeof SUBSCRIPTION_STATUSES)[number];

/**
 * Abonnement d'une organisation (au plus un). Sans ligne : formule gratuite.
 * Facturation manuelle au lancement (provider = "manual") ; un fournisseur de paiement met à
 * jour ces lignes par webhook signé.
 */
export const subscriptions = mysqlTable(
  "subscriptions",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    organizationId: varchar("organization_id", { length: 36 })
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    planId: varchar("plan_id", { length: 32 })
      .notNull()
      .references(() => plans.id),
    status: varchar("status", { length: 16 }).$type<SubscriptionStatusValue>().notNull(),
    /** Fin de la période payée ; null = sans échéance (formule gratuite). */
    currentPeriodEnd: timestamp("current_period_end", { fsp: 3 }),
    provider: varchar("provider", { length: 32 }).notNull().default("manual"),
    /** Identifiant chez le fournisseur de paiement (null en facturation manuelle). */
    providerRef: varchar("provider_ref", { length: 191 }),
    /** Formule demandée par l'organisation, en attente d'activation (facturation manuelle). */
    requestedPlanId: varchar("requested_plan_id", { length: 32 }).references(() => plans.id),
    createdAt: timestamp("created_at", { fsp: 3 }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { fsp: 3 })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique("subscriptions_organization_uq").on(table.organizationId),
    index("subscriptions_provider_ref_idx").on(table.providerRef),
  ],
);

/** Consommation mesurée dans le temps (imports IA du mois...). */
export const usageEvents = mysqlTable(
  "usage_events",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    organizationId: varchar("organization_id", { length: 36 })
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 32 }).$type<"ai_import">().notNull(),
    quantity: int("quantity", { unsigned: true }).notNull().default(1),
    createdAt: timestamp("created_at", { fsp: 3 }).notNull().defaultNow(),
  },
  (table) => [
    index("usage_events_org_kind_created_idx").on(
      table.organizationId,
      table.kind,
      table.createdAt,
    ),
  ],
);

/** Webhooks de paiement déjà traités (idempotence : un événement n'est appliqué qu'une fois). */
export const paymentWebhookEvents = mysqlTable("payment_webhook_events", {
  id: varchar("id", { length: 191 }).primaryKey(),
  provider: varchar("provider", { length: 32 }).notNull(),
  type: varchar("type", { length: 64 }).notNull(),
  receivedAt: timestamp("received_at", { fsp: 3 }).notNull().defaultNow(),
});

export type PlanRow = typeof plans.$inferSelect;
export type SubscriptionRow = typeof subscriptions.$inferSelect;
