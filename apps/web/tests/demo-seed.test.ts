/**
 * Seed de démo (issue #10) : menu public de atlas-marrakech, photos d'exemple, idempotence
 * (lignes ET fichiers), refus d'une base distante. Le seed s'exécute sur la base de TEST (fonction seedDatabase, même code que
 * pnpm db:seed).
 */
import { spawnSync } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { count, eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { GET as getPublicDishImage } from "@/app/api/public-menu/[slug]/dishes/[dishId]/image/route";
import { getPublicMenu, type PublicMenu } from "@/features/public-menu";
import { closePool, db } from "@/lib/db/client";
import {
  account,
  categories,
  dishes,
  member,
  menus,
  organization,
  restaurants,
  user,
} from "@/lib/db/schema";

import { seedDatabase } from "../scripts/lib/seed";
import { ATLAS_MENUS } from "../scripts/seed-data/atlas-menu";
import { BABEL_MENUS } from "../scripts/seed-data/babel-menu";

const silent = () => {};
const TABLES = { account, categories, dishes, member, menus, organization, restaurants, user };

/** Nombre de lignes de chaque table touchée par le seed. */
async function rowCounts(): Promise<Record<string, number>> {
  const entries = await Promise.all(
    Object.entries(TABLES).map(async ([name, table]) => {
      const [row] = await db.select({ value: count() }).from(table);
      return [name, row?.value ?? 0] as const;
    }),
  );
  return Object.fromEntries(entries);
}

let storageDir: string;

/** Nombre de fichiers dans le stockage (récursif). */
async function storedFileCount(): Promise<number> {
  const entries = await readdir(storageDir, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).length;
}

const allDishes = (menu: PublicMenu) =>
  menu.menus.flatMap((section) => section.categories.flatMap((category) => category.dishes));

let atlas: PublicMenu;
let afterFirstRun: Record<string, number>;
let afterSecondRun: Record<string, number>;
let filesAfterFirstRun: number;
let filesAfterSecondRun: number;

beforeAll(async () => {
  storageDir = await mkdtemp(path.join(tmpdir(), "ar-demo-seed-"));
  // Lu au premier usage du stockage (getStorageEnv est paresseux).
  process.env.STORAGE_LOCAL_PATH = storageDir;

  await seedDatabase(db, silent);
  afterFirstRun = await rowCounts();
  filesAfterFirstRun = await storedFileCount();
  await seedDatabase(db, silent);
  afterSecondRun = await rowCounts();
  filesAfterSecondRun = await storedFileCount();
  atlas = (await getPublicMenu("atlas-marrakech"))!;
}, 60_000);

afterAll(async () => {
  await closePool();
  await rm(storageDir, { recursive: true, force: true });
});

describe("menu public de atlas-marrakech", () => {
  it("un seul menu (Carte) : le menu Ramadan inactif est absent", () => {
    expect(atlas.restaurant).toMatchObject({ slug: "atlas-marrakech", currency: "MAD" });
    expect(atlas.menus.map((menu) => menu.name.fr)).toEqual(["Carte"]);
    const names = allDishes(atlas).map((dish) => dish.name.fr);
    expect(names).not.toContain("Dattes et lait");
    expect(names).not.toContain("Sellou");
  });

  it("3 catégories et 15 plats, dans l'ordre des données", () => {
    const [carte] = atlas.menus;
    const expected = ATLAS_MENUS[0]!;
    expect(carte!.categories.map((category) => category.name.fr)).toEqual(
      expected.categories.map((category) => category.name.fr),
    );
    expect(carte!.categories).toHaveLength(3);
    expect(allDishes(atlas)).toHaveLength(15);
    for (const [index, category] of carte!.categories.entries()) {
      expect(category.dishes.map((dish) => dish.name.fr)).toEqual(
        expected.categories[index]!.dishes.map((dish) => dish.name.fr),
      );
    }
  });

  it("les 2 plats épuisés sont présents avec isAvailable: false", () => {
    const soldOut = allDishes(atlas).filter((dish) => !dish.isAvailable);
    expect(soldOut.map((dish) => dish.name.fr)).toEqual(["Tanjia marrakchia", "Chebakia"]);
  });

  it("noms et descriptions en FR, AR et EN, prix en MAD", () => {
    for (const dish of allDishes(atlas)) {
      for (const locale of ["fr", "ar", "en"] as const) {
        expect(dish.name[locale]?.trim(), `${dish.name.fr} ${locale}`).toBeTruthy();
        expect(dish.description?.[locale]?.trim(), `${dish.name.fr} ${locale}`).toBeTruthy();
      }
      // Arabe réel (caractères arabes), pas de translittération latine.
      expect(dish.name.ar).toMatch(/[؀-ۿ]/);
      expect(dish.description?.ar).toMatch(/[؀-ۿ]/);
      expect(dish.priceCents).toBeGreaterThanOrEqual(1000);
    }
    const harira = allDishes(atlas).find((dish) => dish.name.fr === "Harira");
    expect(harira?.priceCents).toBe(2500);
  });

  it("Babel garde un menu court et différent (aucun plat commun)", async () => {
    const babel = (await getPublicMenu("babel-paris"))!;
    const babelNames = allDishes(babel).map((dish) => dish.name.fr);
    expect(babelNames).toEqual(
      BABEL_MENUS[0]!.categories.flatMap((category) => category.dishes.map((d) => d.name.fr)),
    );
    const atlasIds = new Set(allDishes(atlas).map((dish) => dish.id));
    expect(allDishes(babel).some((dish) => atlasIds.has(dish.id))).toBe(false);
  });
});

describe("photos d'exemple", () => {
  const withPhoto = () => allDishes(atlas).filter((dish) => dish.imageUrl !== null);

  it("12 plats sur 15 ont une photo, servie en WebP par la route publique (#58)", async () => {
    expect(withPhoto()).toHaveLength(12);
    for (const dish of withPhoto()) {
      expect(dish.imageUrl).toBe(`/api/public-menu/atlas-marrakech/dishes/${dish.id}/image`);
      const response = await getPublicDishImage(new Request("http://localhost/api/public-menu"), {
        params: Promise.resolve({ slug: "atlas-marrakech", dishId: dish.id }),
      });
      expect(response.status, dish.name.fr).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("image/webp");
      // Même pipeline que l'upload : WebP 1200×900 (pas d'agrandissement), aucune métadonnée.
      const metadata = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
      expect([metadata.format, metadata.width, metadata.height]).toEqual(["webp", 1200, 900]);
      expect(metadata.exif).toBeUndefined();
    }
  });

  it("3 plats sans photo : imageUrl null", () => {
    const withoutPhoto = allDishes(atlas).filter((dish) => dish.imageUrl === null);
    expect(withoutPhoto.map((dish) => dish.name.fr)).toEqual([
      "Salade marocaine",
      "Tajine de kefta aux œufs",
      "Jus d'orange pressé",
    ]);
  });

  it("relancer le seed ne crée aucun fichier en double", () => {
    expect(filesAfterFirstRun).toBe(12);
    expect(filesAfterSecondRun).toBe(filesAfterFirstRun);
  });

  it("stockage vidé (ex. db:reset) : relancer régénère les 12 photos, sans doublon", async () => {
    for (const entry of await readdir(storageDir)) {
      await rm(path.join(storageDir, entry), { recursive: true, force: true });
    }
    expect(await storedFileCount()).toBe(0);

    await seedDatabase(db, silent);

    expect(await storedFileCount()).toBe(12);
    const refreshed = (await getPublicMenu("atlas-marrakech"))!;
    expect(allDishes(refreshed).filter((dish) => dish.imageUrl !== null)).toHaveLength(12);
  });
});

describe("idempotence", () => {
  it("relancer le seed ne crée aucune ligne (mêmes comptes)", () => {
    expect(afterSecondRun).toEqual(afterFirstRun);
  });

  it("relancer le seed met à jour un plat modifié au lieu d'en créer un autre", async () => {
    const atlasDishes = await db
      .select({ id: dishes.id, name: dishes.name })
      .from(dishes)
      .innerJoin(categories, eq(categories.id, dishes.categoryId))
      .innerJoin(menus, eq(menus.id, categories.menuId))
      .innerJoin(restaurants, eq(restaurants.id, menus.restaurantId))
      .where(eq(restaurants.slug, "atlas-marrakech"));
    const harira = atlasDishes.find((dish) => dish.name.fr === "Harira");
    await db
      .update(dishes)
      .set({ priceCents: 1, isAvailable: false })
      .where(eq(dishes.id, harira!.id));

    await seedDatabase(db, silent);

    const [row] = await db
      .select({ priceCents: dishes.priceCents, isAvailable: dishes.isAvailable })
      .from(dishes)
      .where(eq(dishes.id, harira!.id));
    expect(row).toEqual({ priceCents: 2500, isAvailable: true });
    expect(await rowCounts()).toEqual(afterFirstRun);
    expect(await storedFileCount()).toBe(filesAfterFirstRun);
  });
});

describe("garde-fou : base distante refusée", () => {
  const webRoot = path.resolve(__dirname, "..");
  const run = (script: string) =>
    spawnSync(process.execPath, ["--import", "tsx", script], {
      cwd: webRoot,
      encoding: "utf8",
      env: {
        ...process.env,
        DATABASE_URL: "mysql://demo:demo@db.example.com:3306/ar_menu",
        NODE_ENV: "development",
      },
      timeout: 60_000,
    });

  it("pnpm db:seed et pnpm db:reset refusent une DATABASE_URL distante", () => {
    for (const script of ["scripts/seed.ts", "scripts/reset.ts"]) {
      const result = run(script);
      expect(result.status, script).not.toBe(0);
      expect(result.stderr, script).toContain("refusée");
      expect(result.stderr, script).toContain("db.example.com");
    }
  }, 120_000);
});
