import {
  foreignKey,
  index,
  int,
  json,
  mysqlTable,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

import { organization } from "./auth";
import { dishModels } from "./dish-models";
import { dishes } from "./menu";
import { restaurants } from "./restaurants";

export const GENERATION_STATUSES = ["queued", "processing", "ready", "failed"] as const;
export type GenerationStatusValue = (typeof GENERATION_STATUSES)[number];

/**
 * Générations de modèles 3D par le worker GPU (TRELLIS.2, phase 5) : photos du plat →
 * .glb. Statut et progression mis à jour par le webhook signé /api/webhooks/gpu, suivis par
 * polling côté interface ; le modèle n'est ajouté au restaurant (dish_models) qu'après
 * validation par un manager.
 *
 * Isolation : organization_id NOT NULL indexé, clé étrangère composite vers le restaurant ;
 * le plat est vérifié par le repository (même organisation ET même restaurant).
 * Fichiers PRIVÉS : {organizationId}/{restaurantId}/generation/{jobId}/...
 */
export const modelGenerationJobs = mysqlTable(
  "model_generation_jobs",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    organizationId: varchar("organization_id", { length: 36 })
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    restaurantId: varchar("restaurant_id", { length: 36 }).notNull(),
    dishId: varchar("dish_id", { length: 36 })
      .notNull()
      .references(() => dishes.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 16 })
      .$type<GenerationStatusValue>()
      .notNull()
      .default("queued"),
    /** Tentative en cours (1, puis +1 à chaque relance) : les événements d'une ancienne
     * tentative sont ignorés. */
    attempt: int("attempt", { unsigned: true }).notNull().default(1),
    /** Graine de la tentative en cours (nouvelle graine à chaque relance). */
    seed: int("seed", { unsigned: true }).notNull(),
    /** 0 à 100. */
    progress: int("progress", { unsigned: true }).notNull().default(0),
    /** Temps restant estimé par le worker, en secondes. */
    etaSeconds: int("eta_seconds", { unsigned: true }),
    /** Photos normalisées (WebP), dans l'ordre d'envoi. */
    photoKeys: json("photo_keys").$type<string[]>().notNull(),
    realWidthCm: int("real_width_cm", { unsigned: true }),
    /** .glb produit (privé tant qu'il n'est pas validé). */
    resultKey: varchar("result_key", { length: 512 }),
    resultSizeBytes: int("result_size_bytes", { unsigned: true }),
    /** Code d'erreur stable (GPU_UNAVAILABLE, DISPATCH_FAILED, TIMEOUT, WORKER_ERROR...). */
    error: varchar("error", { length: 64 }),
    /** Modèle créé à la validation. */
    modelId: varchar("model_id", { length: 36 }).references(() => dishModels.id, {
      onDelete: "set null",
    }),
    createdBy: varchar("created_by", { length: 36 }).notNull(),
    createdAt: timestamp("created_at", { fsp: 3 }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { fsp: 3 })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("model_generation_jobs_organization_id_idx").on(table.organizationId),
    index("model_generation_jobs_restaurant_idx").on(table.restaurantId, table.organizationId),
    foreignKey({
      name: "model_generation_jobs_restaurant_fk",
      columns: [table.restaurantId, table.organizationId],
      foreignColumns: [restaurants.id, restaurants.organizationId],
    }).onDelete("cascade"),
  ],
);

export type ModelGenerationJobRow = typeof modelGenerationJobs.$inferSelect;
