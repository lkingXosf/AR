import type { ModelsApi } from "../types";

const delay = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Implémentation FICTIVE : le fichier reste dans le navigateur (URL blob:).
 * TODO(ar-viewer) : brancher sur l'upload .glb via le stockage et la table dish_models (plateforme).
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
