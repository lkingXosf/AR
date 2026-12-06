"use server";

/**
 * Server actions de l'import de menus par IA (rôle manager). Ordre imposé :
 * requireTenant(orgSlug, "manager") → validation → repository / stockage.
 */
import { after } from "next/server";
import { z } from "zod";

import { isAiConfigured } from "@/lib/ai";
import {
  appErrorCode,
  fail,
  invalidInput,
  ok,
  type ActionResult,
  type CommonActionError,
} from "@/lib/actions";
import { requireTenant } from "@/lib/db/tenant";
import type { LocalizedText } from "@/lib/localized-text";
import { getStorage, tenantStorageKey } from "@/lib/storage";

import { toImportJob } from "./job";
import { runImport } from "./process";
import { getImport, getImportRestaurant, importIntoMenu, insertImport } from "./repository";
import { IMPORT_TOTAL_MAX_BYTES, isWebUrl, validateImportFiles } from "./rules";
import { confirmImportSchema } from "./schemas";
import { isFetchableUrl } from "./sources/network";
import { IMPORT_SOURCES, type MenuImportJob } from "./types";

export type StartImportError =
  CommonActionError | "AI_UNAVAILABLE" | "FILE_TOO_LARGE" | "UNSUPPORTED_FILE" | "URL_BLOCKED";

async function guarded<T, E extends string>(
  run: () => Promise<ActionResult<T, E>>,
): Promise<ActionResult<T, E | CommonActionError>> {
  try {
    return await run();
  } catch (error) {
    const code = appErrorCode(error);
    if (code) return fail(code);
    throw error;
  }
}

/** Nom de fichier sûr pour une clé de stockage. */
const safeName = (name: string) =>
  name
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^[-.]+/, "")
    .slice(-80) || "fichier";

/**
 * Démarre un import (FormData : restaurantId, source, translate, url? ou files[]).
 * Les fichiers sont rangés en PRIVÉ ; l'analyse tourne après la réponse (after()).
 */
export async function startMenuImport(
  orgSlug: string,
  form: FormData,
): Promise<ActionResult<MenuImportJob, StartImportError>> {
  return guarded(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = z
      .object({
        restaurantId: z.uuid(),
        source: z.enum(IMPORT_SOURCES),
        translate: z.enum(["true", "false"]).transform((value) => value === "true"),
      })
      .safeParse({
        restaurantId: form.get("restaurantId"),
        source: form.get("source"),
        translate: form.get("translate") ?? "false",
      });
    if (!parsed.success) return invalidInput(parsed.error);
    const { restaurantId, source, translate } = parsed.data;

    await getImportRestaurant(ctx, restaurantId); // 404 si le restaurant n'est pas à l'organisation
    if (!isAiConfigured()) return fail("AI_UNAVAILABLE");

    const importId = crypto.randomUUID();
    let sourceUrl: string | null = null;
    const fileKeys: string[] = [];

    if (source === "url") {
      const raw = String(form.get("url") ?? "");
      if (!isWebUrl(raw)) return fail("INVALID_INPUT");
      if (!isFetchableUrl(raw)) return fail("URL_BLOCKED");
      sourceUrl = raw.trim();
    } else {
      const files = form.getAll("files").filter((file): file is File => file instanceof File);
      const problem = validateImportFiles(source, files);
      if (problem)
        return fail(
          problem.key === "fileTooLarge"
            ? "FILE_TOO_LARGE"
            : problem.key === "fileInvalid"
              ? "UNSUPPORTED_FILE"
              : "INVALID_INPUT",
        );
      if (files.reduce((sum, file) => sum + file.size, 0) > IMPORT_TOTAL_MAX_BYTES) {
        return fail("FILE_TOO_LARGE");
      }
      const storage = getStorage();
      for (const [index, file] of files.entries()) {
        const key = tenantStorageKey(
          ctx,
          restaurantId,
          "imports",
          importId,
          `${index + 1}-${safeName(file.name)}`,
        );
        await storage.put(key, new Uint8Array(await file.arrayBuffer()), {
          contentType: file.type,
        });
        fileKeys.push(key);
      }
    }

    await insertImport(ctx, { id: importId, restaurantId, source, sourceUrl, fileKeys, translate });
    // TODO(billing) : consommer le quota « imports IA » du mois (checkQuota) avant l'analyse.
    after(() => runImport(ctx, importId));
    return ok(toImportJob(await getImport(ctx, importId)));
  });
}

const NEW_MENU_NAME: LocalizedText = {
  fr: "Menu importé",
  ar: "قائمة مستوردة",
  en: "Imported menu",
};

/**
 * Importe le menu VÉRIFIÉ en une transaction : catégories et plats ajoutés à la suite du menu
 * choisi, ou dans un nouveau menu. Chaque texte est enregistré dans la langue du document,
 * plus ses traductions automatiques.
 */
export async function confirmMenuImport(
  orgSlug: string,
  input: unknown,
): Promise<ActionResult<{ dishCount: number; menuId: string }, CommonActionError | "NOT_READY">> {
  return guarded(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = confirmImportSchema.safeParse(input);
    if (!parsed.success) return invalidInput(parsed.error);
    const { importId, menuId, menu } = parsed.data;

    const job = await getImport(ctx, importId);
    if (job.status !== "needs_review") return fail("NOT_READY");

    const language = menu.language;
    const result = await importIntoMenu(ctx, {
      importId,
      restaurantId: job.restaurantId,
      menuId,
      newMenuName: NEW_MENU_NAME,
      categories: menu.categories.map((category) => ({
        name: { ...category.translations, [language]: category.name },
        dishes: category.dishes.map((dish) => {
          const descriptions = Object.fromEntries(
            Object.entries(dish.translations ?? {})
              .filter(([, value]) => value?.description)
              .map(([locale, value]) => [locale, value!.description]),
          );
          if (dish.description) descriptions[language] = dish.description;
          return {
            name: {
              ...Object.fromEntries(
                Object.entries(dish.translations ?? {})
                  .filter(([, value]) => value?.name)
                  .map(([locale, value]) => [locale, value!.name]),
              ),
              [language]: dish.name,
            },
            description: Object.keys(descriptions).length > 0 ? descriptions : null,
            priceCents: dish.price,
          };
        }),
      })),
    });
    return ok(result);
  });
}
