import { z } from "zod";

/**
 * Schémas des formulaires d'authentification (validation côté client avant l'appel
 * à Better Auth, qui revalide côté serveur). Les messages sont des CLÉS de traduction
 * du namespace `auth.validation`.
 */

/** Longueur minimale imposée par Better Auth (emailAndPassword.minPasswordLength, défaut 8). */
export const MIN_PASSWORD_LENGTH = 8;

const email = z.email({ message: "emailInvalid" });

export const signInSchema = z.object({
  email,
  password: z.string().min(1, { message: "passwordTooShort" }),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(1, { message: "nameRequired" }).max(191),
  email,
  password: z.string().min(MIN_PASSWORD_LENGTH, { message: "passwordTooShort" }).max(128),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type AuthValidationKey = "nameRequired" | "emailInvalid" | "passwordTooShort";
