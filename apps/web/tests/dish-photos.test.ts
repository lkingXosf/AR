/**
 * Photos des plats (issue #9) : contrôle du type réel, ré-encodage WebP sans métadonnées,
 * remplacement et suppression des fichiers, rôles et isolation entre organisations.
 * MySQL réel + dossier de stockage temporaire ; seule la session Better Auth est simulée.
 */
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { crc32 } from "node:zlib";

import { eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("./session-mock")).nextHeadersModule);
vi.mock("@/lib/auth/server", async () => (await import("./session-mock")).authServerModule);

/** Fait échouer la mise à jour de image_key (test du nettoyage du fichier orphelin). */
const failure = vi.hoisted(() => ({ replaceImageKey: false }));
vi.mock("@/features/menu/repository", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/features/menu/repository")>();
  return {
    ...original,
    replaceDishImageKey: (...args: Parameters<typeof original.replaceDishImageKey>) =>
      failure.replaceImageKey
        ? Promise.reject(new Error("panne simulée de la base"))
        : original.replaceDishImageKey(...args),
  };
});

import { GET as getFile } from "@/app/api/files/[...path]/route";
import { GET as getPublicDishImage } from "@/app/api/public-menu/[slug]/dishes/[dishId]/image/route";
import {
  deleteCategory,
  deleteDish,
  deleteMenu,
  removeDishImage,
  uploadDishImage,
} from "@/features/menu";
import { closePool, db } from "@/lib/db/client";
import { dishes, member, restaurants } from "@/lib/db/schema";
import { getStorage } from "@/lib/storage";

import { createMenuFixture, createTenantFixture } from "./fixtures";
import { actAs } from "./session-mock";

type Tenant = Awaited<ReturnType<typeof createTenantFixture>>;

let storageDir: string;
let a: Tenant;
let b: Tenant;
let staffA: string;

// --- Fichiers de test --------------------------------------------------------------------

const blank = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#c0392b" } });

/** JPEG 400×200, orientation EXIF 6 (à tourner de 90°), GPS et textes EXIF « secrets ». */
async function jpegWithGps(): Promise<Uint8Array> {
  return blank(400, 200)
    .withMetadata({ orientation: 6 })
    .withExif({
      IFD0: { ImageDescription: "secret-description", Copyright: "secret-copyright" },
      IFD3: {
        GPSLatitudeRef: "N",
        GPSLatitude: "48/1 51/1 24/1",
        GPSLongitudeRef: "E",
        GPSLongitude: "2/1 21/1 3/1",
      },
    })
    .jpeg()
    .toBuffer();
}

const png = (width = 64, height = 64) => blank(width, height).png().toBuffer();

/** PNG valide dont l'en-tête annonce 20 000 × 20 000 px (bombe de décompression). */
async function pixelBomb(): Promise<Uint8Array> {
  const bytes = new Uint8Array(await png(8, 8));
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  view.setUint32(16, 20_000); // largeur (IHDR)
  view.setUint32(20, 20_000); // hauteur
  view.setUint32(29, crc32(bytes.subarray(12, 29))); // CRC du bloc IHDR
  return bytes;
}

function form(dishId: string, bytes: Uint8Array | string, name: string, type: string): FormData {
  const data = new FormData();
  data.set("dishId", dishId);
  data.set("file", new File([bytes as BlobPart], name, { type }));
  return data;
}

// --- Outils ----------------------------------------------------------------------------

async function imageKeyOf(dishId: string): Promise<string | null> {
  const [row] = await db
    .select({ imageKey: dishes.imageKey })
    .from(dishes)
    .where(eq(dishes.id, dishId));
  return row?.imageKey ?? null;
}

/** Fichiers stockés pour un plat (dossier public/dishes de son restaurant). */
async function storedFiles(tenant: Tenant, dishId: string): Promise<string[]> {
  const dir = path.join(storageDir, tenant.organizationId, tenant.restaurantId, "public", "dishes");
  try {
    return (await readdir(dir)).filter((name) => name.startsWith(dishId));
  } catch {
    return [];
  }
}

async function upload(
  tenant: Tenant,
  dishId: string,
  bytes: Uint8Array | string,
  name = "photo.jpg",
  type = "image/jpeg",
) {
  return uploadDishImage(tenant.orgSlug, form(dishId, bytes, name, type));
}

function fileRequest(key: string): Promise<Response> {
  return getFile(new Request("http://localhost/api/files"), {
    params: Promise.resolve({ path: key.split("/") }),
  });
}

beforeAll(async () => {
  storageDir = await mkdtemp(path.join(tmpdir(), "ar-dish-photos-"));
  process.env.STORAGE_LOCAL_PATH = storageDir;

  a = await createTenantFixture("manager");
  b = await createTenantFixture("manager");
  staffA = (await createTenantFixture("staff")).userId;
  await db.insert(member).values({
    id: crypto.randomUUID(),
    organizationId: a.organizationId,
    userId: staffA,
    role: "staff",
    createdAt: new Date(),
  });
});

beforeEach(() => {
  actAs(a.userId);
  failure.replaceImageKey = false;
});

