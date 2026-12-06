import type { GenerationJob, ModelGenerationApi } from "../types";

/**
 * Implémentation FICTIVE : simule la file d'attente puis le calcul GPU, et renvoie le modèle
 * de démonstration. TODO(model-generation) : brancher sur les actions de la plateforme
 * (upload des photos, appel de l'endpoint Serverless, statut mis à jour par webhook).
 */
type MockJob = GenerationJob & { startedAt: number };

const QUEUE_MS = 2000;
const PROCESS_MS = 7000;
const jobs = new Map<string, MockJob>();
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

function snapshot(job: MockJob): GenerationJob {
  const elapsed = Date.now() - job.startedAt;
  const base: GenerationJob = {
    id: job.id,
    dishId: job.dishId,
    attempt: job.attempt,
    photoUrls: job.photoUrls,
    realWidthCm: job.realWidthCm,
    error: null,
    accepted: false,
    glbUrl: null,
    status: "queued",
    progress: 0,
    etaSeconds: Math.round((QUEUE_MS + PROCESS_MS) / 1000),
  };
  if (elapsed < QUEUE_MS) return base;
  if (elapsed < QUEUE_MS + PROCESS_MS) {
    const ratio = (elapsed - QUEUE_MS) / PROCESS_MS;
    return {
      ...base,
      status: "processing",
      progress: Math.round(ratio * 100),
      // Les vraies générations durent quelques minutes : on affiche une estimation en minutes.
      etaSeconds: Math.max(60, Math.round((1 - ratio) * 240)),
    };
  }
  return { ...base, status: "ready", progress: 100, etaSeconds: null, glbUrl: "/demo/avocado.glb" };
}

export function createMockGenerationApi(): ModelGenerationApi {
  return {
    async start({ dishId, photos, realWidthCm }) {
      await delay(600);
      const job: MockJob = {
        id: crypto.randomUUID(),
        dishId,
        attempt: 1,
        status: "queued",
        progress: 0,
        etaSeconds: null,
        photoUrls: photos.map((photo) => URL.createObjectURL(photo)),
        glbUrl: null,
        realWidthCm,
        error: null,
        accepted: false,
        startedAt: Date.now(),
      };
      jobs.set(job.id, job);
      return { ok: true, data: snapshot(job) };
    },
    async getStatus(jobId) {
      await delay(150);
      const job = jobs.get(jobId);
      return job ? { ok: true, data: snapshot(job) } : { ok: false, error: "NOT_FOUND" };
    },
    async retry(jobId) {
      await delay(400);
      const job = jobs.get(jobId);
      if (!job) return { ok: false, error: "NOT_FOUND" };
      job.attempt += 1;
      job.startedAt = Date.now();
      return { ok: true, data: snapshot(job) };
    },
    async accept(jobId) {
      await delay(400);
      return jobs.has(jobId) ? { ok: true, data: undefined } : { ok: false, error: "NOT_FOUND" };
    },
  };
}
