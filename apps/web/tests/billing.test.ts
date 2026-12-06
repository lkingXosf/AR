/**
 * Facturation via les vraies actions et le vrai traitement des webhooks :
 * quotas de formule, webhook signé (idempotence, isolation), demande de formule (owner),
 * back-office (super_admin uniquement) et journal d'audit.
 */
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.PAYMENT_WEBHOOK_SECRET = "whsec-billing-test-0123456789";
});
vi.mock("next/headers", async () => (await import("./session-mock")).nextHeadersModule);
vi.mock("@/lib/auth/server", async () => (await import("./session-mock")).authServerModule);

import { setOrganizationPlan, setSubscriptionStatus } from "@/features/admin/actions";
import { requestPlanChange } from "@/features/billing/actions";
import { SIGNATURE_HEADER, signPayload } from "@/features/billing/providers/signature";
import { handlePaymentWebhook } from "@/features/billing/webhooks";
import { createDish } from "@/features/menu/actions";
import { closePool, db } from "@/lib/db/client";
import { auditLogs, dishes, subscriptions, user } from "@/lib/db/schema";

import { createMenuFixture, createTenantFixture } from "./fixtures";
import { actAs } from "./session-mock";

const SECRET = "whsec-billing-test-0123456789";

type Tenant = Awaited<ReturnType<typeof createTenantFixture>>;
let a: Tenant;
let b: Tenant;
let categoryA: string;

function signedHeaders(body: string, secret = SECRET): Headers {
  return new Headers({
    [SIGNATURE_HEADER]: signPayload(secret, body, Math.floor(Date.now() / 1000)),
  });
}

async function sendEvent(event: Record<string, unknown>, secret = SECRET): Promise<number> {
  const body = JSON.stringify(event);
  return handlePaymentWebhook(body, signedHeaders(body, secret));
}

async function subscriptionOf(organizationId: string) {
  const [row] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId));
  return row;
}

function newDish() {
  return { categoryId: categoryA, name: { fr: "Tajine" }, priceCents: 9000 };
}

beforeAll(async () => {
  a = await createTenantFixture("owner");
  b = await createTenantFixture("owner");
  const menu = await createMenuFixture(a);
  categoryA = menu.categoryId;
  // Formule gratuite : 30 plats. La fixture en crée 1 ; on remplit jusqu'à la limite.
  await db.insert(dishes).values(
    Array.from({ length: 29 }, (_, index) => ({
      id: crypto.randomUUID(),
      organizationId: a.organizationId,
      categoryId: categoryA,
      name: { fr: `Plat ${index}` },
      priceCents: 1000,
    })),
  );
});

afterAll(async () => {
  await closePool();
});

describe("quota de plats (formule gratuite)", () => {
  it("refuse le 31e plat avec QUOTA_EXCEEDED", async () => {
    actAs(a.userId);
    const result = await createDish(a.orgSlug, newDish());
    expect(result).toEqual({ ok: false, error: "QUOTA_EXCEEDED" });
  });
});

