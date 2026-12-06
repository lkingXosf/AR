/**
 * Traitement des webhooks de paiement (route /api/webhooks/payments), serveur uniquement :
 * signature vérifiée par l'adaptateur du fournisseur → idempotence → mise à jour de
 * l'abonnement → journal d'audit. L'organisation vient de l'événement SIGNÉ, jamais d'une
 * entrée non authentifiée.
 */
import { auditPlatform } from "@/lib/db/audit";

import { getPaymentProvider } from "./providers";
import { markWebhookProcessed, organizationExists, upsertSubscription } from "./repository";

export async function handlePaymentWebhook(rawBody: string, headers: Headers): Promise<number> {
  const provider = getPaymentProvider();
  const verification = await provider.verifyWebhook(rawBody, headers);
  if (!verification.ok) return verification.status;
  const { event } = verification;

  if (!(await organizationExists(event.organizationId))) return 400;
  // Déjà appliqué (le fournisseur renvoie les webhooks en cas de doute) : succès sans effet.
  if (!(await markWebhookProcessed(event.id, provider.id, event.type))) return 200;

  const periodEnd = event.currentPeriodEnd ? new Date(event.currentPeriodEnd) : undefined;
  switch (event.type) {
    case "subscription.activated":
    case "subscription.renewed":
      await upsertSubscription(event.organizationId, {
        ...(event.planId && { planId: event.planId }),
        status: "active",
        ...(periodEnd && { currentPeriodEnd: periodEnd }),
        provider: provider.id,
        ...(event.providerRef && { providerRef: event.providerRef }),
        requestedPlanId: null,
      });
      break;
    case "subscription.past_due":
      await upsertSubscription(event.organizationId, { status: "past_due" });
      break;
    case "subscription.canceled":
      await upsertSubscription(event.organizationId, { status: "canceled" });
      break;
  }

  await auditPlatform({ userId: null }, event.organizationId, {
    action: `billing.webhook.${event.type}`,
    targetType: "subscription",
    targetId: event.providerRef,
    metadata: { eventId: event.id, provider: provider.id, planId: event.planId ?? null },
  });
  return 200;
}
