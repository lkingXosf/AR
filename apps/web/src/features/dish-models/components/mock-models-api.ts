import type { ModelsApi } from "../types";

const delay = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Implémentation FICTIVE : le fichier reste dans le navigateur (URL blob:).
 * Utilisée par la démo (/demo/models) ; les données réelles passent par server-models-api.ts.
 */
export function createMockModelsApi(): ModelsApi {
  return {
    async upload(file) {
      await delay(600);
      return {
        ok: true,
        data: {
          id: crypto.randomUUID(),
          fileName: file.name,
          glbUrl: URL.createObjectURL(file),
          sizeBytes: file.size,
          realWidthCm: null,
          dishId: null,
        },
      };
    },
    async update() {
      await delay();
      return { ok: true };
    },
    async remove() {
      await delay();
      return { ok: true };
    },
  };
}
