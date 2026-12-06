import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signature des webhooks de paiement : en-tête `x-ar-signature: t=<timestamp>,v1=<hmac>`, où
 * hmac = HMAC-SHA256(secret, "<timestamp>.<corps brut>") en hexadécimal.
 * Le timestamp (secondes) limite le rejeu : 5 minutes de tolérance.
 */
export const SIGNATURE_HEADER = "x-ar-signature";
const TOLERANCE_SECONDS = 5 * 60;

export function signPayload(secret: string, body: string, timestamp: number): string {
  const hmac = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=${hmac}`;
}

/** true si la signature est valide, récente et correspond exactement au corps reçu. */
export function verifySignature(
  secret: string,
  body: string,
  header: string | null,
  nowSeconds = Math.floor(Date.now() / 1000),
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
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) return false;

  const expected = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest();
  const given = Buffer.from(received, "hex");
  // Comparaison en temps constant (pas de fuite par la durée de comparaison).
  return given.length === expected.length && timingSafeEqual(given, expected);
}
