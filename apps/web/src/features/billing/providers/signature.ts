import { signWebhook, verifyWebhookSignature } from "@/lib/webhooks/signature";

/**
 * Signature des webhooks de paiement : en-tête `x-ar-signature: t=<timestamp>,v1=<hmac>`, où
 * hmac = HMAC-SHA256(secret, "<timestamp>.<corps brut>") en hexadécimal (lib/webhooks).
 * Le timestamp (secondes) limite le rejeu : 5 minutes de tolérance.
 */
export const SIGNATURE_HEADER = "x-ar-signature";

export function signPayload(secret: string, body: string, timestamp: number): string {
  return signWebhook(secret, body, timestamp);
}

/** true si la signature est valide, récente et correspond exactement au corps reçu. */
export function verifySignature(
  secret: string,
  body: string,
  header: string | null,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  return verifyWebhookSignature(secret, body, header, { nowSeconds });
}
