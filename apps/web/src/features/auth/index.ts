// API publique du module auth (contrat pour le front : README.md).
export {
  requestPasswordReset,
  resetPassword,
  sendVerificationEmail,
  signIn,
  signOut,
  signUp,
} from "./actions";
export { getCurrentUser } from "./queries";
export {
  requestPasswordResetSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "./schemas";
export type * from "./types";

// Interface (binôme) : formulaires branchés sur les actions ci-dessus.
export { ForgotPasswordForm } from "./components/forgot-password-form";
export { ResetPasswordForm } from "./components/reset-password-form";
export { SignInForm } from "./components/sign-in-form";
export { SignUpForm } from "./components/sign-up-form";
export { SignOutMenuItem } from "./components/sign-out-button";
export { safeNextPath } from "./redirect";
