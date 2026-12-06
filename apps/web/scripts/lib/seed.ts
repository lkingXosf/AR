/**
 * Données de développement LOCAL (comptes documentés dans le README), écrites par
 * seedDatabase(). Le garde-fou « base locale uniquement » est dans scripts/seed.ts
 * (assertLocalDatabase), AVANT toute connexion.
 *
 * - Atlas Food : owner, manager et staff ; restaurant publié « Atlas Marrakech »
 *   (atlas-marrakech) avec la carte de démo (3 catégories, 15 plats) et un menu Ramadan inactif ;
 * - Babel Group : un owner ; restaurant « Babel Paris » avec un menu court et différent ;
 * - un super_admin du back-office /admin (admin@ar.test), membre d'aucune organisation.
 *
 * IDEMPOTENT : relancer ne crée aucun doublon. Organisations, comptes et restaurants sont
 * retrouvés par slug ou email ; menus, catégories et plats par leur nom FR dans leur parent,
 * et MIS À JOUR (textes, prix, disponibilité, position).
 *
 * PHOTOS D'EXEMPLE (scripts/lib/demo-photos.ts) : 12 plats d'Atlas sur 15 ont une photo GÉNÉRÉE
 * localement (aplat + dégradé, sans texte, 1200×900), passée par la même fonction que
 * l'action uploadDishImage (storeDishImage). Relancer réutilise les photos existantes.
 */
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";

import * as schema from "../../src/lib/db/schema";
import type { TenantContext } from "../../src/lib/db/tenant";
import {
  account,
  categories,
  dishes,
  member,
  menus,
  organization,
  restaurants,
  user,
} from "../../src/lib/db/schema";
import { ATLAS_MENUS } from "../seed-data/atlas-menu";
import { BABEL_MENUS } from "../seed-data/babel-menu";
import type { SeedMenu } from "../seed-data/types";

import { syncDemoPhotos, type DemoPhotoTarget } from "./demo-photos";

export type SeedDb = MySql2Database<typeof schema>;

/** Mot de passe de tous les comptes de démo (10 caractères minimum). */
export const DEV_PASSWORD = "password1234";

/** Compte super_admin de démo (local uniquement). */
export const SUPER_ADMIN = { name: "Super Admin", email: "admin@ar.test" };

type SeedMember = { name: string; email: string; role: "owner" | "manager" | "staff" };

type SeedOrganization = {
  organization: { name: string; slug: string };
  members: SeedMember[];
  restaurant: {
    name: string;
    slug: string;
    currency: string;
    defaultLocale: string;
    enabledLocales: string[];
  };
  menus: readonly SeedMenu[];
};

export const SEED: readonly SeedOrganization[] = [
  {
    organization: { name: "Atlas Food", slug: "atlas" },
    members: [
      { name: "Owner Atlas", email: "owner@atlas.test", role: "owner" },
      { name: "Manager Atlas", email: "manager@atlas.test", role: "manager" },
      { name: "Staff Atlas", email: "staff@atlas.test", role: "staff" },
    ],
    restaurant: {
      name: "Atlas Marrakech",
      slug: "atlas-marrakech",
      currency: "MAD",
      defaultLocale: "fr",
      enabledLocales: ["fr", "ar", "en"],
    },
    menus: ATLAS_MENUS,
  },
  {
    organization: { name: "Babel Group", slug: "babel" },
    members: [{ name: "Owner Babel", email: "owner@babel.test", role: "owner" }],
    restaurant: {
      name: "Babel Paris",
      slug: "babel-paris",
      currency: "EUR",
      defaultLocale: "fr",
      enabledLocales: ["fr", "en"],
    },
    menus: BABEL_MENUS,
  },
];

/** Journal du seed (console par défaut ; silencieux dans les tests). */
export type SeedLog = (line: string) => void;

/** Compte email + mot de passe (créé s'il manque) ; renvoie son id. */
async function ensureUser(
  db: SeedDb,
  seedUser: { name: string; email: string },
  passwordHash: string,
): Promise<string> {
  const existing = (
    await db.select({ id: user.id }).from(user).where(eq(user.email, seedUser.email)).limit(1)
  )[0]?.id;
  if (existing) return existing;

  const userId = crypto.randomUUID();
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.insert(user).values({
      id: userId,
      name: seedUser.name,
      email: seedUser.email,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });
    // Compte "credential" : même format que l'inscription email + mot de passe de Better Auth.
    await tx.insert(account).values({
      id: crypto.randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    });
  });
  return userId;
}

async function ensureOrganization(db: SeedDb, item: SeedOrganization): Promise<string> {
  const existing = (
    await db
      .select({ id: organization.id })
      .from(organization)
      .where(eq(organization.slug, item.organization.slug))
      .limit(1)
  )[0]?.id;
  if (existing) return existing;
  const id = crypto.randomUUID();
  await db.insert(organization).values({ id, ...item.organization, createdAt: new Date() });
  return id;
}

async function ensureMember(
  db: SeedDb,
  organizationId: string,
  userId: string,
  role: SeedMember["role"],
): Promise<void> {
  const existing = await db
    .select({ id: member.id })
    .from(member)
    .where(and(eq(member.organizationId, organizationId), eq(member.userId, userId)))
    .limit(1);
  if (existing.length > 0) return;
  await db.insert(member).values({
    id: crypto.randomUUID(),
    organizationId,
    userId,
    role,
    createdAt: new Date(),
  });
}

