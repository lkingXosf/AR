// Intégration Claude (serveur uniquement) : client, extraction et traduction de menus.
export { AiUnavailableError, getAnthropic, isAiConfigured, menuModel } from "./client";
export {
  extractMenu,
  extractedMenuSchema,
  MenuExtractionError,
  type ExtractedMenuOutput,
  type MenuSourceContent,
} from "./menu-extraction";
export { translateMenuTexts, type TranslationInput } from "./menu-translation";
