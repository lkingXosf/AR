import { confirmMenuImport, startMenuImport } from "../actions";
import type { MenuImportApi, MenuImportJob } from "../types";

/** MenuImportApi branchée sur les server actions et la route de suivi (données réelles). */
export function createServerImportApi(orgSlug: string, restaurantId: string): MenuImportApi {
  return {
    async start({ source, files, url, translate }) {
      const form = new FormData();
      form.set("restaurantId", restaurantId);
      form.set("source", source);
      form.set("translate", String(translate));
      if (url) form.set("url", url);
      for (const file of files) form.append("files", file);
      return startMenuImport(orgSlug, form);
    },

    async getStatus(jobId) {
      const response = await fetch(
        `/api/menu-imports/${encodeURIComponent(jobId)}?org=${encodeURIComponent(orgSlug)}`,
        { cache: "no-store" },
      );
      if (!response.ok)
        return { ok: false, error: response.status === 401 ? "UNAUTHENTICATED" : "NOT_FOUND" };
      return { ok: true, data: (await response.json()) as MenuImportJob };
    },

    async confirm(jobId, menu, menuId) {
      // Un prix manquant est refusé par le serveur : l'écran de vérification l'impose avant.
      return confirmMenuImport(orgSlug, { importId: jobId, menuId: menuId ?? null, menu });
    },
  };
}
