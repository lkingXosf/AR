import type { SeedMenu } from "./types";

/**
 * Menu de démo de « Babel Paris » (autre organisation, EUR, FR/EN) : volontairement court et
 * différent de celui d'Atlas, pour vérifier à la main qu'aucune donnée ne passe d'une
 * organisation à l'autre.
 */
export const BABEL_MENUS: readonly SeedMenu[] = [
  {
    name: { fr: "Carte", en: "Menu" },
    isActive: true,
    categories: [
      {
        name: { fr: "Bistrot", en: "Bistro" },
        dishes: [
          {
            name: { fr: "Soupe à l'oignon", en: "French onion soup" },
            description: {
              fr: "Gratinée au comté, croûtons maison.",
              en: "Topped with melted Comté and homemade croutons.",
            },
            priceCents: 950,
          },
          {
            name: { fr: "Croque-monsieur", en: "Croque-monsieur" },
            description: {
              fr: "Jambon, béchamel et emmental, salade verte.",
              en: "Ham, béchamel and Emmental, green salad.",
            },
            priceCents: 1250,
          },
        ],
      },
    ],
  },
];
