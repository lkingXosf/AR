/**
 * Traitement d'un import (serveur uniquement, lancé après la réponse par after()) :
 * lecture du document → extraction Claude → traduction facultative → « à vérifier ».
 * Chaque étape met à jour le statut et la progression, lus par la route de suivi (polling).
 */
import Anthropic from "@anthropic-ai/sdk";

import { isLocale, type Locale } from "@/i18n/config";
import {
  AiUnavailableError,
  extractMenu,
  MenuExtractionError,
  translateMenuTexts,
  type MenuSourceContent,
} from "@/lib/ai";
import type { TenantContext } from "@/lib/db/tenant";
import { getStorage } from "@/lib/storage";

import { getImport, getImportRestaurant, updateImport } from "./repository";
import { imagesToContent } from "./sources/image";
import { pdfsToContent } from "./sources/pdf";
import { spreadsheetToContent } from "./sources/spreadsheet";
import { urlToContent, UrlSourceError } from "./sources/url";
import type { ExtractedMenu } from "./types";

/** Code d'erreur stable stocké sur l'import (traduit côté interface). */
function errorCode(error: unknown): string {
  if (error instanceof AiUnavailableError) return "AI_UNAVAILABLE";
  if (error instanceof MenuExtractionError) return `EXTRACTION_${error.code}`;
  if (error instanceof UrlSourceError) return error.code;
  if (error instanceof Anthropic.RateLimitError) return "AI_BUSY";
  if (error instanceof Anthropic.APIError) return "AI_ERROR";
  return "UNKNOWN";
}

async function readFiles(keys: string[]): Promise<{ name: string; data: Uint8Array }[]> {
  const storage = getStorage();
  const files = await Promise.all(
    keys.map(async (key) => ({
      name: key.slice(key.lastIndexOf("/") + 1),
      data: await storage.get(key),
    })),
  );
  return files.flatMap((file) => (file.data ? [{ name: file.name, data: file.data }] : []));
}

export async function runImport(ctx: TenantContext, importId: string): Promise<void> {
  try {
    const job = await getImport(ctx, importId);
    const restaurant = await getImportRestaurant(ctx, job.restaurantId);
    await updateImport(ctx, importId, { status: "reading", progress: 10 });

    const files = await readFiles(job.fileKeys);
    let content: MenuSourceContent;
    let pageCount = Math.max(files.length, 1);
    switch (job.source) {
      case "image":
        content = await imagesToContent(files.map((file) => file.data));
        break;
      case "pdf":
        content = pdfsToContent(files.map((file) => file.data));
        break;
      case "spreadsheet":
        content = await spreadsheetToContent(files[0]!);
        pageCount = 1;
        break;
      case "url":
        content = await urlToContent(job.sourceUrl ?? "");
        pageCount = 1;
        break;
    }

    await updateImport(ctx, importId, { status: "extracting", progress: 35 });
    const extracted = await extractMenu(content, pageCount);
    const menu: ExtractedMenu = {
      language: extracted.language,
      currency: extracted.currency ?? restaurant.currency,
      categories: extracted.categories.map((category) => ({
        name: category.name,
        dishes: category.dishes.map((dish) => ({
          name: dish.name,
          description: dish.description,
          price: dish.priceCents,
          page: dish.page,
          confidence: dish.confidence,
        })),
      })),
    };

    const targets = restaurant.enabledLocales.filter(isLocale).filter((l) => l !== menu.language);
    if (job.translate && targets.length > 0) {
      await updateImport(ctx, importId, { status: "translating", progress: 75 });
      await addTranslations(menu, targets);
    }

    await updateImport(ctx, importId, {
      status: "needs_review",
      progress: 100,
      result: menu,
      error: null,
    });
  } catch (error) {
    const code = errorCode(error);
    if (code === "UNKNOWN" || code === "AI_ERROR") console.error("[menu-import]", importId, error);
    await updateImport(ctx, importId, { status: "failed", error: code }).catch(() => undefined);
  }
}

/** Traduit noms et descriptions vers les autres langues du restaurant (en place). */
async function addTranslations(menu: ExtractedMenu, targets: Locale[]): Promise<void> {
  const items = menu.categories.flatMap((category, c) => [
    { id: `c${c}`, text: category.name },
    ...category.dishes.flatMap((dish, d) => [
      { id: `c${c}d${d}n`, text: dish.name },
      { id: `c${c}d${d}t`, text: dish.description },
    ]),
  ]);
  const translated = await translateMenuTexts(items, menu.language, targets);

  menu.categories.forEach((category, c) => {
    category.translations = translated.get(`c${c}`) ?? {};
    category.dishes.forEach((dish, d) => {
      const names = translated.get(`c${c}d${d}n`) ?? {};
      const descriptions = translated.get(`c${c}d${d}t`) ?? {};
      dish.translations = Object.fromEntries(
        targets
          .filter((locale) => names[locale])
          .map((locale) => [
            locale,
            { name: names[locale]!, description: descriptions[locale] ?? "" },
          ]),
      );
    });
  });
}
