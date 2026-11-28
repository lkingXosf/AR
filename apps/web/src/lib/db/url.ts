/**
 * Validation et masquage de DATABASE_URL.
 *
 * Une URL mal formée (ex. mot de passe contenant `#`, `@`, `/` ou `?` non encodés) fait lever
 * à mysql2 une erreur Node ERR_INVALID_URL dont la propriété `input` contient l'URL COMPLÈTE,
 * mot de passe compris : elle finit alors dans les journaux. On valide donc l'URL nous-mêmes,
 * avant mysql2, avec une erreur qui ne contient jamais la valeur.
 * Module sans dépendance : utilisable par env.ts, client.ts, drizzle.config.ts et les scripts.
 */

/** Message d'erreur unique : ne contient JAMAIS la valeur de DATABASE_URL. */
export const INVALID_DATABASE_URL_MESSAGE =
  "DATABASE_URL invalide : encoder les caractères spéciaux du mot de passe";

/**
 * true si la valeur est une URL MySQL exploitable : protocole mysql:, hôte, nom de base,
 * et pas de fragment `#` (signe d'un caractère spécial non encodé dans le mot de passe).
 * Ne lève jamais d'erreur (l'erreur de `new URL()` contiendrait la valeur).
 */
export function isValidDatabaseUrl(value: string | undefined): boolean {
  if (!value) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === "mysql:" &&
    url.hostname !== "" &&
    url.pathname.length > 1 &&
    url.hash === "" &&
    // Un mot de passe sans nom d'utilisateur trahit un `@` ou `:` mal placé.
    (url.password === "" || url.username !== "")
  );
}

/**
 * Lève une erreur sans la valeur si DATABASE_URL est invalide. Ne joint aucune `cause`
 * (une cause ERR_INVALID_URL contiendrait l'URL complète).
 */
export function assertValidDatabaseUrl(value: string | undefined): asserts value is string {
  if (!isValidDatabaseUrl(value)) throw new Error(INVALID_DATABASE_URL_MESSAGE);
}

/**
 * Masque les identifiants de toute URL mysql:// présente dans un texte : tout ce qui précède
 * le dernier `@` de l'URL (utilisateur et mot de passe) est remplacé par `***`, ce qui donne
 * `mysql://***@hote/base`. Masque aussi les secrets fournis (ex. mot de passe extrait de
 * DATABASE_URL, sous forme brute et décodée).
 * Analyse caractère par caractère, sans expression régulière.
 */
export function redactDatabaseCredentials(text: string, secrets: readonly string[] = []): string {
  const scheme = "mysql://";
  let result = "";
  let index = 0;
  for (;;) {
    const start = text.indexOf(scheme, index);
    if (start === -1) {
      result += text.slice(index);
      break;
    }
    const afterScheme = start + scheme.length;
    let end = afterScheme;
    while (end < text.length && !" \t\r\n'\"`,;)]}>".includes(text.charAt(end))) end++;
    const token = text.slice(afterScheme, end);
    const at = token.lastIndexOf("@");
    result += text.slice(index, afterScheme) + (at === -1 ? token : `***${token.slice(at)}`);
    index = end;
  }

  for (const secret of secrets) {
    if (secret.length >= 3) result = result.replaceAll(secret, "***");
  }
  return result;
}

/** Mot de passe de DATABASE_URL (brut et décodé), pour le masquer dans les messages. */
export function databaseUrlSecrets(value: string | undefined): string[] {
  if (!isValidDatabaseUrl(value)) return [];
  const { password } = new URL(value!);
  if (!password) return [];
  let decoded = password;
  try {
    decoded = decodeURIComponent(password);
  } catch {
    // Encodage invalide : on garde la forme brute.
  }
  return [...new Set([password, decoded])];
}
