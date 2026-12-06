/**
 * Modèles 3D (dish_models) via les vraies server actions, queries et routes :
 * requireTenant() (appartenance et rôle relus en base) → validation → repository.
 * Seule la session Better Auth est simulée (tests/session-mock.ts).
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("./session-mock")).nextHeadersModule);
vi.mock("@/lib/auth/server", async () => (await import("./session-mock")).authServerModule);

import { GET as publicModel } from "@/app/api/public-menu/[slug]/dishes/[dishId]/model/route";
import {
  deleteDishModel,
  getRestaurantModels,
  updateDishModel,
  uploadDishModel,
} from "@/features/dish-models";
import { getPublicMenuWithModels } from "@/features/public-menu";
import { closePool, db } from "@/lib/db/client";
import { dishModels, member, restaurants } from "@/lib/db/schema";

import { createMenuFixture, createTenantFixture } from "./fixtures";
import { actAs } from "./session-mock";

type Tenant = Awaited<ReturnType<typeof createTenantFixture>>;
type Menu = Awaited<ReturnType<typeof createMenuFixture>>;

let storageDir: string;
let a: Tenant;
let b: Tenant;
let menuA: Menu;
let menuB: Menu;
let slugA: string;

/** Plus petit .glb accepté : en-tête glTF 2.0 dont la longueur égale la taille du fichier. */
function glbFile(name = "plat.glb", size = 64): File {
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, size, true);
  return new File([bytes], name, { type: "model/gltf-binary" });
}

function form(restaurantId: string, file: File): FormData {
  const data = new FormData();
  data.set("restaurantId", restaurantId);
  data.set("file", file);
  return data;
}

function unwrap<T>(result: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(`action refusée : ${result.error}`);
  return result.data;
}

beforeAll(async () => {
  storageDir = await mkdtemp(path.join(tmpdir(), "ar-dish-models-"));
  process.env.STORAGE_LOCAL_PATH = storageDir;
  a = await createTenantFixture("manager");
  b = await createTenantFixture("owner");
  menuA = await createMenuFixture(a);
  menuB = await createMenuFixture(b);
  await db.update(restaurants).set({ isPublished: true }).where(eq(restaurants.id, a.restaurantId));
  slugA = (
    await db
      .select({ slug: restaurants.slug })
      .from(restaurants)
      .where(eq(restaurants.id, a.restaurantId))
  )[0]!.slug;
});

afterAll(async () => {
  await closePool();
  await rm(storageDir, { recursive: true, force: true });
});

describe("uploadDishModel", () => {
  it("accepte un .glb valide et le range dans le dossier public du restaurant", async () => {
    actAs(a.userId);
    const model = unwrap(await uploadDishModel(a.orgSlug, form(a.restaurantId, glbFile())));
    const [row] = await db.select().from(dishModels).where(eq(dishModels.id, model.id));
    expect(row!.organizationId).toBe(a.organizationId);
    expect(row!.fileKey.startsWith(`${a.organizationId}/${a.restaurantId}/public/models/`)).toBe(
      true,
    );
  });

  it("refuse un fichier qui n'est pas un glTF 2.0", async () => {
    actAs(a.userId);
    const fake = new File([new Uint8Array(64)], "faux.glb");
    expect(await uploadDishModel(a.orgSlug, form(a.restaurantId, fake))).toEqual({
      ok: false,
      error: "UNSUPPORTED_FILE",
    });
  });

  it("refuse le restaurant d'une autre organisation (404)", async () => {
    actAs(a.userId);
    expect(await uploadDishModel(a.orgSlug, form(b.restaurantId, glbFile()))).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });

  it("refuse un staff (rôle manager requis)", async () => {
    const staff = await createTenantFixture("staff");
    actAs(staff.userId);
    expect(await uploadDishModel(staff.orgSlug, form(staff.restaurantId, glbFile()))).toEqual({
      ok: false,
      error: "FORBIDDEN",
    });
  });
});

describe("association à un plat", () => {
  it("associe un plat du même restaurant et l'expose sur le menu public", async () => {
    actAs(a.userId);
    const model = unwrap(await uploadDishModel(a.orgSlug, form(a.restaurantId, glbFile())));
    unwrap(
      await updateDishModel(a.orgSlug, {
        modelId: model.id,
        dishId: menuA.dishId,
        realWidthCm: 24,
      }),
    );

    const menu = await getPublicMenuWithModels(slugA);
    const dish = menu!.menus[0]!.categories[0]!.dishes.find((item) => item.id === menuA.dishId);
    expect(dish?.model?.realWidthCm).toBe(24);
    expect(dish?.model?.glbUrl).toBe(`/api/public-menu/${slugA}/dishes/${menuA.dishId}/model`);
    // L'URL publique ne contient jamais l'organisation.
    expect(dish?.model?.glbUrl).not.toContain(a.organizationId);

    const response = await publicModel(new Request("http://localhost"), {
      params: Promise.resolve({ slug: slugA, dishId: menuA.dishId }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("model/gltf-binary");
  });

  it("refuse d'associer le plat d'une autre organisation (404)", async () => {
    actAs(a.userId);
    const model = unwrap(await uploadDishModel(a.orgSlug, form(a.restaurantId, glbFile())));
    expect(await updateDishModel(a.orgSlug, { modelId: model.id, dishId: menuB.dishId })).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });

  it("un plat n'a qu'un modèle : le nouveau détache l'ancien", async () => {
    actAs(a.userId);
    const first = unwrap(await uploadDishModel(a.orgSlug, form(a.restaurantId, glbFile())));
    const second = unwrap(await uploadDishModel(a.orgSlug, form(a.restaurantId, glbFile())));
    unwrap(await updateDishModel(a.orgSlug, { modelId: first.id, dishId: menuA.dishId }));
    unwrap(await updateDishModel(a.orgSlug, { modelId: second.id, dishId: menuA.dishId }));
    const [row] = await db.select().from(dishModels).where(eq(dishModels.id, first.id));
    expect(row!.dishId).toBeNull();
  });
});

describe("isolation A/B", () => {
  it("B ne voit, ne modifie ni ne supprime jamais les modèles de A", async () => {
    actAs(a.userId);
    const model = unwrap(await uploadDishModel(a.orgSlug, form(a.restaurantId, glbFile())));

    actAs(b.userId);
    const listB = await getRestaurantModels(b.orgSlug, b.restaurantId, "fr");
    expect(listB.models.some((item) => item.id === model.id)).toBe(false);
    expect(await updateDishModel(b.orgSlug, { modelId: model.id, realWidthCm: 10 })).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
    expect(await deleteDishModel(b.orgSlug, { modelId: model.id })).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
    // B n'est pas membre de A : la lecture de A lui est refusée.
    await expect(getRestaurantModels(a.orgSlug, a.restaurantId, "fr")).rejects.toMatchObject({
      status: 403,
    });
  });

  it("un membre retiré perd l'accès", async () => {
    const tenant = await createTenantFixture("manager");
    await db.delete(member).where(eq(member.userId, tenant.userId));
    actAs(tenant.userId);
    expect(await uploadDishModel(tenant.orgSlug, form(tenant.restaurantId, glbFile()))).toEqual({
      ok: false,
      error: "FORBIDDEN",
    });
  });
});
