/**
 * Envoi d'une tentative au worker GPU (serveur uniquement, lancé après la réponse par
 * after()). Le worker rend compte par le webhook signé ; si l'appel échoue sans qu'un
 * résultat soit arrivé, la tentative est marquée échouée avec un code stable.
 */
import type { TenantContext } from "@/lib/db/tenant";
import { getStorage } from "@/lib/storage";

import { dispatchGeneration, GpuDispatchError } from "./gpu-client";
import { getJob, updateActiveAttempt } from "./repository";

export async function runGeneration(
  ctx: TenantContext,
  jobId: string,
  attempt: number,
): Promise<void> {
  try {
    const job = await getJob(ctx, jobId);
    if (job.attempt !== attempt) return;
    const storage = getStorage();
    const photos = await Promise.all(job.photoKeys.map((key) => storage.get(key)));
    if (photos.some((photo) => photo === null)) {
      await updateActiveAttempt(ctx, jobId, attempt, { status: "failed", error: "PHOTOS_MISSING" });
      return;
    }
    await dispatchGeneration({
      jobId,
      attempt,
      seed: job.seed,
      realWidthCm: job.realWidthCm,
      photos: photos.map((photo) => ({
        mediaType: "image/webp",
        data: Buffer.from(photo!).toString("base64"),
      })),
    });
    // Le worker a terminé : si aucun résultat n'est arrivé par le webhook, c'est un échec.
    await updateActiveAttempt(ctx, jobId, attempt, { status: "failed", error: "NO_RESULT" });
  } catch (error) {
    const code = error instanceof GpuDispatchError ? error.code : "UNKNOWN";
    if (!(error instanceof GpuDispatchError)) {
      console.error("[model-generation] échec de l'envoi au worker", { jobId, attempt });
    }
    await updateActiveAttempt(ctx, jobId, attempt, { status: "failed", error: code }).catch(
      () => undefined,
    );
  }
}
