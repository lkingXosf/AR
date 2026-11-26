import type { Locale } from "./config";
import type messages from "../messages/fr.json";

/**
 * Typage de next-intl : les clés de traduction sont vérifiées à la compilation
 * (fr.json est la référence ; ar.json et en.json doivent avoir les mêmes clés).
 */
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
