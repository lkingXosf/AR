/**
 * Enregistrement d'un événement du menu public (route /api/events). Voir repository.ts :
 * exception documentée, écriture anonyme, organisation déduite du slug côté serveur.
 */
import { recordPublicEvent, type PublicEventInput } from "./repository";

export async function recordMenuEvent(input: PublicEventInput): Promise<boolean> {
  return recordPublicEvent(input);
}
