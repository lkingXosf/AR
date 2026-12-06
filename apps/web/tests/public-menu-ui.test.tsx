/**
 * Page publique du menu (UI, issue #32) : rendu serveur dans les 3 langues, RTL, plat épuisé,
 * plat sans photo, repli de langue, menu vide, 404 et métadonnées.
 * Le rendu passe par react-dom/server, comme le HTML envoyé au navigateur.
 */
import { renderToString } from "react-dom/server";
import { afterAll, describe, expect, it, vi } from "vitest";

const params = vi.hoisted(() => ({ locale: "fr" }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useParams: () => params,
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => undefined,
}));

import {
  PublicMenuContent,
  publicMenuMetadata,
  PublicMenuNotFound,
  PublicMenuView,
  type PublicMenu,
} from "@/features/public-menu";
import { closePool } from "@/lib/db/client";

afterAll(async () => {
  await closePool();
});

const MENU: PublicMenu = {
  restaurant: {
    name: "Atlas Marrakech",
    slug: "atlas-marrakech",
    currency: "MAD",
    defaultLocale: "fr",
    enabledLocales: ["fr", "ar", "en"],
  },
  menus: [
    {
      id: "m1",
      name: { fr: "Carte", ar: "القائمة", en: "Menu" },
      categories: [
        {
          id: "c1",
          name: { fr: "Entrées", ar: "المقبلات", en: "Starters" },
          description: { fr: "À partager", ar: "للمشاركة", en: "To share" },
          dishes: [
            {
              id: "d1",
              name: { fr: "Harira", ar: "حريرة", en: "Harira" },
              description: { fr: "Soupe aux lentilles", ar: "حساء بالعدس", en: "Lentil soup" },
              priceCents: 2500,
              isAvailable: true,
              imageUrl: "/api/public-menu/atlas-marrakech/dishes/d1/image",
            },
            {
              id: "d2",
              // Pas de traduction arabe : repli sur la langue par défaut (fr).
              name: { fr: "Salade marocaine", en: "Moroccan salad" },
              description: { fr: "Tomates et concombres", en: "Tomatoes and cucumbers" },
              priceCents: 2800,
              isAvailable: true,
              imageUrl: null,
            },
          ],
        },
        {
          id: "c2",
          name: { fr: "Plats", ar: "الأطباق", en: "Mains" },
          description: null,
          dishes: [
            {
              id: "d3",
              name: { fr: "Tanjia", ar: "طنجية", en: "Tanjia" },
              description: { fr: "Bœuf confit", ar: "لحم مطهو", en: "Slow-cooked beef" },
              priceCents: 12000,
              isAvailable: false,
              imageUrl: "/api/public-menu/atlas-marrakech/dishes/d3/image",
            },
          ],
        },
      ],
    },
  ],
};

/** Espaces insécables (fines ou non) ramenées à de simples espaces. */
const normalize = (html: string) => html.replace(/[  ]/g, " ");
const render = (locale: string, menu: PublicMenu = MENU) =>
  normalize(renderToString(<PublicMenuView menu={menu} locale={locale} />));

