import { deleteDishModel, updateDishModel, uploadDishModel } from "../actions";
import type { ModelsApi } from "../types";

/** ModelsApi branchée sur les server actions du module (données réelles). */
export function createServerModelsApi(orgSlug: string, restaurantId: string): ModelsApi {
  return {
    async upload(file) {
      const form = new FormData();
      form.set("restaurantId", restaurantId);
      form.set("file", file);
      return uploadDishModel(orgSlug, form);
    },
    async update(modelId, input) {
      return updateDishModel(orgSlug, {
        modelId,
        ...input,
        ...(input.realWidthCm !== undefined && {
          realWidthCm: input.realWidthCm === null ? null : Math.round(input.realWidthCm),
        }),
      });
    },
    async remove(modelId) {
      return deleteDishModel(orgSlug, { modelId });
    },
  };
}
