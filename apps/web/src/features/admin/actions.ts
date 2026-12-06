"use server";

/**
 * Server actions du back-office.
 * RÈGLE : chaque action exportée commence par `await requireSuperAdmin()` (src/lib/db/tenant.ts),
 * AVANT toute validation ou accès au repository. Le layout /admin ne protège pas les actions :
 * une server action est appelable directement par POST. Vérifié par tests/admin-access.test.ts.
 * Chaque changement est inscrit au journal d'audit (auteur = super_admin).
 */
import { z } from "zod";

import { fail, ok, type ActionResult, type CommonActionError } from "@/lib/actions";
import { PLAN_IDS } from "@/lib/billing/plans";
import { auditPlatform } from "@/lib/db/audit";
import { requireSession, requireSuperAdmin } from "@/lib/db/tenant";

import { organizationExists, writeSubscription } from "./repository";

type AdminActionResult = ActionResult<void, CommonActionError>;

const setPlanSchema = z.object({
  organizationId: z.string().min(1).max(36),
  planId: z.enum(PLAN_IDS),
});
const setStatusSchema = z.object({
  organizationId: z.string().min(1).max(36),
  status: z.enum(["active", "canceled"]),
});

/** Change la formule d'une organisation (activation manuelle ; efface la demande en attente). */
export async function setOrganizationPlan(input: unknown): Promise<AdminActionResult> {
  await requireSuperAdmin();
  const parsed = setPlanSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT");
  const { organizationId, planId } = parsed.data;
  if (!(await organizationExists(organizationId))) return fail("NOT_FOUND");

  await writeSubscription(organizationId, { planId, status: "active", requestedPlanId: null });
  await auditPlatform({ userId: (await requireSession()).userId }, organizationId, {
    action: "admin.subscription.plan_set",
    targetType: "plan",
    targetId: planId,
  });
  return ok();
}

/** Active ou suspend l'abonnement d'une organisation (facturation manuelle). */
export async function setSubscriptionStatus(input: unknown): Promise<AdminActionResult> {
  await requireSuperAdmin();
  const parsed = setStatusSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT");
  const { organizationId, status } = parsed.data;
  if (!(await organizationExists(organizationId))) return fail("NOT_FOUND");

  await writeSubscription(organizationId, { status });
  await auditPlatform({ userId: (await requireSession()).userId }, organizationId, {
    action: status === "active" ? "admin.subscription.activated" : "admin.subscription.suspended",
    targetType: "subscription",
  });
  return ok();
}
