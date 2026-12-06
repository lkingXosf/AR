import { z } from "zod";

/**
 * Événement d'abonnement NORMALISÉ, indépendant du fournisseur de paiement : chaque adaptateur
 * (providers/*.ts) traduit ses propres webhooks vers cette forme, après vérification.
 */
export const subscriptionEventSchema = z.object({
  /** Identifiant unique de l'événement chez le fournisseur (idempotence). */
  id: z.string().min(1).max(191),
  type: z.enum([
    "subscription.activated",
    "subscription.renewed",
    "subscription.past_due",
    "subscription.canceled",
  ]),
  organizationId: z.string().min(1).max(36),
  planId: z.enum(["free", "pro", "business"]).optional(),
  /** Fin de la période payée (ISO). */
  currentPeriodEnd: z.iso.datetime().optional(),
  /** Identifiant de l'abonnement chez le fournisseur. */
  providerRef: z.string().max(191).optional(),
});

export type SubscriptionEvent = z.infer<typeof subscriptionEventSchema>;

export type WebhookVerification =
  { ok: true; event: SubscriptionEvent } | { ok: false; status: 400 | 401 | 503 };

/** Adaptateur d'un fournisseur de paiement. */
export interface PaymentProvider {
  readonly id: string;
  /** Vérifie la signature du webhook puis le traduit en événement normalisé. */
  verifyWebhook(rawBody: string, headers: Headers): Promise<WebhookVerification>;
}
