import type { Instrumentation } from "next";

/**
 * Exécuté une fois au démarrage du serveur Next.js (next start / next dev).
 *  1. Valide la configuration du stockage : une STORAGE_LOCAL_PATH relative ou située dans le
 *     dossier de build fait échouer le démarrage avec un message clair, au lieu de perdre les
 *     fichiers uploadés au prochain déploiement.
 *  2. Active Sentry (erreurs serveur) si SENTRY_DSN est définie ; sinon rien n'est envoyé.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Pas pendant `next build` : le build ne lit ni n'écrit de fichiers stockés.
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  const { assertStorageConfig } = await import("@/lib/storage");
  assertStorageConfig();

  if (process.env.SENTRY_DSN) {
    const Sentry = await import("@sentry/nextjs");
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV,
      // Pas de données personnelles (IP, cookies, en-têtes) : comportement par défaut du SDK,
      // ne pas activer l'option de collecte des données utilisateur.
      // Erreurs uniquement : pas de traces de performance (quota et coût).
      tracesSampleRate: 0,
    });
  }
}

/** Erreurs des Server Components, actions et routes : transmises à Sentry si configuré. */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!process.env.SENTRY_DSN || process.env.NEXT_RUNTIME !== "nodejs") return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
};
