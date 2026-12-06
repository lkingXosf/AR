import { readSheet } from "read-excel-file/node";

import type { MenuSourceContent } from "@/lib/ai";

/** Nombre maximal de lignes envoyées à Claude (un menu dépasse rarement quelques centaines). */
const MAX_ROWS = 2000;

/** Une cellule en texte CSV (guillemets si besoin). */
function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Excel (.xlsx) : première feuille convertie en CSV. */
export async function xlsxToCsv(data: Uint8Array): Promise<string> {
  const rows = await readSheet(Buffer.from(data));
  return rows
    .slice(0, MAX_ROWS)
    .map((row) => row.map(csvCell).join(","))
    .join("\n");
}

/**
 * Source « tableur » : CSV tel quel, Excel converti en CSV (« Excel converti »), envoyé à
 * Claude comme texte avec la consigne de reconnaître les colonnes (catégorie, plat, prix...).
 */
export async function spreadsheetToContent(file: {
  name: string;
  data: Uint8Array;
}): Promise<MenuSourceContent> {
  const csv = file.name.toLowerCase().endsWith(".xlsx")
    ? await xlsxToCsv(file.data)
    : new TextDecoder("utf-8").decode(file.data).split("\n").slice(0, MAX_ROWS).join("\n");
  return [
    {
      type: "text",
      text: `Tableur de la carte (CSV, une ligne par plat ; identifie toi-même les colonnes : catégorie, nom, description, prix) :\n\n${csv}`,
    },
  ];
}
