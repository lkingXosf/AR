import { getPublicDishModel } from "@/features/public-menu";
import { getStorage } from "@/lib/storage";
import { fileErrorResponse, fileResponse } from "@/lib/storage/response";

/**
 * Modèle 3D (.glb) d'un plat du menu public, sans session ni organization_id dans l'URL.
 * Servi si le restaurant est publié, le menu actif et le fichier rangé sous
 * {organizationId}/{restaurantId}/public/... de ce restaurant. Tout autre cas : 404.
 */
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/public-menu/[slug]/dishes/[dishId]/model">,
) {
  const { slug, dishId } = await ctx.params;
  const key = await getPublicDishModel(slug, dishId);
  if (!key || !key.endsWith(".glb")) return fileErrorResponse(404, "Modèle introuvable");

  const data = await getStorage().get(key);
  if (!data) return fileErrorResponse(404, "Modèle introuvable");
  return fileResponse(key, data, { isPublic: true });
}
