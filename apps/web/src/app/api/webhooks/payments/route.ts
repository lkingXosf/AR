import { handlePaymentWebhook } from "@/features/billing";

/**
 * Webhooks du fournisseur de paiement (POST, sans session). La signature est vérifiée sur le
 * corps BRUT (avant tout parsing) par l'adaptateur configuré (PAYMENT_PROVIDER).
 * 200 : appliqué ou déjà appliqué ; 400 : événement invalide ; 401 : signature invalide ;
 * 503 : aucun secret configuré.
 */
const MAX_BODY_BYTES = 64 * 1024;

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return new Response(null, { status: 413 });
  const status = await handlePaymentWebhook(raw, request.headers);
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}
