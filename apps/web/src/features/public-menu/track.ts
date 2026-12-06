"use client";

/** Événements de statistiques du menu public (route /api/events, table menu_events). */
export type MenuEvent =
  | { type: "menu_view"; slug: string; locale: string }
  | { type: "dish_view"; slug: string; dishId: string }
  | { type: "ar_open"; slug: string; dishId: string };

/**
 * Envoie un événement sans bloquer l'interface (sendBeacon survit à la fermeture de la page).
 * Ajoute le QR code scanné (?qr= de l'URL). Rien n'est envoyé pour le menu de démo.
 */
export function track(event: MenuEvent): void {
  if (event.slug === "demo" || typeof window === "undefined") return;
  const qr = new URLSearchParams(window.location.search).get("qr") ?? undefined;
  const body = JSON.stringify({ ...event, ...(qr && { qr }) });
  try {
    const blob = new Blob([body], { type: "application/json" });
    if (navigator.sendBeacon?.("/api/events", blob)) return;
  } catch {
    // Repli ci-dessous.
  }
  void fetch("/api/events", { method: "POST", body, keepalive: true }).catch(() => undefined);
}
