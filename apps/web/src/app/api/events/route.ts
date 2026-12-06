import { z } from "zod";

import { recordMenuEvent } from "@/features/analytics";
import { clientIp, consumeRateLimit } from "@/lib/rate-limit";

/**
 * Enregistrement des événements ANONYMES du menu public (navigator.sendBeacon) :
 * menu_view, dish_view, ar_open. Sans session ; l'organisation est déduite du slug côté
 * serveur (restaurant publié uniquement). Réponse toujours 204 (sauf entrée invalide ou
 * limite atteinte) : le client ne peut rien apprendre de la base.
 */
const eventSchema = z.object({
  slug: z.string().min(1).max(191),
  type: z.enum(["menu_view", "dish_view", "ar_open"]),
  dishId: z.uuid().optional(),
  qr: z.uuid().optional(),
  locale: z.enum(["fr", "ar", "en"]).optional(),
});

/** 120 événements par minute et par IP : un client normal en envoie quelques-uns. */
const EVENTS_RATE_LIMIT = { max: 120, windowMs: 60_000 };

export async function POST(request: Request) {
  if (!consumeRateLimit(`events:${clientIp(request.headers)}`, EVENTS_RATE_LIMIT)) {
    return new Response(null, { status: 429 });
  }

  let body: unknown;
  try {
    body = JSON.parse((await request.text()).slice(0, 2048));
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) return new Response(null, { status: 400 });

  const { slug, type, dishId, qr, locale } = parsed.data;
  // Un plat est requis pour dish_view / ar_open, interdit pour menu_view.
  if ((type === "menu_view") === Boolean(dishId)) return new Response(null, { status: 400 });

  await recordMenuEvent({ slug, type, dishId, qrCodeId: qr, locale });
  return new Response(null, { status: 204 });
}
