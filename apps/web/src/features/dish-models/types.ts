/**
 * Modèles 3D d'un restaurant (table dish_models, phase 2 côté plateforme).
 * Contrat de la page « Modèles 3D » (lu par queries.ts, écrit par actions.ts).
 */
export type DishModelRecord = {
  id: string;
  fileName: string;
  /** URL du .glb (servie par /api/files après contrôle d'accès). */
  glbUrl: string;
  sizeBytes: number;
  /** Largeur réelle du plat en cm (échelle 1:1 en AR). */
  realWidthCm: number | null;
  /** Plat associé (un modèle par plat au plus). */
  dishId: string | null;
};

export type DishOption = { id: string; name: string };

export type ModelsApiResult<T = void> =
  (T extends void ? { ok: true } : { ok: true; data: T }) | { ok: false; error: string };

/** Opérations de la page « Modèles 3D » ; implémentation fictive en attendant la plateforme. */
export type ModelsApi = {
  upload(file: File): Promise<ModelsApiResult<DishModelRecord>>;
  update(
    modelId: string,
    input: { realWidthCm?: number | null; dishId?: string | null },
  ): Promise<ModelsApiResult>;
  remove(modelId: string): Promise<ModelsApiResult>;
};