describe("webhook de paiement", () => {
  it("refuse une signature invalide (401) sans rien écrire", async () => {
    const status = await sendEvent(
      {
        id: `evt_bad_${Date.now()}`,
        type: "subscription.activated",
        organizationId: a.organizationId,
        planId: "pro",
      },
      "mauvais-secret",
    );
    expect(status).toBe(401);
    expect(await subscriptionOf(a.organizationId)).toBeUndefined();
  });

  it("refuse un corps signé mais invalide (400)", async () => {
    expect(
      await sendEvent({ id: "evt_x", type: "inconnu", organizationId: a.organizationId }),
    ).toBe(400);
    expect(
      await sendEvent({
        id: "evt_y",
        type: "subscription.activated",
        organizationId: "org-inexistante",
      }),
    ).toBe(400);
  });

  it("active la formule Pro et lève le quota de plats", async () => {
    const id = `evt_act_${Date.now()}`;
    const event = {
      id,
      type: "subscription.activated",
      organizationId: a.organizationId,
      planId: "pro",
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      providerRef: "sub_123",
    };
    expect(await sendEvent(event)).toBe(200);
    const row = await subscriptionOf(a.organizationId);
    expect(row).toMatchObject({
      planId: "pro",
      status: "active",
      provider: "manual",
      providerRef: "sub_123",
    });

    actAs(a.userId);
    const created = await createDish(a.orgSlug, newDish());
    expect(created.ok).toBe(true);

    // L'autre organisation n'est pas touchée.
    expect(await subscriptionOf(b.organizationId)).toBeUndefined();
  });

  it("est idempotent : un événement rejoué ne réapplique rien", async () => {
    const id = `evt_cancel_${Date.now()}`;
    const cancel = { id, type: "subscription.canceled", organizationId: a.organizationId };
    expect(await sendEvent(cancel)).toBe(200);
    expect((await subscriptionOf(a.organizationId))?.status).toBe("canceled");

    // Réactivation par un autre événement, puis rejeu de l'annulation : sans effet.
    expect(
      await sendEvent({
        id: `${id}_re`,
        type: "subscription.renewed",
        organizationId: a.organizationId,
      }),
    ).toBe(200);
    expect(await sendEvent(cancel)).toBe(200);
    expect((await subscriptionOf(a.organizationId))?.status).toBe("active");
  });

  it("inscrit chaque événement appliqué au journal d'audit", async () => {
    const rows = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.organizationId, a.organizationId));
    const actions = rows.map((row) => row.action);
    expect(actions).toContain("billing.webhook.subscription.activated");
    expect(
      actions.filter((action) => action === "billing.webhook.subscription.canceled"),
    ).toHaveLength(1);
  });
});

describe("demande de changement de formule", () => {
  it("le owner peut demander une formule", async () => {
    actAs(b.userId);
    expect(await requestPlanChange(b.orgSlug, { planId: "business" })).toEqual({
      ok: true,
      data: undefined,
    });
    expect((await subscriptionOf(b.organizationId))?.requestedPlanId).toBe("business");
  });

  it("un non-membre est refusé", async () => {
    actAs(a.userId);
    const result = await requestPlanChange(b.orgSlug, { planId: "pro" });
    expect(result.ok).toBe(false);
  });

  it("un manager est refusé (owner uniquement)", async () => {
    const manager = await createTenantFixture("manager");
    actAs(manager.userId);
    const result = await requestPlanChange(manager.orgSlug, { planId: "pro" });
    expect(result).toEqual({ ok: false, error: "FORBIDDEN" });
  });
});

describe("back-office", () => {
  it("refuse un utilisateur qui n'est pas super_admin", async () => {
    actAs(b.userId);
    await expect(
      setOrganizationPlan({ organizationId: b.organizationId, planId: "business" }),
    ).rejects.toThrow();
    await expect(
      setSubscriptionStatus({ organizationId: b.organizationId, status: "canceled" }),
    ).rejects.toThrow();
    expect((await subscriptionOf(b.organizationId))?.planId).toBe("free");
  });

  it("un super_admin active la formule demandée et efface la demande", async () => {
    const admin = await createTenantFixture("owner");
    await db.update(user).set({ isSuperAdmin: true }).where(eq(user.id, admin.userId));
    actAs(admin.userId);

    expect(
      await setOrganizationPlan({ organizationId: b.organizationId, planId: "business" }),
    ).toEqual({
      ok: true,
      data: undefined,
    });
    expect(await subscriptionOf(b.organizationId)).toMatchObject({
      planId: "business",
      status: "active",
      requestedPlanId: null,
    });
    expect(await setOrganizationPlan({ organizationId: "inconnue", planId: "pro" })).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });

    const [audit] = await db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.organizationId, b.organizationId),
          eq(auditLogs.action, "admin.subscription.plan_set"),
        ),
      );
    expect(audit?.actorUserId).toBe(admin.userId);
  });
});
