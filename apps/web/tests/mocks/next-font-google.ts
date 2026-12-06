/**
 * Remplace next/font/google dans les tests (alias de vitest.config.ts) : next/font n'existe
 * qu'à la compilation par Next. Chaque police renvoie des noms de classes et de variables fixes.
 */
type FontResult = { className: string; variable: string; style: { fontFamily: string } };

function font(name: string) {
  return (): FontResult => ({ className: name, variable: name, style: { fontFamily: name } });
}

export const Instrument_Sans = font("menu-sans");
export const Fraunces = font("menu-display");
export const IBM_Plex_Sans_Arabic = font("menu-arabic");
export const Geist = font("geist-sans");
export const Geist_Mono = font("geist-mono");
