/**
 * Webhook du worker GPU (route /api/webhooks/gpu), serveur uniquement. Aucune session :
 * seule la signature HMAC (GPU_WEBHOOK_SECRET, en-tête x-ar-signature) fait foi.
 *
 *  - JSON (application/json) : progression ou échec d'une tentative ; signature sur le corps.
 *  - Résultat (model/gltf-binary) : le .glb brut, avec les en-têtes x-ar-job-id et
 *    x-ar-attempt ; la signature couvre "<jobId>.<attempt>." + les octets du fichier.
 *
 * Un événement ne s'applique qu'à la tentative EN COURS d'une génération encore active
 * (409 sinon : le worker peut abandonner). L'organisation vient de la génération enregistrée,
 * jamais de la requête.
 */
import { checkGlbHeader, GLB_MAX_BYTES } from "@/features/ar-viewer";
import { getServerEnv } from "@/lib/env";
import { getStorage, scopeStorageKey } from "@/lib/storage";
import { verifyWebhookSignature } from "@/lib/webhooks/signature";

import { applyWorkerUpdate, getJobForWorker } from "./repository";
import { workerEventSchema } from "./schemas";

export const GPU_SIGNATURE_HEADER = "x-ar-signature";
const MAX_JSON_BYTES = 16 * 1024;

export async function handleGpuWebhook(request: Request): Promise<number> {
  const secret = getServerEnv().GPU_WEBHOOK_SECRET;
  if (!secret) return 503;
  const signature = request.headers.get(GPU_SIGNATURE_HEADER);
  const declared = Number(request.headers.get("content-length") ?? NaN);
  const type = (request.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();

  if (type === "model/gltf-binary") {
    if (!Number.isFinite(declared) || declared > GLB_MAX_BYTES) return 413;
    const jobId = request.headers.get("x-ar-job-id") ?? "";
    const attempt = Number(request.headers.get("x-ar-attempt"));
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.byteLength > GLB_MAX_BYTES) return 413;
    if (!verifyWebhookSignature(secret, bytes, signature, { context: `${jobId}.${attempt}` })) {
      return 401;
    }
    return storeResult(jobId, attempt, bytes);
  }

  if (type !== "application/json") return 415;
  if (Number.isFinite(declared) && declared > MAX_JSON_BYTES) return 413;
  const body = await request.text();
  if (body.length > MAX_JSON_BYTES) return 413;
  if (!verifyWebhookSignature(secret, body, signature)) return 401;
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return 400;
  }
  const parsed = workerEventSchema.safeParse(json);
  if (!parsed.success) return 400;
  const event = parsed.data;
  if (!(await getJobForWorker(event.jobId))) return 404;

  const applied = await applyWorkerUpdate(
    event.jobId,
    event.attempt,
    event.status === "failed"
      ? { status: "failed", error: event.error ?? "WORKER_ERROR", etaSeconds: null }
      : {
          status: "processing",
          ...(event.progress !== undefined && { progress: Math.min(event.progress, 99) }),
          ...(event.etaSeconds !== undefined && { etaSeconds: event.etaSeconds }),
        },
  );
  return applied ? 200 : 409;
}

async function storeResult(jobId: string, attempt: number, bytes: Uint8Array): Promise<number> {
  if (!Number.isInteger(attempt) || attempt < 1) return 400;
  const check = checkGlbHeader(bytes.slice(0, 12).buffer, bytes.byteLength);
  if (!check.ok) return 400;
  const job = await getJobForWorker(jobId);
  if (!job) return 404;
  if (job.attempt !== attempt || (job.status !== "queued" && job.status !== "processing")) {
    return 409;
  }

  // Résultat PRIVÉ (lisible par les membres) jusqu'à la validation par un manager.
  const key = scopeStorageKey(
    job.organizationId,
    `${job.restaurantId}/generation/${job.id}/result-${attempt}.glb`,
  );
  const storage = getStorage();
  await storage.put(key, bytes, { contentType: "model/gltf-binary" });
  const applied = await applyWorkerUpdate(jobId, attempt, {
    status: "ready",
    progress: 100,
    etaSeconds: null,
    resultKey: key,
    resultSizeBytes: bytes.byteLength,
    error: null,
  });
  if (!applied) {
    await storage.delete(key).catch(() => undefined);
    return 409;
  }
  return 200;
}
