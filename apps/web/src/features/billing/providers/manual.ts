import { getServerEnv } from "@/lib/env";

import { SIGNATURE_HEADER, verifySignature } from "./signature";
import { subscriptionEventSchema, type PaymentProvider } from "./types";

/**
 * Facturation MANUELLE (lancement) : pas de paiement en ligne. Les abonnements sont activés
 * par le back-office ; ce webhook permet en plus à un outil externe de confiance (lien de
 * paiement, automatisation, script interne) d'envoyer des événements déjà normalisés, signés
 * avec PAYMENT_WEBHOOK_SECRET (voir providers/signature.ts).
 */
export const manualProvider: PaymentProvider = {
  id: "manual",
  async verifyWebhook(rawBody, headers) {
    const secret = getServerEnv().PAYMENT_WEBHOOK_SECRET;
    // Sans secret configuré, aucun webhook n'est accepté.
    if (!secret) return { ok: false, status: 503 };
    if (!verifySignature(secret, rawBody, headers.get(SIGNATURE_HEADER))) {
      return { ok: false, status: 401 };
    }
    let json: unknown;
    try {
      json = JSON.parse(rawBody);
    } catch {
      return { ok: false, status: 400 };
    }
    const parsed = subscriptionEventSchema.safeParse(json);
    return parsed.success ? { ok: true, event: parsed.data } : { ok: false, status: 400 };
  },
};
