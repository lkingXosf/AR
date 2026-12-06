import {
  boolean,
  foreignKey,
  index,
  int,
  json,
  mysqlTable,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

import { organization } from "./auth";
import { restaurants } from "./restaurants";

export const MENU_IMPORT_SOURCES = ["image", "pdf", "spreadsheet", "url"] as const;
export type MenuImportSource = (typeof MENU_IMPORT_SOURCES)[number];

export const MENU_IMPORT_STATUSES = [
  "pending",
  "reading",
  "extracting",
  "translating",
  "needs_review",
  "completed",
  "failed",
] as const;
export type MenuImportStatus = (typeof MENU_IMPORT_STATUSES)[number];

/**
 * Imports de menus par IA (photo, PDF, tableur, page web) : suivi par polling (statut,
 * progression), résultat extrait à vérifier, puis import en transaction dans un menu.
 *
 * Isolation : organization_id NOT NULL indexé, clé étrangère composite vers le restaurant.
 * Les fichiers envoyés sont PRIVÉS : {organizationId}/{restaurantId}/imports/{importId}/...
 */
export const menuImports = mysqlTable(
  "menu_imports",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    organizationId: varchar("organization_id", { length: 36 })
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    restaurantId: varchar("restaurant_id", { length: 36 }).notNull(),
    source: varchar("source", { length: 16 }).$type<MenuImportSource>().notNull(),
    status: varchar("status", { length: 16 })
      .$type<MenuImportStatus>()
      .notNull()
      .default("pending"),
    /** 0 à 100. */
    progress: int("progress", { unsigned: true }).notNull().default(0),
    /** Page web importée (source « url »). */
    sourceUrl: varchar("source_url", { length: 2048 }),
    /** Clés de stockage des fichiers envoyés, dans l'ordre des pages. */
    fileKeys: json("file_keys").$type<string[]>().notNull(),
    /** Option « traduire automatiquement vers les autres langues du restaurant ». */
    translate: boolean("translate").notNull().default(false),
    /** Menu extrait (ExtractedMenu, features/menu-import/types.ts) une fois l'analyse finie. */
    result: json("result"),
    /** Code d'erreur stable (AI_UNAVAILABLE, EXTRACTION_FAILED, URL_BLOCKED...). */
    error: varchar("error", { length: 64 }),
    /** Menu dans lequel les plats ont été importés. */
    targetMenuId: varchar("target_menu_id", { length: 36 }),
    createdBy: varchar("created_by", { length: 36 }).notNull(),
    createdAt: timestamp("created_at", { fsp: 3 }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { fsp: 3 })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    completedAt: timestamp("completed_at", { fsp: 3 }),
  },
  (table) => [
    index("menu_imports_organization_id_idx").on(table.organizationId),
    index("menu_imports_restaurant_idx").on(table.restaurantId, table.organizationId),
    foreignKey({
      name: "menu_imports_restaurant_fk",
      columns: [table.restaurantId, table.organizationId],
      foreignColumns: [restaurants.id, restaurants.organizationId],
    }).onDelete("cascade"),
  ],
);

export type MenuImportRow = typeof menuImports.$inferSelect;
