/**
 * Session Better Auth simulée pour les tests de server actions : requireTenant() reste réel
 * (appartenance et rôle relus en base), seule la session est fixée par le test.
 *
 * Usage (vi.mock est remonté en haut du fichier, d'où l'import dynamique) :
 *   vi.mock("next/headers", async () => (await import("./session-mock")).nextHeadersModule);
 *   vi.mock("@/lib/auth/server", async () => (await import("./session-mock")).authServerModule);
 *   import { actAs } from "./session-mock";
 *   actAs(userId); // ou actAs(null) pour une requête anonyme
 */
const session: { userId: string | null } = { userId: null };

/** Fixe l'utilisateur connecté des prochains appels (null = anonyme). */
export function actAs(userId: string | null): void {
  session.userId = userId;
}

export const nextHeadersModule = { headers: async () => new Headers() };

export const authServerModule = {
  auth: {
    api: {
      getSession: async () =>
        session.userId
          ? {
              user: {
                id: session.userId,
                email: "user@example.test",
                name: "Test user",
                emailVerified: true,
              },
            }
          : null,
    },
  },
};
