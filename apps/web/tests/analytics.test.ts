/**
 * Statistiques : enregistrement anonyme des événements (POST /api/events) et agrégats du
 * dashboard (getRestaurantAnalytics, requireTenant réel). Seule la session est simulée.
 */
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("./session-mock")).nextHeadersModule);
vi.mock("@/lib/auth/server", async () => (await import("./session-mock")).authServerModule);

import { POST as postEvent } from "@/app/api/events/route";
import { analyticsPeriod, getRestaurantAnalytics, recordMenuEvent } from "@/features/analytics";
import { closePool, db } from "@/lib/db/client";
import { menuEvents, restaurants } from "@/lib/db/schema";
import { resetRateLimits } from "@/lib/rate-limit";

import { createMenuFixture, createTenantFixture } from "./fixtures";
import { actAs } from "./session-mock";

type Tenant = Awaited<ReturnType<typeof createTenantFixture>> & { slug: string };

let a: Tenant;
let b: Tenant;
let dishA: string;
let dishB: string;

async function tenant(published: boolean): Promise<Tenant> {
  const created = await createTenantFixture("owner");
  await db
    .update(restaurants)
    .set({ isPublished: published })
    .where(eq(restaurants.id, created.restaurantId));
  const [row] = await db
    .select({ slug: restaurants.slug })
    .from(restaurants)
    .where(eq(restaurants.id, created.restaurantId));
  return { ...created, slug: row!.slug };
}

function send(body: unknown): Promise<Response> {
  return postEvent(
    new Request("http://localhost/api/events", { method: "POST", body: JSON.stringify(body) }),
  );
}

async function eventsOf(restaurantId: string) {
  return db.select().from(menuEvents).where(eq(menuEvents.restaurantId, restaurantId));
}

beforeAll(async () => {
  a = await tenant(true);
  b = await tenant(true);
  dishA = (await createMenuFixture(a)).dishId;
  dishB = (await createMenuFixture(b)).dishId;
});

beforeEach(() => resetRateLimits());

afterAll(async () => {
  await closePool();
});

describe("POST /api/events", () => {
  it("enregistre un événement anonyme rattaché au restaurant du slug", async () => {
    expect((await send({ slug: a.slug, type: "menu_view", locale: "ar" })).status).toBe(204);
    expect((await send({ slug: a.slug, type: "ar_open", dishId: dishA })).status).toBe(204);
    const rows = await eventsOf(a.restaurantId);
    expect(rows.map((row) => row.type).sort()).toEqual(["ar_open", "menu_view"]);
    expect(rows.every((row) => row.organizationId === a.organizationId)).toBe(true);
  });

  it("ignore un plat d'une autre organisation (rien n'est enregistré)", async () => {
    const before = (await eventsOf(a.restaurantId)).length;
    expect((await send({ slug: a.slug, type: "dish_view", dishId: dishB })).status).toBe(204);
    expect(await eventsOf(a.restaurantId)).toHaveLength(before);
    expect(await eventsOf(b.restaurantId)).toHaveLength(0);
  });

  it("ignore un restaurant non publié", async () => {
    const hidden = await tenant(false);
    expect(await recordMenuEvent({ slug: hidden.slug, type: "menu_view" })).toBe(false);
    expect(await eventsOf(hidden.restaurantId)).toHaveLength(0);
  });

  it.each([
    [{ slug: "x", type: "unknown" }],
    [{ slug: "x", type: "dish_view" }],
    [{ slug: "x", type: "menu_view", dishId: crypto.randomUUID() }],
  ])("refuse une entrée invalide %j (400)", async (body) => {
    expect((await send(body)).status).toBe(400);
  });

  it("limite la fréquence par IP (429)", async () => {
    let last = 0;
    for (let index = 0; index < 125; index++) {
      last = (await send({ slug: "inconnu", type: "menu_view" })).status;
    }
    expect(last).toBe(429);
  });
});

describe("getRestaurantAnalytics", () => {
  it("agrège les événements de la période et liste les plats vus en AR", async () => {
    actAs(a.userId);
    const stats = await getRestaurantAnalytics(a.orgSlug, a.restaurantId, "7d", "fr");
    expect(stats.totals.menuViews).toBe(1);
    expect(stats.totals.arOpens).toBe(1);
    expect(stats.daily).toHaveLength(7);
    expect(stats.daily.reduce((sum, day) => sum + day.menuViews, 0)).toBe(1);
    expect(stats.topArDishes).toEqual([{ dishId: dishA, name: "Harira", arOpens: 1 }]);
  });

  it("B ne lit jamais les statistiques de A", async () => {
    actAs(b.userId);
    await expect(
      getRestaurantAnalytics(a.orgSlug, a.restaurantId, "7d", "fr"),
    ).rejects.toMatchObject({
      status: 403,
    });
    // Restaurant de A demandé via l'organisation de B : aucun événement de A.
    const stats = await getRestaurantAnalytics(b.orgSlug, a.restaurantId, "7d", "fr");
    expect(stats.totals).toEqual({ menuViews: 0, dishViews: 0, arOpens: 0 });
  });
});

describe("analyticsPeriod", () => {
  it("couvre les N derniers jours UTC, aujourd'hui compris, et la période précédente", () => {
    const { start, end, previousStart, dates } = analyticsPeriod(
      "7d",
      new Date("2026-12-06T15:00:00Z"),
    );
    expect(dates[0]).toBe("2026-11-30");
    expect(dates.at(-1)).toBe("2026-12-06");
    expect(end.toISOString()).toBe("2026-12-07T00:00:00.000Z");
    expect(start.toISOString()).toBe("2026-11-30T00:00:00.000Z");
    expect(previousStart.toISOString()).toBe("2026-11-23T00:00:00.000Z");
  });
});
