"use client";

import { useRouter as useNextRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

import { useRouter } from "@/i18n/navigation";

import { safeNextPath } from "../redirect";

/**
 * Après connexion / inscription (données renvoyées par les actions signIn / signUp) :
 *  1. vers `?next=` (posé par le proxy) s'il est sûr ;
 *  2. sinon vers le dashboard de l'organisation renvoyée par l'action ;
 *  3. sinon (aucune organisation) vers /onboarding.
 */
export function useAfterAuthRedirect() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const nextRouter = useNextRouter();

  return useCallback(
    (organizationSlug: string | null) => {
      const next = safeNextPath(searchParams.get("next"));
      if (next) {
        // `next` contient déjà la langue : routeur Next.js « brut ».
        nextRouter.replace(next);
      } else {
        router.replace(organizationSlug ? `/app/${organizationSlug}` : "/onboarding");
      }
      router.refresh();
    },
    [searchParams, router, nextRouter],
  );
}
