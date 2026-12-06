/**
 * Appel du worker GPU (serveur uniquement). Deux modes (GPU_PROVIDER) :
 *  - "direct" : POST {GPU_ENDPOINT_URL}/generate, en-tête Authorization: Bearer GPU_API_KEY ;
 *  - "vast"   : routeur Vast.ai Serverless. POST GPU_ENDPOINT_URL (ex. https://run.vast.ai/route/)
 *               { endpoint, api_key, cost } → adresse d'un worker prêt, puis POST {url}/generate
 *               { auth_data, payload } (le PyWorker vérifie auth_data et ne transmet que payload).
 *
 * L'appel est SYNCHRONE côté worker (la requête reste ouverte pendant la génération, ce qui
 * permet à Vast.ai de mesurer la charge et de ne pas éteindre l'instance en plein calcul).
 * Progression et résultat arrivent séparément par le webhook signé /api/webhooks/gpu.
 * node:http(s) plutôt que fetch : undici coupe les réponses qui tardent plus de 5 minutes.
 */
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

import { getServerEnv } from "@/lib/env";

/** Durée maximale d'une génération côté worker (file d'attente comprise). */
export const GENERATION_TIMEOUT_MS = 20 * 60_000;
const ROUTE_TIMEOUT_MS = 60_000;

export type GpuPayload = {
  jobId: string;
  attempt: number;
  seed: number;
  realWidthCm: number | null;
  photos: { mediaType: "image/webp"; data: string }[];
};

export class GpuDispatchError extends Error {
  constructor(readonly code: "GPU_UNAVAILABLE" | "DISPATCH_FAILED" | "TIMEOUT" | "WORKER_ERROR") {
    super(code);
    this.name = "GpuDispatchError";
  }
}

export function isGpuConfigured(): boolean {
  const env = getServerEnv();
  if (!env.GPU_ENDPOINT_URL || !env.GPU_API_KEY || !env.GPU_WEBHOOK_SECRET) return false;
  return env.GPU_PROVIDER === "direct" || Boolean(env.GPU_VAST_ENDPOINT);
}

type JsonResponse = { status: number; body: unknown };

function postJson(
  url: string,
  body: unknown,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<JsonResponse> {
  const target = new URL(url);
  const send = target.protocol === "https:" ? httpsRequest : httpRequest;
  const data = Buffer.from(JSON.stringify(body));
  return new Promise((resolve, reject) => {
    const req = send(
      target,
      {
        method: "POST",
        headers: {
          ...headers,
          "content-type": "application/json",
          "content-length": String(data.byteLength),
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.byteLength;
          // Réponses courtes attendues (le .glb passe par le webhook) : 1 Mo max.
          if (size > 1024 * 1024) req.destroy(new GpuDispatchError("WORKER_ERROR"));
          else chunks.push(chunk);
        });
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let parsed: unknown = null;
          try {
            parsed = text ? JSON.parse(text) : null;
          } catch {
            parsed = null;
          }
          resolve({ status: res.statusCode ?? 0, body: parsed });
        });
        res.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(new GpuDispatchError("TIMEOUT")));
    req.on("error", (error) =>
      reject(error instanceof GpuDispatchError ? error : new GpuDispatchError("DISPATCH_FAILED")),
    );
    req.end(data);
  });
}

function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, "")}${path}`;
}

/** Adresse d'un worker Vast.ai prêt + données d'authentification à lui transmettre. */
async function routeVast(): Promise<{ url: string; authData: Record<string, unknown> }> {
  const env = getServerEnv();
  const routed = await postJson(
    env.GPU_ENDPOINT_URL!,
    { endpoint: env.GPU_VAST_ENDPOINT, api_key: env.GPU_API_KEY, cost: 1 },
    {},
    ROUTE_TIMEOUT_MS,
  );
  const body = routed.body as Record<string, unknown> | null;
  if (routed.status !== 200 || !body || typeof body.url !== "string" || !body.url) {
    // Aucun worker prêt (démarrage à froid en cours) ou endpoint inconnu.
    throw new GpuDispatchError("GPU_UNAVAILABLE");
  }
  return { url: body.url, authData: body };
}

/**
 * Envoie une génération au worker et attend la fin de son traitement. Lève GpuDispatchError
 * si le worker est injoignable, refuse la demande ou dépasse GENERATION_TIMEOUT_MS.
 */
export async function dispatchGeneration(payload: GpuPayload): Promise<void> {
  if (!isGpuConfigured()) throw new GpuDispatchError("GPU_UNAVAILABLE");
  const env = getServerEnv();

  let response: JsonResponse;
  if (env.GPU_PROVIDER === "vast") {
    const { url, authData } = await routeVast();
    response = await postJson(
      joinUrl(url, "/generate"),
      { auth_data: authData, payload },
      {},
      GENERATION_TIMEOUT_MS,
    );
  } else {
    response = await postJson(
      joinUrl(env.GPU_ENDPOINT_URL!, "/generate"),
      payload,
      { authorization: `Bearer ${env.GPU_API_KEY}` },
      GENERATION_TIMEOUT_MS,
    );
  }
  if (response.status === 429 || response.status === 503) {
    throw new GpuDispatchError("GPU_UNAVAILABLE");
  }
  if (response.status < 200 || response.status >= 300) throw new GpuDispatchError("WORKER_ERROR");
}
