import { getSessionCookie } from "better-auth/cookies";
import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";

import { isLocale } from "@/i18n/config";
import { routing } from "@/i18n/routing";

/**
 * Proxy Next.js (ex-`middleware.ts`, renommé `proxy.ts` depuis Next 16).
 *
 * 1. Redirige vers /[locale]/login les espaces /app/*, /admin/* et /onboarding sans cookie de session.
 * 2. Délègue le reste à next-intl : une URL sans langue est redirigée vers la langue du
 *    cookie NEXT_LOCALE, sinon du navigateur, sinon /fr.
 *
 * ATTENTION : la vérification du cookie est LÉGÈRE (présence seulement, pas de requête en base).
 * Ce n'est PAS un contrôle d'accès : la vraie vérification est faite côté serveur par
 * requireTenant() / requireSuperAdmin() (src/lib/db/tenant.ts) dans chaque page et action.
 */
const PROTECTED_SECTIONS = new Set(["app", "admin", "onboarding"]);

const intlMiddleware = createIntlMiddleware(routing);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const [, firstSegment = "", section = ""] = pathname.split("/");

  if (isLocale(firstSegment) && PROTECTED_SECTIONS.has(section) && !getSessionCookie(request)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${firstSegment}/login`;
    url.search = "";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return intlMiddleware(request);
}

export const config = {
  // Exclut les routes API, les fichiers internes Next.js et les fichiers statiques.
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
