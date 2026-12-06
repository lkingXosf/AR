/** Ligne menu_imports -> MenuImportJob envoyé au navigateur (serveur uniquement). */
import type { MenuImportRow } from "@/lib/db/schema";
import { getStorage } from "@/lib/storage";

import type { ExtractedMenu, ImportPage, MenuImportJob } from "./types";

function pageKind(name: string): ImportPage["kind"] {
  if (/\.(jpe?g|png|webp)$/i.test(name)) return "image";
  if (/\.pdf$/i.test(name)) return "pdf";
  return "other";
}

export function toImportJob(row: MenuImportRow): MenuImportJob {
  const storage = getStorage();
  return {
    id: row.id,
    source: row.source,
    status: row.status,
    progress: row.progress,
    // /api/files : fichiers privés, servis aux seuls membres de l'organisation.
    pages: row.fileKeys.map((key) => {
      const name = key.slice(key.lastIndexOf("/") + 1);
      return { name, url: storage.getUrl(key), kind: pageKind(name) };
    }),
    sourceUrl: row.sourceUrl,
    result: (row.result as ExtractedMenu | null) ?? null,
    error: row.error,
  };
}
