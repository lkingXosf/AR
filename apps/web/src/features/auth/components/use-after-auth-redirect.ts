"use client";

import { useRouter as useNextRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

import { useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";

import { safeNextPath } from "../redirect";

/**
 * Après connexion / inscription :
 *  1. vers `?next=` (posé par le proxy) s'il est sûr ;
 *  2. sinon vers le dashboard de la première organisation de l'utilisateur ;
 *  3. sinon vers /onboarding pour créer sa première organisation.
 */
export function useAfterAuthRedirect() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const nextRouter = useNextRouter();

  return useCallback(async () => {
    const next = safeNextPath(searchParams.get("next"));
    if (next) {
      // `next` contient déjà la langue : routeur Next.js « brut ».
      nextRouter.replace(next);
      nextRouter.refresh();
      return;
    }

    const { data: organizations } = await authClient.organization.list();
    const first = organizations?.[0];
    router.replace(first ? `/app/${first.slug}` : "/onboarding");
    router.refresh();
  }, [searchParams, router, nextRouter]);
}
