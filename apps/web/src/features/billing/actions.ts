"use server";

/**
 * Actions de facturation (owner). Facturation manuelle au lancement : un changement de formule
 * est DEMANDÉ ici, puis activé par le back-office (features/admin) ou par un webhook de paiement.
 */
import { z } from "zod";

import { auditTenant } from "@/lib/db/audit";
import { ok, type ActionResult, type CommonActionError } from "@/lib/actions";
import { tenantAction } from "@/lib/tenant-action";

import { PLAN_IDS } from "./plans";
import { setRequestedPlan } from "./repository";

const requestPlanSchema = z.object({ planId: z.enum(PLAN_IDS).nullable() });

/** Demande (ou annule, null) un changement de formule pour l'organisation. */
export async function requestPlanChange(
  orgSlug: string,
  input: unknown,
): Promise<ActionResult<void, CommonActionError>> {
  return tenantAction(
    orgSlug,
    "owner",
    requestPlanSchema,
    input,
    async (ctx, data): Promise<ActionResult<void, never>> => {
      await setRequestedPlan(ctx, data.planId);
      await auditTenant(ctx, {
        action: data.planId ? "billing.plan_change_requested" : "billing.plan_change_canceled",
        targetType: "plan",
        targetId: data.planId ?? undefined,
      });
      return ok();
    },
  ) as Promise<ActionResult<void, CommonActionError>>;
}
