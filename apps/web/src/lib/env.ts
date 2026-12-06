import { z } from "zod";

import { INVALID_DATABASE_URL_MESSAGE, isValidDatabaseUrl } from "@/lib/db/url";

/**
 * Validation des variables d'environnement (voir .env.example).
 * Les variables sont validées à la première lecture (et non à l'import d'env.ts).
 * Les variables MYSQL_* ne servent qu'à docker compose : l'app ne lit que DATABASE_URL.
 */

/** Une valeur vide dans .env (`KEY=`) est traitée comme absente. */
const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);
const optionalString = z.preprocess(emptyToUndefined, z.string().min(1).optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.url().optional());

const publicSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.url(),
});

const serverSchema = z.object({
  // Base de données
  // Validée avec new URL() (isValidDatabaseUrl) : le message d'erreur ne contient jamais la valeur.
  DATABASE_URL: z.string().refine(isValidDatabaseUrl, INVALID_DATABASE_URL_MESSAGE),
  DB_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(50).default(5),

  // Authentification
  BETTER_AUTH_SECRET: z.string().min(32, "au moins 32 caractères (openssl rand -base64 32)"),
  BETTER_AUTH_URL: z.url(),

  // Stockage des fichiers
  STORAGE_DRIVER: z.enum(["local", "r2"]).default("local"),
  // Production : chemin ABSOLU obligatoire (voir parseStorageEnv). Dev/test : défaut
  // DEFAULT_STORAGE_LOCAL_PATH, relatif à la racine du repo.
  STORAGE_LOCAL_PATH: optionalString,

  // IA
  ANTHROPIC_API_KEY: optionalString,
  CLAUDE_MENU_MODEL: z.string().min(1).default("claude-sonnet-5-5"),

  // Paiement
  PAYMENT_PROVIDER: z.enum(["manual"]).default("manual"),
  PAYMENT_SECRET_KEY: optionalString,
  PAYMENT_WEBHOOK_SECRET: optionalString,

  // Worker GPU (phase 5) : "direct" = URL du worker (Bearer GPU_API_KEY) ;
  // "vast" = routeur Vast.ai Serverless (GPU_API_KEY = clé API Vast, GPU_VAST_ENDPOINT = nom).
  GPU_PROVIDER: z.enum(["direct", "vast"]).default("direct"),
  GPU_ENDPOINT_URL: optionalUrl,
  GPU_VAST_ENDPOINT: optionalString,
  GPU_API_KEY: optionalString,
  GPU_WEBHOOK_SECRET: optionalString,

  // E-mail et observabilité
  EMAIL_DRIVER: z.enum(["console", "resend"]).default("console"),
  EMAIL_FROM: z.string().min(1).default("AR Menu <no-reply@localhost>"),
  RESEND_API_KEY: optionalString,
  SENTRY_DSN: optionalString,
});

export type PublicEnv = z.infer<typeof publicSchema>;
export type ServerEnv = z.infer<typeof serverSchema>;

function formatIssues(error: z.ZodError): string {
  return error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`).join("\n");
}

let publicEnv: PublicEnv | undefined;
let serverEnv: ServerEnv | undefined;

/** Variables publiques (NEXT_PUBLIC_*), utilisables côté client et serveur. */
export function getPublicEnv(): PublicEnv {
  if (publicEnv) return publicEnv;

  // Accès explicites : Next.js n'injecte dans le bundle client que les
  // références littérales `process.env.NEXT_PUBLIC_*`.
  const parsed = publicSchema.safeParse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  });
  if (!parsed.success) {
    throw new Error(
      `Variables d'environnement publiques invalides :\n${formatIssues(parsed.error)}`,
    );
  }
  publicEnv = parsed.data;
  return publicEnv;
}

/**
 * Valide les variables serveur d'une source donnée (sans cache).
 * Une DATABASE_URL présente mais invalide lève une erreur dont le message est uniquement
 * INVALID_DATABASE_URL_MESSAGE : jamais la valeur, et aucune `cause` jointe.
 */
export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  if (source.DATABASE_URL && !isValidDatabaseUrl(source.DATABASE_URL)) {
    throw new Error(INVALID_DATABASE_URL_MESSAGE);
  }
  const parsed = serverSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Variables d'environnement serveur invalides :\n${formatIssues(parsed.error)}`);
  }
  return parsed.data;
}

/** Variables serveur (secrets). Ne jamais appeler depuis un composant client. */
export function getServerEnv(): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() ne doit jamais être appelé côté client.");
  }
  serverEnv ??= parseServerEnv(process.env);
  return serverEnv;
}

// ---------------------------------------------------------------------------
// Stockage des fichiers
// ---------------------------------------------------------------------------

/** Dossier du pilote local en dev/test, relatif à la RACINE du repo (ignoré par git). */
export const DEFAULT_STORAGE_LOCAL_PATH = "storage";

/** Message unique : ne cite que STORAGE_LOCAL_PATH, jamais une valeur ni une autre variable. */
export const STORAGE_LOCAL_PATH_PRODUCTION_MESSAGE =
  "STORAGE_LOCAL_PATH invalide : en production avec STORAGE_DRIVER=local, indiquer un chemin " +
  "ABSOLU hors du dossier de l'application (ex. /home/<utilisateur>/ar-storage). Un chemin " +
  "relatif finit dans le dossier de build, remplacé à chaque déploiement.";

const storageSchema = serverSchema.pick({ STORAGE_DRIVER: true, STORAGE_LOCAL_PATH: true });

export type StorageEnv = Readonly<{
  driver: ServerEnv["STORAGE_DRIVER"];
  /** Absolu en production ; en dev/test, éventuellement relatif à la racine du repo. */
  localPath: string;
}>;

/** Chemin absolu POSIX (/home/...) ou Windows (C:\..., C:/..., \\serveur\partage). */
export function isAbsolutePath(value: string): boolean {
  if (value.startsWith("/") || value.startsWith("\\\\")) return true;
  const drive = value.charCodeAt(0) | 0x20; // lettre en minuscule
  return drive >= 97 && drive <= 122 && value[1] === ":" && (value[2] === "/" || value[2] === "\\");
}

/**
 * Configuration du stockage, validée SEULE (sans les autres variables) : une erreur ne cite
 * jamais d'autre variable. En production (NODE_ENV=production) avec le pilote local,
 * STORAGE_LOCAL_PATH est obligatoire et absolu.
 */
export function parseStorageEnv(source: Record<string, string | undefined>): StorageEnv {
  const parsed = storageSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Configuration du stockage invalide :\n${formatIssues(parsed.error)}`);
  }
  const { STORAGE_DRIVER: driver, STORAGE_LOCAL_PATH: value } = parsed.data;
  if (driver === "local" && source.NODE_ENV === "production" && !(value && isAbsolutePath(value))) {
    throw new Error(STORAGE_LOCAL_PATH_PRODUCTION_MESSAGE);
  }
  return Object.freeze({ driver, localPath: value ?? DEFAULT_STORAGE_LOCAL_PATH });
}

let storageEnv: StorageEnv | undefined;

/** Configuration du stockage (serveur uniquement), validée à la première lecture. */
export function getStorageEnv(): StorageEnv {
  if (typeof window !== "undefined") {
    throw new Error("getStorageEnv() ne doit jamais être appelé côté client.");
  }
  storageEnv ??= parseStorageEnv(process.env);
  return storageEnv;
}
