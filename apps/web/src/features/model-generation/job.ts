import { getStorage } from "@/lib/storage";

import type { JobRow } from "./repository";
import type { GenerationJob } from "./types";

/** Sans nouvelles du worker depuis ce délai, une génération active est déclarée échouée. */
export const STALE_JOB_MS = 25 * 60_000;

export function isStale(job: JobRow, now = Date.now()): boolean {
  return (
    (job.status === "queued" || job.status === "processing") &&
    now - job.updatedAt.getTime() > STALE_JOB_MS
  );
}

/** Ligne → contrat de l'interface (URL /api/files réservées aux membres de l'organisation). */
export function toGenerationJob(job: JobRow): GenerationJob {
  const storage = getStorage();
  return {
    id: job.id,
    dishId: job.dishId,
    attempt: job.attempt,
    status: job.status,
    progress: job.progress,
    etaSeconds: job.etaSeconds,
    photoUrls: job.photoKeys.map((key) => storage.getUrl(key)),
    glbUrl: job.status === "ready" && job.resultKey ? storage.getUrl(job.resultKey) : null,
    realWidthCm: job.realWidthCm,
    error: job.error,
    accepted: job.modelId !== null,
  };
}

/** Graine aléatoire (entier positif sur 31 bits). */
export function newSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! & 0x7fffffff;
}
