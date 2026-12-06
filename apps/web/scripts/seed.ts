/**
 * pnpm db:seed : données de développement LOCAL (comptes documentés dans le README).
 * - Atlas Food : un owner, un manager et un staff + 1 restaurant dont le menu contient
 *   15 plats de démo en 3 langues (mêmes données que /demo) ;
 * - Babel Group : un owner + 1 restaurant avec un menu vide (pour vérifier l'isolation à la main) ;
 * - un super_admin du back-office /admin (admin@ar.test), membre d'aucune organisation.
 * is_super_admin n'est écrit QUE par ce script (base locale) : jamais par l'app.
 * Idempotent : ce qui existe déjà (organisation, compte, appartenance, restaurant, menu) est conservé,
 * seul ce qui manque est ajouté. Refuse toute base non locale. Jamais de données réelles.
 */
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";

import { DEMO_MENU } from "../src/features/menu/demo-data";
import {
  account,
  categories,
  dishes,
  member,
  menus,
  organization,
  restaurants,
  user,
} from "../src/lib/db/schema";

import { assertLocalDatabase, connect, loadDatabaseUrl } from "./lib/db";

/** Mot de passe de tous les comptes de démo (10 caractères minimum). */
const DEV_PASSWORD = "password1234";

/** Compte super_admin de démo (local uniquement). */
const SUPER_ADMIN = { name: "Super Admin", email: "admin@ar.test" };

type SeedMember = { name: string; email: string; role: "owner" | "manager" | "staff" };

const SEED: {
  organization: { name: string; slug: string };
  members: SeedMember[];
  /** Remplit le menu avec les 15 plats de démo (src/features/menu/demo-data.ts). */
  withDemoDishes?: boolean;
  restaurant: {
    name: string;
    slug: string;
    currency: string;
    defaultLocale: string;
    enabledLocales: string[];
  };
}[] = [
  {
    organization: { name: "Atlas Food", slug: "atlas" },
    members: [
      { name: "Owner Atlas", email: "owner@atlas.test", role: "owner" },
      { name: "Manager Atlas", email: "manager@atlas.test", role: "manager" },
      { name: "Staff Atlas", email: "staff@atlas.test", role: "staff" },
    ],
    withDemoDishes: true,
    restaurant: {
      name: "Atlas Marrakech",
      slug: "atlas-marrakech",
      currency: "MAD",
      defaultLocale: "fr",
      enabledLocales: ["fr", "ar", "en"],
    },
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
  },
];

const url = loadDatabaseUrl();
assertLocalDatabase(url);
const { db, close } = await connect(url);

/** Compte email + mot de passe (créé s'il manque) ; renvoie son id. */
async function ensureUser(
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

try {
  const passwordHash = await hashPassword(DEV_PASSWORD);

  for (const item of SEED) {
    const now = new Date();

    // Organisation
    let organizationId = (
      await db
        .select({ id: organization.id })
        .from(organization)
        .where(eq(organization.slug, item.organization.slug))
        .limit(1)
    )[0]?.id;
    if (!organizationId) {
      organizationId = crypto.randomUUID();
      await db
        .insert(organization)
        .values({ id: organizationId, ...item.organization, createdAt: now });
    }
    console.log(`${item.organization.name} (/app/${item.organization.slug})`);

    // Comptes et appartenances
    for (const seedMember of item.members) {
      const userId = await ensureUser(seedMember, passwordHash);

      const isMember = await db
        .select({ id: member.id })
        .from(member)
        .where(and(eq(member.organizationId, organizationId), eq(member.userId, userId)))
        .limit(1);
      if (isMember.length === 0) {
        await db.insert(member).values({
          id: crypto.randomUUID(),
          organizationId,
          userId,
          role: seedMember.role,
          createdAt: now,
        });
      }
      console.log(`  - ${seedMember.role.padEnd(7)} ${seedMember.email} / ${DEV_PASSWORD}`);
    }

    // Restaurant
    const existingRestaurant = await db
      .select({ id: restaurants.id })
      .from(restaurants)
      .where(eq(restaurants.slug, item.restaurant.slug))
      .limit(1);
    let restaurantId = existingRestaurant[0]?.id;
    if (!restaurantId) {
      restaurantId = crypto.randomUUID();
      await db
        .insert(restaurants)
        .values({ id: restaurantId, organizationId, isPublished: true, ...item.restaurant });
    }

    // Menu principal
    let menuId = (
      await db
        .select({ id: menus.id })
        .from(menus)
        .where(eq(menus.restaurantId, restaurantId))
        .limit(1)
    )[0]?.id;
    if (!menuId) {
      menuId = crypto.randomUUID();
      await db.insert(menus).values({
        id: menuId,
        organizationId,
        restaurantId,
        name: { fr: "Carte", ar: "القائمة", en: "Menu" },
      });
    }

    // Plats de démo (issue #10) : seulement si le menu n'a encore aucune catégorie.
    if (item.withDemoDishes) {
      const hasCategories = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.menuId, menuId))
        .limit(1);
      if (hasCategories.length === 0) {
        let dishCount = 0;
        await db.transaction(async (tx) => {
          for (const [categoryIndex, category] of DEMO_MENU.categories.entries()) {
            const categoryId = crypto.randomUUID();
            await tx.insert(categories).values({
              id: categoryId,
              organizationId,
              menuId,
              name: category.name,
              description: Object.keys(category.description).length ? category.description : null,
              position: categoryIndex,
            });
            for (const [dishIndex, dish] of category.dishes.entries()) {
              await tx.insert(dishes).values({
                organizationId,
                categoryId,
                name: dish.name,
                description: Object.keys(dish.description).length ? dish.description : null,
                priceCents: dish.price,
                isAvailable: dish.isAvailable,
                position: dishIndex,
              });
              dishCount += 1;
            }
          }
        });
        console.log(`  - menu de démo : ${dishCount} plats (fr / ar / en)`);
      }
    }
  }

  // Super admin : seul endroit de tout le repo qui écrit is_super_admin (base locale uniquement).
  const adminId = await ensureUser(SUPER_ADMIN, passwordHash);
  await db.update(user).set({ isSuperAdmin: true }).where(eq(user.id, adminId));
  console.log(`Back-office (/admin)
  - super_admin ${SUPER_ADMIN.email} / ${DEV_PASSWORD}`);
} finally {
  await close();
}
