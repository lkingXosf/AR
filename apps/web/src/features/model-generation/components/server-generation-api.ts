import {
  acceptGeneratedModel,
  getModelGeneration,
  retryModelGeneration,
  startModelGeneration,
} from "../actions";
import type { ModelGenerationApi } from "../types";

/** ModelGenerationApi branchée sur les server actions (données réelles) pour UN restaurant. */
export function createServerGenerationApi({
  orgSlug,
  restaurantId,
}: {
  orgSlug: string;
  restaurantId: string;
}): ModelGenerationApi {
  return {
    async start({ dishId, photos, realWidthCm }) {
      const form = new FormData();
      form.set("restaurantId", restaurantId);
      form.set("dishId", dishId);
      if (realWidthCm !== null) form.set("realWidthCm", String(Math.round(realWidthCm)));
      for (const photo of photos) form.append("photos", photo);
      return startModelGeneration(orgSlug, form);
    },
    getStatus: (jobId) => getModelGeneration(orgSlug, { jobId }),
    retry: (jobId) => retryModelGeneration(orgSlug, { jobId }),
    async accept(jobId) {
      const result = await acceptGeneratedModel(orgSlug, { jobId });
      return result.ok ? { ok: true, data: undefined } : result;
    },
  };
}
