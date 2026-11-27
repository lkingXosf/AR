/**
 * Génération 3D depuis des photos (worker GPU TRELLIS.2, plateforme phase 5).
 * PROPOSITION de contrat : statuts mis à jour par le webhook /api/webhooks/gpu, suivis
 * par polling côté interface.
 */
export type GenerationStatus = "queued" | "processing" | "ready" | "failed";

export type GenerationJob = {
  id: string;
  dishId: string;
  /** Nombre de tentatives (relances comprises). */
  attempt: number;
  status: GenerationStatus;
  /** 0 à 100. */
  progress: number;
  /** Estimation du temps restant, en secondes (null si inconnue). */
  etaSeconds: number | null;
  photoUrls: string[];
  /** URL du .glb généré quand status = "ready". */
  glbUrl: string | null;
  realWidthCm: number | null;
  error: string | null;
};

export type GenerationApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

export type ModelGenerationApi = {
  start(input: {
    dishId: string;
    photos: File[];
    realWidthCm: number | null;
  }): Promise<GenerationApiResult<GenerationJob>>;
  getStatus(jobId: string): Promise<GenerationApiResult<GenerationJob>>;
  /** Relance avec les mêmes photos (nouvelle graine). */
  retry(jobId: string): Promise<GenerationApiResult<GenerationJob>>;
  /** Valide le modèle et l'associe au plat (crée la ligne dish_models). */
  accept(jobId: string): Promise<GenerationApiResult<void>>;
};
