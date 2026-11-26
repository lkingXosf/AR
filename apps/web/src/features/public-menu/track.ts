"use client";

/** Événements de statistiques du menu public (table d'événements, phase 2 côté plateforme). */
export type MenuEvent =
  | { type: "menu_view"; slug: string; locale: string }
  | { type: "dish_view"; slug: string; dishId: string }
  | { type: "ar_open"; slug: string; dishId: string };

/**
 * Envoie un événement sans bloquer l'interface. Pas d'envoi pour le restaurant de démo.
 * TODO(analytics) : brancher sur la route d'enregistrement des événements de la plateforme,
 * ex. navigator.sendBeacon("/api/events", JSON.stringify(event)).
 */
export function track(event: MenuEvent): void {
  if (event.slug === "demo") return;
  if (process.env.NODE_ENV === "development") console.debug("[track]", event);
}
