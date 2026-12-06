import { handleGpuWebhook } from "@/features/model-generation";

/**
 * Événements du worker GPU (progression, échec, .glb produit), signés avec
 * GPU_WEBHOOK_SECRET. Voir features/model-generation/webhooks.ts.
 */
export async function POST(request: Request) {
  const status = await handleGpuWebhook(request);
  return new Response(null, { status: status === 200 ? 204 : status });
}
