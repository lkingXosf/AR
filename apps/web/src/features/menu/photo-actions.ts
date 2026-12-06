"use server";

/**
 * Photos des plats (issue « Stockage : upload des photos ») :
 *  - uploadDishPhoto : contrôle du type et de la taille, RÉ-ENCODAGE (sharp) en WebP
 *    1600 px max, sans métadonnées (EXIF, GPS), puis rangement sous
 *    {organizationId}/{restaurantId}/public/dishes/{uuid}.webp ;
 *  - setDishPhoto : associe (ou retire) la photo d'un plat et supprime l'ancienne.
 * Ordre imposé : requireTenant(orgSlug, "manager") → validation → repository / stockage.
 */
import { z } from "zod";

import { appErrorCode, fail, ok, type ActionResult, type CommonActionError } from "@/lib/actions";
import { assertRestaurantInTenant, requireTenant } from "@/lib/db/tenant";
import { getStorage, parseStorageKey, PUBLIC_SEGMENT, tenantStorageKey } from "@/lib/storage";

import { DISH_PHOTO_MAX_BYTES, DISH_PHOTO_TYPES, reencodeDishPhoto } from "./photo";
import { getDishRestaurantId, setDishImageKey } from "./repository";

export type DishPhotoError = CommonActionError | "FILE_TOO_LARGE" | "UNSUPPORTED_FILE";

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

/** Envoie une photo de plat (FormData : restaurantId, file). Renvoie sa clé et son URL. */
export async function uploadDishPhoto(
  orgSlug: string,
  form: FormData,
): Promise<ActionResult<{ key: string; url: string }, DishPhotoError>> {
  return guarded(async () => {
    const ctx = await requireTenant(orgSlug, "manager");

    const restaurantId = z.uuid().safeParse(form.get("restaurantId"));
    const file = form.get("file");
    if (!restaurantId.success || !(file instanceof File)) return fail("INVALID_INPUT");
    if (file.size > DISH_PHOTO_MAX_BYTES) return fail("FILE_TOO_LARGE");
    if (!DISH_PHOTO_TYPES.has(file.type)) return fail("UNSUPPORTED_FILE");

    await assertRestaurantInTenant(ctx, restaurantId.data);

    const encoded = await reencodeDishPhoto(new Uint8Array(await file.arrayBuffer()));
    if (!encoded) return fail("UNSUPPORTED_FILE");

    const key = tenantStorageKey(
      ctx,
      restaurantId.data,
      PUBLIC_SEGMENT,
      "dishes",
      `${crypto.randomUUID()}.webp`,
    );
    const storage = getStorage();
    await storage.put(key, encoded, { contentType: "image/webp" });
    // TODO(storage) : purger les photos envoyées mais jamais associées à un plat.
    return ok({ key, url: storage.getUrl(key) });
  });
}

const setDishPhotoSchema = z.object({
  dishId: z.uuid(),
  imageKey: z.string().min(1).max(512).nullable(),
});

/** Associe une photo envoyée par uploadDishPhoto à un plat (null : retire la photo). */
export async function setDishPhoto(
  orgSlug: string,
  input: unknown,
): Promise<ActionResult<{ url: string | null }, CommonActionError>> {
  return guarded(async () => {
    const ctx = await requireTenant(orgSlug, "manager");
    const parsed = setDishPhotoSchema.safeParse(input);
    if (!parsed.success) return fail("INVALID_INPUT");
    const { dishId, imageKey } = parsed.data;

    const storage = getStorage();
    if (imageKey) {
      // La clé doit être une photo PUBLIQUE du restaurant du plat, dans cette organisation,
      // et exister : jamais une clé arbitraire envoyée par le client.
      const restaurantId = await getDishRestaurantId(ctx, dishId);
      let parsedKey: ReturnType<typeof parseStorageKey>;
      try {
        parsedKey = parseStorageKey(imageKey);
      } catch {
        return fail("INVALID_INPUT");
      }
      if (
        parsedKey.organizationId !== ctx.organizationId ||
        parsedKey.restaurantId !== restaurantId ||
        !parsedKey.isPublic ||
        !imageKey.includes(`/${PUBLIC_SEGMENT}/dishes/`) ||
        (await storage.get(imageKey)) === null
      ) {
        return fail("INVALID_INPUT");
      }
    }

    const { previousKey } = await setDishImageKey(ctx, dishId, imageKey);
    if (previousKey && previousKey !== imageKey) {
      // Ancienne photo du même plat : suppression best effort (déjà détachée en base).
      await storage.delete(previousKey).catch(() => undefined);
    }
    return ok({ url: imageKey ? storage.getUrl(imageKey) : null });
  });
}
