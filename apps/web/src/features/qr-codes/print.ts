"use client";

import QRCode from "qrcode";

/**
 * Cartes QR imprimables, dessinées dans un <canvas> : le navigateur gère la typographie
 * (arabe compris, avec ses ligatures) et les polices de l'application, ce que pdf-lib
 * ne sait pas faire. Les cartes sont ensuite assemblées en PDF A4.
 */

export type QrCard = {
  url: string;
  restaurantName: string;
  /** "Table 5", ou null pour le QR code général. */
  label: string | null;
  title: string;
  subtitle: string;
};

const CARD_WIDTH = 1000;
const CARD_HEIGHT = 1300;

function cssColor(variable: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return value || fallback;
}

/** Dessine une carte QR et la renvoie en PNG. */
export async function renderQrCard(card: QrCard): Promise<Blob> {
  await document.fonts.ready;
  const fontFamily = getComputedStyle(document.body).fontFamily;
  // Variables posées par next/font sur <html> (--font-display est « inline » dans Tailwind).
  const rootStyle = getComputedStyle(document.documentElement);
  const displayFamily =
    [rootStyle.getPropertyValue("--font-fraunces"), rootStyle.getPropertyValue("--font-naskh")]
      .map((value) => value.trim())
      .filter(Boolean)
      .join(", ") || fontFamily;
  const primary = cssColor("--primary", "#c2552f");

  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d")!;
  ctx.direction = "inherit";
  ctx.textAlign = "center";

  // Fond et bandeau
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, CARD_WIDTH, 220);

  ctx.fillStyle = "#ffffff";
  ctx.font = `600 68px ${displayFamily}`;
  ctx.fillText(card.restaurantName, CARD_WIDTH / 2, 135, CARD_WIDTH - 120);

  // QR code (correction d'erreur élevée : reste lisible un peu abîmé ou sali)
  const qr = await QRCode.toCanvas(card.url, {
    errorCorrectionLevel: "H",
    margin: 1,
    width: 640,
    color: { dark: "#1c1917", light: "#ffffff" },
  });
  ctx.drawImage(qr, (CARD_WIDTH - 640) / 2, 290);

  ctx.fillStyle = "#1c1917";
  if (card.label) {
    ctx.font = `700 76px ${fontFamily}`;
    ctx.fillText(card.label, CARD_WIDTH / 2, 1040, CARD_WIDTH - 120);
  }
  ctx.font = `500 44px ${fontFamily}`;
  ctx.fillText(card.title, CARD_WIDTH / 2, card.label ? 1125 : 1060, CARD_WIDTH - 120);
  ctx.fillStyle = "#78716c";
  ctx.font = `400 30px ${fontFamily}`;
  ctx.fillText(card.subtitle, CARD_WIDTH / 2, card.label ? 1185 : 1120, CARD_WIDTH - 100);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png"),
  );
}

/** Assemble les cartes en PDF A4 portrait, 4 cartes par page avec traits de coupe. */
export async function buildQrPdf(cards: QrCard[]): Promise<Blob> {
  const { PDFDocument, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const [pageWidth, pageHeight] = [595.28, 841.89];
  const margin = 28;
  const columns = 2;
  const rows = 2;
  const cellWidth = (pageWidth - margin * 2) / columns;
  const cellHeight = (pageHeight - margin * 2) / rows;
  const cardWidth = Math.min(cellWidth - 24, ((cellHeight - 24) * CARD_WIDTH) / CARD_HEIGHT);
  const cardHeight = (cardWidth * CARD_HEIGHT) / CARD_WIDTH;

  for (let index = 0; index < cards.length; index += columns * rows) {
    const page = pdf.addPage([pageWidth, pageHeight]);
    const batch = cards.slice(index, index + columns * rows);

    for (const [position, card] of batch.entries()) {
      const png = await pdf.embedPng(await (await renderQrCard(card)).arrayBuffer());
      const column = position % columns;
      const row = Math.floor(position / columns);
      const x = margin + column * cellWidth + (cellWidth - cardWidth) / 2;
      const y = pageHeight - margin - (row + 1) * cellHeight + (cellHeight - cardHeight) / 2;
      page.drawImage(png, { x, y, width: cardWidth, height: cardHeight });
      page.drawRectangle({
        x,
        y,
        width: cardWidth,
        height: cardHeight,
        borderColor: rgb(0.8, 0.8, 0.8),
        borderWidth: 0.5,
        borderDashArray: [4, 4],
      });
    }
  }

  const bytes = await pdf.save();
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