afterAll(async () => {
  await closePool();
  await rm(storageDir, { recursive: true, force: true });
});

// --- Tests -----------------------------------------------------------------------------

describe("envoi et ré-encodage", () => {
  it("JPEG avec EXIF GPS → WebP tourné, sans aucune métadonnée, clé tenantStorageKey", async () => {
    const { dishId } = await createMenuFixture(a);
    const result = await upload(a, dishId, await jpegWithGps());
    expect(result.ok).toBe(true);

    const key = await imageKeyOf(dishId);
    expect(key).toMatch(
      new RegExp(
        `^${a.organizationId}/${a.restaurantId}/public/dishes/${dishId}-[0-9a-f-]{36}\\.webp$`,
      ),
    );
    expect(result).toEqual({ ok: true, data: { imageUrl: `/api/files/${key}` } });

    const stored = await readFile(path.join(storageDir, ...key!.split("/")));
    const metadata = await sharp(stored).metadata();
    expect(metadata.format).toBe("webp");
    // Orientation EXIF 6 appliquée : 400×200 devient 200×400.
    expect([metadata.width, metadata.height]).toEqual([200, 400]);
    expect(metadata.exif).toBeUndefined();
    expect(metadata.icc).toBeUndefined();
    expect(metadata.xmp).toBeUndefined();
    expect(metadata.iptc).toBeUndefined();
    expect(metadata.orientation).toBeUndefined();
    const raw = stored.toString("latin1");
    for (const secret of ["secret", "GPS", "Exif"]) expect(raw).not.toContain(secret);
  });

  it("redimensionne à 1600 px max de côté, sans agrandir les petites images", async () => {
    const { dishId } = await createMenuFixture(a);
    expect((await upload(a, dishId, await png(3200, 1000), "grande.png", "image/png")).ok).toBe(
      true,
    );
    const large = await sharp(
      await readFile(path.join(storageDir, ...(await imageKeyOf(dishId))!.split("/"))),
    ).metadata();
    expect([large.width, large.height]).toEqual([1600, 500]);

    expect((await upload(a, dishId, await png(300, 100), "petite.png", "image/png")).ok).toBe(true);
    const small = await sharp(
      await readFile(path.join(storageDir, ...(await imageKeyOf(dishId))!.split("/"))),
    ).metadata();
    expect([small.width, small.height]).toEqual([300, 100]);
  });

  it("type réel lu dans les octets : un PNG renommé .jpg est accepté", async () => {
    const { dishId } = await createMenuFixture(a);
    expect((await upload(a, dishId, await png(), "photo.jpg", "image/jpeg")).ok).toBe(true);
  });

  it("refuse texte renommé .png, SVG, GIF, WebP animé et HEIC non décodable", async () => {
    const { dishId } = await createMenuFixture(a);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
    const gif = await blank(16, 16).gif().toBuffer();
    // Deux images assemblées en une animation (WebP à 2 pages).
    const frames = [await png(16, 16), await blank(16, 16).negate().png().toBuffer()];
    const animatedWebp = await sharp(frames, { join: { animated: true } })
      .webp({ loop: 0 })
      .toBuffer();
    const animatedGif = await sharp(frames, { join: { animated: true } })
      .gif()
      .toBuffer();
    const heic = new Uint8Array([
      0,
      0,
      0,
      24,
      ...Buffer.from("ftypheic"),
      0,
      0,
      0,
      0,
      ...Buffer.from("mif1heic"),
      0,
      0,
    ]);

    const cases: [Uint8Array | string, string, string, string][] = [
      ["ceci n'est pas une image", "photo.png", "image/png", "UNSUPPORTED_IMAGE_TYPE"],
      [svg, "logo.png", "image/png", "UNSUPPORTED_IMAGE_TYPE"],
      [svg, "logo.svg", "image/svg+xml", "UNSUPPORTED_IMAGE_TYPE"],
      [gif, "anim.gif", "image/gif", "UNSUPPORTED_IMAGE_TYPE"],
      [animatedWebp, "anim.webp", "image/webp", "UNSUPPORTED_IMAGE_TYPE"],
      [animatedGif, "anim.gif", "image/gif", "UNSUPPORTED_IMAGE_TYPE"],
      [heic, "photo.heic", "image/heic", "HEIC_NOT_SUPPORTED"],
    ];
    for (const [bytes, name, type, error] of cases) {
      expect(await upload(a, dishId, bytes, name, type), name).toEqual({ ok: false, error });
    }
    expect(await imageKeyOf(dishId)).toBeNull();
    expect(await storedFiles(a, dishId)).toEqual([]);
  });

  it("refuse un fichier de plus de 5 Mo et une image démesurée en pixels", async () => {
    const { dishId } = await createMenuFixture(a);
    const tooBig = new Uint8Array(5 * 1024 * 1024 + 1);
    tooBig.set([0xff, 0xd8, 0xff]);
    expect(await upload(a, dishId, tooBig)).toEqual({ ok: false, error: "FILE_TOO_LARGE" });
    expect(await upload(a, dishId, await pixelBomb(), "bombe.png", "image/png")).toEqual({
      ok: false,
      error: "IMAGE_TOO_LARGE",
    });
    expect(await storedFiles(a, dishId)).toEqual([]);
  });

  it("entrée invalide : pas de fichier ou id mal formé", async () => {
    const data = new FormData();
    data.set("dishId", "pas-un-uuid");
    expect(await uploadDishImage(a.orgSlug, data)).toMatchObject({
      ok: false,
      error: "INVALID_INPUT",
    });
  });
});

