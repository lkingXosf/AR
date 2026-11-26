/** Codes d'erreur Better Auth traduits dans `auth.errors` (les autres -> errors.UNKNOWN). */
const KNOWN_CODES = [
  "INVALID_EMAIL_OR_PASSWORD",
  "USER_ALREADY_EXISTS",
  "PASSWORD_TOO_SHORT",
  "PASSWORD_TOO_LONG",
  "INVALID_EMAIL",
] as const;

export type KnownAuthErrorCode = (typeof KNOWN_CODES)[number];

/** Ramène un code Better Auth à une clé connue (USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL -> USER_ALREADY_EXISTS). */
export function authErrorCode(code: string | undefined): KnownAuthErrorCode | null {
  if (!code) return null;
  if (code.startsWith("USER_ALREADY_EXISTS")) return "USER_ALREADY_EXISTS";
  return (KNOWN_CODES as readonly string[]).includes(code) ? (code as KnownAuthErrorCode) : null;
}
