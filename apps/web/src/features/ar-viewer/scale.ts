/**
 * Échelle à appliquer au modèle pour qu'il apparaisse à sa TAILLE RÉELLE en AR.
 *
 * Les .glb sont en mètres, mais leurs dimensions sont souvent arbitraires (un plat modélisé
 * à 1 m ou à 6 cm). On mesure la plus grande dimension horizontale du modèle (x ou z) et on la
 * ramène à `realWidthCm` (colonne dishes.real_width_cm / dish_models).
 *
 * @returns facteur d'échelle uniforme, ou null si les données sont inutilisables.
 */
export function realScaleFactor(
  dimensions: { x: number; y: number; z: number },
  realWidthCm: number | null | undefined,
): number | null {
  if (!realWidthCm || realWidthCm <= 0) return null;
  const modelWidthM = Math.max(dimensions.x, dimensions.z);
  if (!Number.isFinite(modelWidthM) || modelWidthM <= 0) return null;
  const factor = realWidthCm / 100 / modelWidthM;
  // Garde-fou : un facteur absurde signale un modèle cassé, on garde l'échelle d'origine.
  return factor > 1e-4 && factor < 1e4 ? factor : null;
}
