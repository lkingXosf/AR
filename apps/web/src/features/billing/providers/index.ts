import { getServerEnv } from "@/lib/env";

import { manualProvider } from "./manual";
import type { PaymentProvider } from "./types";

/**
 * Fournisseur de paiement configuré (PAYMENT_PROVIDER). Pour en ajouter un : un adaptateur qui
 * vérifie SES webhooks et les traduit en SubscriptionEvent, puis une valeur dans env.ts.
 */
export function getPaymentProvider(): PaymentProvider {
  switch (getServerEnv().PAYMENT_PROVIDER) {
    case "manual":
      return manualProvider;
  }
}

export type { PaymentProvider, SubscriptionEvent } from "./types";
