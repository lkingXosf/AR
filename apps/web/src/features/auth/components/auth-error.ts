/**
 * Codes d'erreur stables renvoyés par les actions du module (types.ts), traduits dans
 * `auth.errors` ; tout autre code -> errors.UNKNOWN.
 */
export const AUTH_ERROR_CODES = [
  "INVALID_CREDENTIALS",
  "EMAIL_UNAVAILABLE",
  "SLUG_TAKEN",
  "RATE_LIMITED",
  "INVALID_INPUT",
  "INVALID_TOKEN",
] as const;

export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[number];

export function authErrorCode(code: string | undefined): AuthErrorCode | null {
  return (AUTH_ERROR_CODES as readonly string[]).includes(code ?? "")
    ? (code as AuthErrorCode)
    : null;
}

/** Message de validation par champ (clés de `auth.validation`). */
const FIELD_MESSAGES = {
  name: "nameRequired",
  email: "emailInvalid",
  password: "passwordTooShort",
  newPassword: "passwordTooShort",
  organizationName: "organizationNameInvalid",
  organizationSlug: "slugInvalid",
} as const;

export type AuthField = keyof typeof FIELD_MESSAGES;
export type AuthValidationKey = (typeof FIELD_MESSAGES)[AuthField];

/**
 * Champs en erreur (validation Zod côté client, ou `fieldErrors` renvoyés par l'action)
 * -> clé de traduction de chaque champ.
 */
export function fieldErrorKeys(
  fields: Iterable<PropertyKey>,
): Partial<Record<AuthField, AuthValidationKey>> {
  const result: Partial<Record<AuthField, AuthValidationKey>> = {};
  for (const field of fields) {
    if (typeof field === "string" && field in FIELD_MESSAGES) {
      result[field as AuthField] = FIELD_MESSAGES[field as AuthField];
    }
  }
  return result;
}
