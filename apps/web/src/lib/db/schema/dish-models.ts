import {
  foreignKey,
  index,
  int,
  mysqlTable,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/mysql-core";

import { organization } from "./auth";
import { dishes } from "./menu";
import { restaurants } from "./restaurants";

/**
 * Modèles 3D (.glb) d'un restaurant, affichés en réalité augmentée sur le menu public.
 *
 * Isolation (docs/security.md) : organization_id NOT NULL indexé, clé étrangère COMPOSITE
 * (restaurant_id, organization_id) vers le restaurant. Le plat associé est vérifié par le
 * repository (même organisation ET même restaurant) avant toute association.
 */
export const dishModels = mysqlTable(
  "dish_models",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    organizationId: varchar("organization_id", { length: 36 })
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    restaurantId: varchar("restaurant_id", { length: 36 }).notNull(),
    /** Plat associé (un modèle par plat au plus) ; null = modèle importé, pas encore associé. */
    dishId: varchar("dish_id", { length: 36 }).references(() => dishes.id, {
      onDelete: "set null",
    }),
    /** Clé du .glb : {organizationId}/{restaurantId}/public/models/{uuid}.glb. */
    fileKey: varchar("file_key", { length: 512 }).notNull(),
    /** Nom du fichier envoyé (affichage uniquement). */
    fileName: varchar("file_name", { length: 191 }).notNull(),
    sizeBytes: int("size_bytes", { unsigned: true }).notNull(),
    /** Largeur réelle du plat en cm : affichage AR à l'échelle 1:1 (null = échelle du fichier). */
    realWidthCm: int("real_width_cm", { unsigned: true }),
    /** Origine : import manuel ou génération par le worker GPU (phase 5). */
    source: varchar("source", { length: 16 })
      .$type<"upload" | "generated">()
      .notNull()
      .default("upload"),
    createdAt: timestamp("created_at", { fsp: 3 }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { fsp: 3 })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("dish_models_organization_id_idx").on(table.organizationId),
    index("dish_models_restaurant_idx").on(table.restaurantId, table.organizationId),
    // Un plat n'a qu'un modèle (MySQL accepte plusieurs NULL dans un index unique).
    unique("dish_models_dish_uq").on(table.dishId),
    foreignKey({
      name: "dish_models_restaurant_fk",
      columns: [table.restaurantId, table.organizationId],
      foreignColumns: [restaurants.id, restaurants.organizationId],
    }).onDelete("cascade"),
  ],
);

export type DishModelRow = typeof dishModels.$inferSelect;
export type NewDishModelRow = typeof dishModels.$inferInsert;
