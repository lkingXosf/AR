import Anthropic from "@anthropic-ai/sdk";

import { getServerEnv } from "@/lib/env";

/** Levée quand ANTHROPIC_API_KEY n'est pas configurée (fonctions IA désactivées). */
export class AiUnavailableError extends Error {
  constructor() {
    super("ANTHROPIC_API_KEY manquante : l'import par IA est désactivé.");
    this.name = "AiUnavailableError";
  }
}

let client: Anthropic | undefined;

/**
 * Client Claude (serveur uniquement). La clé vient de l'environnement (panneau Hostinger en
 * production, apps/web/.env.local en local), jamais du code ni du client.
 */
export function getAnthropic(): Anthropic {
  const env = getServerEnv();
  if (!env.ANTHROPIC_API_KEY) throw new AiUnavailableError();
  // Une requête d'extraction sur un PDF de plusieurs pages peut prendre plusieurs minutes.
  client ??= new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    timeout: 10 * 60 * 1000,
    maxRetries: 2,
  });
  return client;
}

export function isAiConfigured(): boolean {
  return Boolean(getServerEnv().ANTHROPIC_API_KEY);
}

/** Modèle utilisé pour l'import de menus (CLAUDE_MENU_MODEL, voir .env.example). */
export function menuModel(): string {
  return getServerEnv().CLAUDE_MENU_MODEL;
}

/** Bascule automatique si le modèle décline une requête (beta « server-side fallback »). */
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";
