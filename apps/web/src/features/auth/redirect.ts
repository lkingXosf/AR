/**
 * N'accepte qu'un chemin interne ("/fr/app/atlas"), jamais une autre origine
 * ("//evil.com", "/\\evil.com", "https://...") : protection contre les redirections ouvertes.
 */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return null;
  }
  // Pas de caractères de contrôle (ex. "/\t/evil.com" interprété comme "//evil.com").
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  return value;
}
