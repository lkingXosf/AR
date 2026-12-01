import { getStoredFileOwner } from "@/lib/db/files";
import { requireTenant } from "@/lib/db/tenant";
import { ForbiddenError, UnauthenticatedError } from "@/lib/errors";
import { contentTypeFor, getStorage, parseStorageKey } from "@/lib/storage";

/**
 * Fichiers stockés, servis après contrôle d'accès (voir docs/security.md, section Fichiers).
 *  - clé {organizationId}/{restaurantId}/public/... d'un restaurant PUBLIÉ : accès public ;
 *  - tout autre fichier : requireTenant() sur l'organisation propriétaire (membre, tout rôle).
 * Une organisation ou un fichier inaccessible répond 404, comme un fichier absent : on ne
 * révèle pas son existence.
 */

/** En-têtes communs : jamais d'interprétation du contenu par le navigateur. */
const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  // Un fichier ouvert directement ne peut ni exécuter de script ni charger de ressource.
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "Cross-Origin-Resource-Policy": "same-origin",
} as const;

function errorResponse(status: 400 | 401 | 404, error: string): Response {
  return Response.json(
    { error },
    { status, headers: { ...SECURITY_HEADERS, "Cache-Control": "no-store" } },
  );
}

export async function GET(_request: Request, ctx: RouteContext<"/api/files/[...path]">) {
  // Les segments arrivent décodés (%2e%2e -> ..) : la validation porte sur la clé décodée.
  const key = (await ctx.params).path.join("/");

  let parsed: ReturnType<typeof parseStorageKey>;
  try {
    parsed = parseStorageKey(key);
  } catch {
    return errorResponse(400, "Chemin de fichier invalide");
  }

  const owner = await getStoredFileOwner(parsed.organizationId, parsed.restaurantId);
  if (!owner) return errorResponse(404, "Fichier introuvable");

  const isPublic = parsed.isPublic && owner.isPublished;
  if (!isPublic) {
    try {
      await requireTenant(owner.orgSlug);
    } catch (error) {
      if (error instanceof UnauthenticatedError) {
        return errorResponse(401, "Authentification requise");
      }
      if (error instanceof ForbiddenError) return errorResponse(404, "Fichier introuvable");
      throw error;
    }
  }

  const data = await getStorage().get(key);
  if (!data) return errorResponse(404, "Fichier introuvable");

  const { contentType, inline } = contentTypeFor(key);
  const fileName = key.slice(key.lastIndexOf("/") + 1);
  return new Response(new Blob([data as Uint8Array<ArrayBuffer>]), {
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": contentType,
      "Content-Length": String(data.byteLength),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${fileName}"`,
      // Public : cache court (le restaurant peut être dépublié). Privé : jamais en cache partagé.
      "Cache-Control": isPublic ? "public, max-age=300, must-revalidate" : "private, no-store",
      ...(isPublic ? {} : { Vary: "Cookie" }),
    },
  });
}
