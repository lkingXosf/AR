import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signature HMAC-SHA256 des webhooks entrants (paiements, worker GPU), serveur uniquement.
 * En-tête : `t=<timestamp en secondes>,v1=<hmac hex>`, avec
 *   hmac = HMAC-SHA256(secret, "<timestamp>." + <contexte>. + <corps brut>)
 * Le contexte (facultatif) lie la signature à une donnée hors du corps (ex. l'id d'un job
 * transmis en en-tête avec un corps binaire). Tolérance de 5 minutes contre le rejeu.
 */
const TOLERANCE_SECONDS = 5 * 60;

type Body = string | Uint8Array;

function hmac(secret: string, timestamp: number, body: Body, context?: string): Buffer {
  const mac = createHmac("sha256", secret).update(`${timestamp}.`);
  if (context !== undefined) mac.update(`${context}.`);
  return mac.update(body).digest();
}

export function signWebhook(secret: string, body: Body, timestamp: number, context?: string) {
  return `t=${timestamp},v1=${hmac(secret, timestamp, body, context).toString("hex")}`;
}

/** true si la signature est valide, récente et correspond exactement au corps reçu. */
export function verifyWebhookSignature(
  secret: string,
  body: Body,
  header: string | null,
  options: { context?: string; nowSeconds?: number } = {},
): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((part) => {
      const index = part.indexOf("=");
      return [part.slice(0, index).trim(), part.slice(index + 1).trim()];
    }),
  );
  const timestamp = Number(parts.t);
  const received = parts.v1;
  if (!Number.isInteger(timestamp) || !received || !/^[0-9a-f]{64}$/i.test(received)) return false;
  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > TOLERANCE_SECONDS) return false;

  const expected = hmac(secret, timestamp, body, options.context);
  const given = Buffer.from(received, "hex");
  // Comparaison en temps constant (pas de fuite par la durée de comparaison).
  return given.length === expected.length && timingSafeEqual(given, expected);
}
