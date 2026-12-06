import { getImportStatus } from "@/features/menu-import";
import { appErrorCode } from "@/lib/actions";

/**
 * Suivi d'un import de menu (polling de l'interface) : GET /api/menu-imports/{id}?org={slug}.
 * Le slug sert seulement à choisir l'organisation : l'appartenance est vérifiée par
 * requireTenant ; un import d'une autre organisation donne 404.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/menu-imports/[id]">) {
  const { id } = await ctx.params;
  const org = new URL(request.url).searchParams.get("org");
  if (!org) return Response.json({ error: "INVALID_INPUT" }, { status: 400 });
  try {
    const job = await getImportStatus(org, id);
    return Response.json(job, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const code = appErrorCode(error);
    if (!code) throw error;
    const status = code === "UNAUTHENTICATED" ? 401 : 404;
    return Response.json({ error: code }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
