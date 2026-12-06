import {
  boolean,
  foreignKey,
  index,
  int,
  json,
  mysqlTable,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/mysql-core";

import { organization } from "./auth";
import { restaurants } from "./restaurants";

/**
 * Menu d'un restaurant : menus → categories → dishes.
 *
 * Isolation multi-tenant (voir docs/security.md) :
 *  - chaque table porte un organization_id NOT NULL indexé, filtré par tenantWhere() ;
 *  - chaque enfant référence son parent par une clé étrangère COMPOSITE
 *    (parent_id, organization_id) → parent(id, organization_id). MySQL refuse donc
 *    d'attacher une catégorie ou un plat à un parent d'une autre organisation,
 *    même si le code applicatif se trompe.
 */

/**
 * Texte traduisible, une entrée par langue de l'interface (fr, ar, en).
 * Validé par localizedTextSchema (src/lib/validation.ts) avant toute écriture.
 */
export type LocalizedText = Partial<Record<"fr" | "ar" | "en", string>>;

// Colonnes communes. Les fonctions renvoient de nouveaux builders à chaque appel :
// Drizzle ne permet pas de partager une même instance de colonne entre tables.
const id = () =>
  varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const organizationId = () =>
  varchar("organization_id", { length: 36 })
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" });

/** Ordre d'affichage dans le parent (0 en premier). */
const position = () => int("position").notNull().default(0);

const timestamps = () => ({
  createdAt: timestamp("created_at", { fsp: 3 }).notNull().defaultNow(),
  // Mis à jour par Drizzle ($onUpdate) : MySQL refuse ON UPDATE CURRENT_TIMESTAMP
  // sur un timestamp(3) avec DEFAULT (now()).
  updatedAt: timestamp("updated_at", { fsp: 3 })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const menus = mysqlTable(
  "menus",
  {
    id: id(),
    organizationId: organizationId(),
    restaurantId: varchar("restaurant_id", { length: 36 }).notNull(),
    name: json("name").$type<LocalizedText>().notNull(),
    /** Un menu inactif n'apparaît pas sur le menu public. */
    isActive: boolean("is_active").notNull().default(true),
    position: position(),
    ...timestamps(),
  },
  (table) => [
    index("menus_organization_id_idx").on(table.organizationId),
    // Sert à la fois la clé étrangère composite et le tri (parent + tenant, puis position).
    index("menus_restaurant_position_idx").on(
      table.restaurantId,
      table.organizationId,
      table.position,
    ),
    // Cible des clés étrangères composites des catégories.
    unique("menus_id_organization_uq").on(table.id, table.organizationId),
    foreignKey({
      name: "menus_restaurant_fk",
      columns: [table.restaurantId, table.organizationId],
      foreignColumns: [restaurants.id, restaurants.organizationId],
    }).onDelete("cascade"),
  ],
);

export const categories = mysqlTable(
  "categories",
  {
    id: id(),
    organizationId: organizationId(),
    menuId: varchar("menu_id", { length: 36 }).notNull(),
    name: json("name").$type<LocalizedText>().notNull(),
    description: json("description").$type<LocalizedText>(),
    position: position(),
    ...timestamps(),
  },
  (table) => [
    index("categories_organization_id_idx").on(table.organizationId),
    index("categories_menu_position_idx").on(table.menuId, table.organizationId, table.position),
    unique("categories_id_organization_uq").on(table.id, table.organizationId),
    foreignKey({
      name: "categories_menu_fk",
      columns: [table.menuId, table.organizationId],
      foreignColumns: [menus.id, menus.organizationId],
    }).onDelete("cascade"),
  ],
);

export const dishes = mysqlTable(
  "dishes",
  {
    id: id(),
    organizationId: organizationId(),
    categoryId: varchar("category_id", { length: 36 }).notNull(),
    name: json("name").$type<LocalizedText>().notNull(),
    description: json("description").$type<LocalizedText>(),
    /**
     * Prix en centimes (entier, jamais de flottant), dans la devise du restaurant
     * (restaurants.currency). 4500 = 45,00 MAD.
     */
    priceCents: int("price_cents", { unsigned: true }).notNull(),
    /** Un plat indisponible reste affiché mais marqué « épuisé » sur le menu public. */
    isAvailable: boolean("is_available").notNull().default(true),
    position: position(),
    /** Clé de la photo dans le StorageDriver ({organizationId}/{restaurantId}/...). */
    imageKey: varchar("image_key", { length: 512 }),
    ...timestamps(),
  },
  (table) => [
    index("dishes_organization_id_idx").on(table.organizationId),
    index("dishes_category_position_idx").on(
      table.categoryId,
      table.organizationId,
      table.position,
    ),
    foreignKey({
      name: "dishes_category_fk",
      columns: [table.categoryId, table.organizationId],
      foreignColumns: [categories.id, categories.organizationId],
    }).onDelete("cascade"),
  ],
);

export type Menu = typeof menus.$inferSelect;
export type NewMenu = typeof menus.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Dish = typeof dishes.$inferSelect;
export type NewDish = typeof dishes.$inferInsert;
