import type { MenuSourceContent } from "@/lib/ai";

/** Source « PDF » : Claude lit le PDF nativement (texte et rendu des pages). */
export function pdfsToContent(pdfs: Uint8Array[]): MenuSourceContent {
  return pdfs.flatMap((pdf, index) => [
    { type: "text" as const, text: `Document ${index + 1} :` },
    {
      type: "document" as const,
      source: {
        type: "base64" as const,
        media_type: "application/pdf" as const,
        data: Buffer.from(pdf).toString("base64"),
      },
    },
  ]);
}
