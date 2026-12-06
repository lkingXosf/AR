/**
 * Exécuté une fois au démarrage du serveur Next.js (next start / next dev).
 * Valide la configuration du stockage : une STORAGE_LOCAL_PATH relative ou située dans le
 * dossier de build fait échouer le démarrage avec un message clair, au lieu de perdre les
 * fichiers uploadés au prochain déploiement.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Pas pendant `next build` : le build ne lit ni n'écrit de fichiers stockés.
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  const { assertStorageConfig } = await import("@/lib/storage");
  assertStorageConfig();
}