describe("remplacement et suppression des fichiers", () => {
  it("remplacer une photo supprime l'ancien fichier", async () => {
    const { dishId } = await createMenuFixture(a);
    await upload(a, dishId, await png());
    const first = await imageKeyOf(dishId);
    await upload(a, dishId, await jpegWithGps());
    const second = await imageKeyOf(dishId);

    expect(second).not.toBe(first);
    expect(await storedFiles(a, dishId)).toEqual([path.basename(second!)]);
  });

  it("si la base échoue, le nouveau fichier est supprimé (pas d'orphelin)", async () => {
    const { dishId } = await createMenuFixture(a);
    failure.replaceImageKey = true;
    await expect(upload(a, dishId, await png())).rejects.toThrow("panne simulée");
    expect(await storedFiles(a, dishId)).toEqual([]);
    expect(await imageKeyOf(dishId)).toBeNull();
  });

  it("removeDishImage supprime le fichier et met image_key à null", async () => {
    const { dishId } = await createMenuFixture(a);
    await upload(a, dishId, await png());
    expect(await removeDishImage(a.orgSlug, { dishId })).toEqual({ ok: true, data: undefined });
    expect(await imageKeyOf(dishId)).toBeNull();
    expect(await storedFiles(a, dishId)).toEqual([]);
  });

  it("supprimer un plat, une catégorie ou un menu supprime les photos concernées", async () => {
    const forDish = await createMenuFixture(a);
    const forCategory = await createMenuFixture(a);
    const forMenu = await createMenuFixture(a);
    for (const { dishId } of [forDish, forCategory, forMenu]) await upload(a, dishId, await png());

    await deleteDish(a.orgSlug, { dishId: forDish.dishId });
    await deleteCategory(a.orgSlug, { categoryId: forCategory.categoryId });
    await deleteMenu(a.orgSlug, { menuId: forMenu.menuId });

    for (const { dishId } of [forDish, forCategory, forMenu]) {
      expect(await storedFiles(a, dishId)).toEqual([]);
    }
  });
});

describe("rôles et isolation", () => {
  it("le staff ne peut ni envoyer ni retirer une photo", async () => {
    const { dishId } = await createMenuFixture(a);
    actAs(staffA);
    expect(await upload(a, dishId, await png())).toEqual({ ok: false, error: "FORBIDDEN" });
    expect(await removeDishImage(a.orgSlug, { dishId })).toEqual({ ok: false, error: "FORBIDDEN" });
    expect(await storedFiles(a, dishId)).toEqual([]);
  });

  it("B ne peut ni envoyer, ni retirer, ni lire les fichiers de A (NOT_FOUND / 404, A intact)", async () => {
    const { dishId } = await createMenuFixture(a);
    await upload(a, dishId, await png());
    const keyA = await imageKeyOf(dishId);
    const privateKey = `${a.organizationId}/${a.restaurantId}/private/import.pdf`;
    await getStorage().put(privateKey, new TextEncoder().encode("%PDF A"));

    actAs(b.userId);
    expect(
      await uploadDishImage(b.orgSlug, form(dishId, await png(), "x.png", "image/png")),
    ).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
    expect(await removeDishImage(b.orgSlug, { dishId })).toEqual({ ok: false, error: "NOT_FOUND" });
    expect((await fileRequest(privateKey)).status).toBe(404);
    // Restaurant de A non publié : sa photo n'est pas publique non plus.
    expect((await fileRequest(keyA!)).status).toBe(404);

    expect(await imageKeyOf(dishId)).toBe(keyA);
    expect(await storedFiles(a, dishId)).toEqual([path.basename(keyA!)]);
    expect(await storedFiles(b, dishId)).toEqual([]);

    actAs(a.userId);
    expect((await fileRequest(keyA!)).status).toBe(200);
  });
});

describe("menu public (#58)", () => {
  it("la photo est servie par la route publique une fois le restaurant publié", async () => {
    const tenant = await createTenantFixture("manager");
    actAs(tenant.userId);
    const { dishId } = await createMenuFixture(tenant);
    await upload(tenant, dishId, await jpegWithGps());
    const [{ slug }] = (await db
      .select({ slug: restaurants.slug })
      .from(restaurants)
      .where(eq(restaurants.id, tenant.restaurantId))) as [{ slug: string }];
    const request = () =>
      getPublicDishImage(new Request("http://localhost/api/public-menu"), {
        params: Promise.resolve({ slug, dishId }),
      });

    expect((await request()).status).toBe(404);
    await db
      .update(restaurants)
      .set({ isPublished: true })
      .where(eq(restaurants.id, tenant.restaurantId));
    const response = await request();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/webp");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    const served = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
    expect(served.exif).toBeUndefined();
  });
});
