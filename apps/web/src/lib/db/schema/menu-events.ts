import { bigint, foreignKey, index, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";

import { organization } from "./auth";
import { restaurants } from "./restaurants";

export const MENU_EVENT_TYPES = ["menu_view", "dish_view", "ar_open"] as const;
export type MenuEventType = (typeof MENU_EVENT_TYPES)[number];

/**
 * Événements ANONYMES du menu public (statistiques) : vue du menu, ouverture d'une fiche
 * plat, lancement de l'AR. Aucune donnée personnelle (ni IP, ni identifiant de visiteur).
 *
 * Isolation : organization_id NOT NULL indexé, clé étrangère composite vers le restaurant.
 * L'organisation et le restaurant viennent TOUJOURS du slug résolu côté serveur, jamais du client.
 * dish_id / qr_code_id ne sont pas des clés étrangères : l'historique survit à la suppression
 * d'un plat ou d'un QR code.
 */
export const menuEvents = mysqlTable(
  "menu_events",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    organizationId: varchar("organization_id", { length: 36 })
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    restaurantId: varchar("restaurant_id", { length: 36 }).notNull(),
    type: varchar("type", { length: 16 }).$type<MenuEventType>().notNull(),
    dishId: varchar("dish_id", { length: 36 }),
    /** QR code scanné (paramètre ?qr= de l'URL), pour les statistiques par table. */
    qrCodeId: varchar("qr_code_id", { length: 36 }),
    /** Langue d'affichage du menu au moment de l'événement. */
    locale: varchar("locale", { length: 5 }),
    createdAt: timestamp("created_at", { fsp: 3 }).notNull().defaultNow(),
  },
  (table) => [
    index("menu_events_organization_id_idx").on(table.organizationId),
    // Requêtes des statistiques : un restaurant, une période, par type.
    index("menu_events_restaurant_created_idx").on(
      table.restaurantId,
      table.organizationId,
      table.createdAt,
    ),
    foreignKey({
      name: "menu_events_restaurant_fk",
      columns: [table.restaurantId, table.organizationId],
      foreignColumns: [restaurants.id, restaurants.organizationId],
    }).onDelete("cascade"),
  ],
);

export type MenuEvent = typeof menuEvents.$inferSelect;
