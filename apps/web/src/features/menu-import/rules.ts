import type { FieldConfidence, ImportSource } from "./types";

/**
 * Règles côté client par source (retour immédiat). Le serveur revalide tout, et protège
 * l'import par URL contre le SSRF (tâche plateforme) : ne jamais s'y fier seul.
 */
export const IMPORT_FILE_MAX_BYTES = 10 * 1024 * 1024;
/** Total d’un envoi (limite des server actions : 16 Mo, voir next.config.ts). */
export const IMPORT_TOTAL_MAX_BYTES = 15 * 1024 * 1024;

export const SOURCE_RULES: Record<
  ImportSource,
  { maxFiles: number; mimeTypes: string[]; extensions: string[] }
> = {
  image: {
    maxFiles: 10,
    mimeTypes: ["image/jpeg", "image/png", "image/webp"],
    extensions: [".jpg", ".jpeg", ".png", ".webp"],
  },
  pdf: { maxFiles: 3, mimeTypes: ["application/pdf"], extensions: [".pdf"] },
  spreadsheet: {
    maxFiles: 1,
    mimeTypes: [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "text/csv",
      "application/vnd.ms-excel",
    ],
    extensions: [".xlsx", ".csv"],
  },
  url: { maxFiles: 0, mimeTypes: [], extensions: [] },
};

export type FileProblem =
  | { key: "tooManyFiles" }
  | { key: "fileInvalid"; name: string }
  | { key: "fileTooLarge"; name: string };

/** Premier problème trouvé dans la sélection de fichiers, ou null si tout est valide. */
export function validateImportFiles(
  source: ImportSource,
  files: { name: string; type: string; size: number }[],
): FileProblem | null {
  const rules = SOURCE_RULES[source];
  if (files.length === 0 || files.length > rules.maxFiles) return { key: "tooManyFiles" };
  for (const file of files) {
    const name = file.name.toLowerCase();
    const typeOk =
      rules.mimeTypes.includes(file.type) || rules.extensions.some((ext) => name.endsWith(ext));
    if (!typeOk) return { key: "fileInvalid", name: file.name };
    if (file.size > IMPORT_FILE_MAX_BYTES) return { key: "fileTooLarge", name: file.name };
  }
  return null;
}

/** Adresse web http(s) bien formée (le contrôle SSRF reste côté serveur). */
export function isWebUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".");
  } catch {
    return false;
  }
}

/** Seuil sous lequel un champ extrait est signalé « à vérifier ». */
export const CONFIDENCE_THRESHOLD = 0.7;

export function doubtfulFields(
  confidence: FieldConfidence,
  price: number | null,
): (keyof FieldConfidence)[] {
  const fields = (Object.keys(confidence) as (keyof FieldConfidence)[]).filter(
    (field) => confidence[field] < CONFIDENCE_THRESHOLD,
  );
  if (price === null && !fields.includes("price")) fields.push("price");
  return fields;
}
