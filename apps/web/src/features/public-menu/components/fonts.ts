import { Fraunces, IBM_Plex_Sans_Arabic, Instrument_Sans } from "next/font/google";

/**
 * Typographie du menu public : une sans chaleureuse pour l'interface, une serif à l'allure
 * de carte imprimée pour le nom du restaurant seulement, et une sans arabe dessinée pour
 * l'écran (l'arabe n'est pas couvert par les deux autres).
 */
export const menuSans = Instrument_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--menu-font-sans",
  display: "swap",
});

export const menuDisplay = Fraunces({
  subsets: ["latin", "latin-ext"],
  weight: ["500"],
  variable: "--menu-font-display",
  display: "swap",
});

/** Non préchargée : sous-ensemble arabe seul, téléchargé uniquement si du texte arabe s'affiche. */
export const menuArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  variable: "--menu-font-arabic",
  display: "swap",
  preload: false,
});

export const menuFontVariables = `${menuSans.variable} ${menuDisplay.variable} ${menuArabic.variable}`;
