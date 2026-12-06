/**
 * Enregistrement d'un modèle produit par le worker GPU (features/model-generation), serveur
 * uniquement. L'appelant a déjà fait requireTenant(…, "manager") et vérifié le quota.
 */
import type { TenantContext } from "@/lib/db/tenant";

import { insertModel, updateModel } from "./repository";

export async function registerGeneratedModel(
  ctx: TenantContext,
  input: {
    restaurantId: string;
    dishId: string;
    fileKey: string;
    fileName: string;
    sizeBytes: number;
    realWidthCm: number | null;
  },
): Promise<string> {
  const { dishId, ...values } = input;
  const id = await insertModel(ctx, { ...values, source: "generated" });
  // Associe au plat (vérifie plat ∈ restaurant ∈ organisation, détache l'ancien modèle).
  await updateModel(ctx, id, { dishId });
  return id;
}