async function ensureRestaurant(
  db: SeedDb,
  organizationId: string,
  restaurant: SeedOrganization["restaurant"],
): Promise<string> {
  const existing = (
    await db
      .select({ id: restaurants.id })
      .from(restaurants)
      .where(eq(restaurants.slug, restaurant.slug))
      .limit(1)
  )[0]?.id;
  if (existing) {
    await db
      .update(restaurants)
      .set({ ...restaurant, isPublished: true })
      .where(eq(restaurants.id, existing));
    return existing;
  }
  const id = crypto.randomUUID();
  await db.insert(restaurants).values({ id, organizationId, isPublished: true, ...restaurant });
  return id;
}

/** Id de la ligne dont le nom FR vaut `nameFr` parmi `rows`, sinon undefined. */
function findByFrenchName(
  rows: { id: string; name: schema.LocalizedText }[],
  nameFr: string,
): string | undefined {
  return rows.find((row) => row.name.fr === nameFr)?.id;
}

/**
 * Crée ou met à jour menus → catégories → plats d'un restaurant, d'après leur nom FR dans leur
 * parent. La position suit l'ordre des données.
 */
async function upsertMenus(
  db: SeedDb,
  organizationId: string,
  restaurantId: string,
  seedMenus: readonly SeedMenu[],
): Promise<DemoPhotoTarget[]> {
  const photoTargets: DemoPhotoTarget[] = [];
  const existingMenus = await db
    .select({ id: menus.id, name: menus.name })
    .from(menus)
    .where(and(eq(menus.organizationId, organizationId), eq(menus.restaurantId, restaurantId)));

  for (const [menuPosition, seedMenu] of seedMenus.entries()) {
    const menuFields = { name: seedMenu.name, isActive: seedMenu.isActive, position: menuPosition };
    let menuId = findByFrenchName(existingMenus, seedMenu.name.fr);
    if (menuId) {
      await db.update(menus).set(menuFields).where(eq(menus.id, menuId));
    } else {
      menuId = crypto.randomUUID();
      await db.insert(menus).values({ id: menuId, organizationId, restaurantId, ...menuFields });
    }

    const existingCategories = await db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(and(eq(categories.organizationId, organizationId), eq(categories.menuId, menuId)));

    for (const [categoryPosition, seedCategory] of seedMenu.categories.entries()) {
      const categoryFields = {
        name: seedCategory.name,
        description: seedCategory.description ?? null,
        position: categoryPosition,
      };
      let categoryId = findByFrenchName(existingCategories, seedCategory.name.fr);
      if (categoryId) {
        await db.update(categories).set(categoryFields).where(eq(categories.id, categoryId));
      } else {
        categoryId = crypto.randomUUID();
        await db
          .insert(categories)
          .values({ id: categoryId, organizationId, menuId, ...categoryFields });
      }

      const existingDishes = await db
        .select({ id: dishes.id, name: dishes.name, imageKey: dishes.imageKey })
        .from(dishes)
        .where(and(eq(dishes.organizationId, organizationId), eq(dishes.categoryId, categoryId)));

      for (const [dishPosition, seedDish] of seedCategory.dishes.entries()) {
        const dishFields = {
          name: seedDish.name,
          description: seedDish.description,
          priceCents: seedDish.priceCents,
          isAvailable: seedDish.isAvailable ?? true,
          position: dishPosition,
        };
        let dishId = findByFrenchName(existingDishes, seedDish.name.fr);
        if (dishId) {
          await db.update(dishes).set(dishFields).where(eq(dishes.id, dishId));
        } else {
          dishId = crypto.randomUUID();
          await db.insert(dishes).values({ id: dishId, organizationId, categoryId, ...dishFields });
        }
        const imageKey = existingDishes.find((dish) => dish.id === dishId)?.imageKey ?? null;
        photoTargets.push({ dishId, photo: seedDish.photo, imageKey });
      }
    }
  }
  return photoTargets;
}

/** Remplit la base LOCALE avec les données de démo (idempotent). */
export async function seedDatabase(db: SeedDb, log: SeedLog = console.log): Promise<void> {
  const passwordHash = await hashPassword(DEV_PASSWORD);

  for (const item of SEED) {
    const organizationId = await ensureOrganization(db, item);
    log(`${item.organization.name} (/app/${item.organization.slug})`);

    let ownerId: string | undefined;
    for (const seedMember of item.members) {
      const userId = await ensureUser(db, seedMember, passwordHash);
      await ensureMember(db, organizationId, userId, seedMember.role);
      if (seedMember.role === "owner") ownerId ??= userId;
      log(`  - ${seedMember.role.padEnd(7)} ${seedMember.email} / ${DEV_PASSWORD}`);
    }
    if (!ownerId) throw new Error(`Seed : aucun owner pour ${item.organization.slug}.`);

    const restaurantId = await ensureRestaurant(db, organizationId, item.restaurant);
    const photoTargets = await upsertMenus(db, organizationId, restaurantId, item.menus);
    // Contexte de l'owner (seed local de confiance) : mêmes contrôles que l'action d'upload.
    const ctx: TenantContext = Object.freeze({ organizationId, userId: ownerId, role: "owner" });
    const photos = await syncDemoPhotos(ctx, photoTargets);
    log(
      `  Photos d'exemple : ${photos.created} créée(s), ${photos.reused} réutilisée(s), ${photos.removed} retirée(s)`,
    );
    const visibleDishes = item.menus
      .filter((menu) => menu.isActive)
      .flatMap((menu) => menu.categories.flatMap((category) => category.dishes)).length;
    log(`  Menu public : /fr/m/${item.restaurant.slug} (${visibleDishes} plats visibles)`);
  }

  // Super admin : seul endroit de tout le repo qui écrit is_super_admin (base locale uniquement).
  const adminId = await ensureUser(db, SUPER_ADMIN, passwordHash);
  await db.update(user).set({ isSuperAdmin: true }).where(eq(user.id, adminId));
  log(`Back-office (/admin)\n  - super_admin ${SUPER_ADMIN.email} / ${DEV_PASSWORD}`);
}