describe("rendu dans les 3 langues", () => {
  it("français : textes FR, prix Intl en MAD, sens gauche-droite", () => {
    const html = render("fr");
    expect(html).toMatch(/<div[^>]+dir="ltr"[^>]+lang="fr"/);
    expect(html).toContain("Atlas Marrakech");
    expect(html).toContain("Entrées");
    expect(html).toContain("Soupe aux lentilles");
    expect(html).toContain("25 MAD");
    expect(html).toContain("120 MAD");
  });

  it("anglais : textes EN et format de prix anglais", () => {
    const html = render("en");
    expect(html).toMatch(/lang="en"/);
    expect(html).toContain("Starters");
    expect(html).toContain("Lentil soup");
    expect(html).toContain("MAD 25");
  });

  it('arabe : RTL complet, textes AR, chiffres latins, repli FR balisé lang="fr"', () => {
    const html = render("ar");
    expect(html).toMatch(/<div[^>]+dir="rtl"[^>]+lang="ar"/);
    expect(html).toContain("حريرة");
    expect(html).toContain("المقبلات");
    expect(html).toMatch(/25 د\.م\./);
    // « Salade marocaine » n'a pas de version arabe : affichée en français, balisée comme telle.
    expect(html).toMatch(/lang="fr"[^>]*><span[^>]*>Salade marocaine</);
  });

  it("sélecteur des langues activées, langue courante marquée", () => {
    const html = render("ar");
    for (const locale of ["fr", "ar", "en"]) {
      expect(html).toContain(`href="/${locale}/m/atlas-marrakech"`);
    }
    expect(html).toMatch(/aria-current="true"[^>]*>العربية</);
  });

  it("téléphone : bouton compact des langues (code de langue), libellé complet pour les lecteurs d'écran", () => {
    const html = render("fr");
    expect(html).toMatch(/aria-label="Langue : Français"[^>]*>[\s\S]*?>FR</);
    // Plus de barre de langues fixe en bas d'écran.
    expect(html).not.toContain("dock");
  });
});

describe("plats", () => {
  it("épuisé : présent, marqué et badge traduit", () => {
    expect(render("fr")).toMatch(/data-sold-out="true"[\s\S]*Tanjia[\s\S]*Épuisé/);
    expect(render("ar")).toContain("نفد");
    expect(render("en")).toContain("Sold out");
  });

  it("sans photo : aucune image pour ce plat, les autres en next/image dimensionnées", () => {
    const html = render("fr");
    const images = html.match(/<img[^>]*>/g) ?? [];
    expect(images).toHaveLength(2);
    expect(html).not.toContain("Photo : Salade marocaine");
    for (const image of images) {
      expect(image).toContain('loading="lazy"');
      expect(image).toMatch(/sizes="[^"]+"/);
      expect(image).toContain("/_next/image?url=");
    }
  });

  it("chaque plat s'ouvre par un bouton (dialog), aucune action AR affichée", () => {
    const html = render("fr");
    expect(html.match(/<button[^>]*data-dish-id=/g)).toHaveLength(3);
    expect(html).not.toMatch(/Voir en AR/i);
  });
});

describe("états", () => {
  it("menu sans catégorie : message traduit, pas de navigation", () => {
    const empty: PublicMenu = { ...MENU, menus: [] };
    expect(render("fr", empty)).toContain("Le menu n&#x27;est pas encore disponible.");
    expect(render("ar", empty)).toContain("القائمة غير متوفرة بعد.");
    expect(render("fr", empty)).not.toContain("<nav aria-labelledby");
  });

  it("restaurant inconnu : notFound() (404)", async () => {
    await expect(
      PublicMenuContent({ locale: "fr", slug: "restaurant-inconnu" }),
    ).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
  });

  it("page 404 traduite selon la langue de l'URL", () => {
    for (const [locale, title, dir] of [
      ["fr", "Menu introuvable", "ltr"],
      ["ar", "القائمة غير موجودة", "rtl"],
      ["en", "Menu not found", "ltr"],
    ]) {
      params.locale = locale!;
      const html = renderToString(<PublicMenuNotFound />);
      expect(html).toContain(title);
      expect(html).toContain(`dir="${dir}"`);
    }
  });
});

describe("métadonnées", () => {
  it("titre et description traduits, Open Graph au nom du restaurant, noindex", () => {
    const fr = publicMenuMetadata(MENU, "fr");
    expect(fr.title).toBe("Menu · Atlas Marrakech");
    expect(fr.robots).toEqual({ index: false, follow: false });
    expect(fr.openGraph).toMatchObject({ siteName: "Atlas Marrakech", locale: "fr" });

    const ar = publicMenuMetadata(MENU, "ar");
    expect(ar.title).toBe("القائمة · Atlas Marrakech");
    expect(ar.description).toContain("Atlas Marrakech");

    expect(publicMenuMetadata(null, "en").title).toBe("Menu not found");
  });
});
