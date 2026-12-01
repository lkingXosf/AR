import { existsSync } from "node:fs";
import path from "node:path";

import { getStorageEnv } from "@/lib/env";

/**
 * Dossier racine du pilote de stockage local.
 *
 * Sur Hostinger, le dossier de build (~/domains/<domaine>/hbuilds/current) est REMPLACÉ à
 * chaque déploiement : un dossier de stockage situé dedans perd tous les fichiers uploadés.
 * En production, la racine doit donc être un chemin absolu hors du dossier de l'application
 * (ex. /home/<utilisateur>/ar-storage).
 */

/** Message unique : ne contient ni la valeur ni aucune autre variable. */
export const STORAGE_INSIDE_APP_MESSAGE =
  "STORAGE_LOCAL_PATH invalide : le dossier de stockage doit être HORS du dossier de " +
  "l'application et hors de hbuilds/ (remplacés à chaque déploiement).";

/** Dev/test : un chemin relatif est résolu depuis la racine du repo et doit y rester. */
export const STORAGE_RELATIVE_OUTSIDE_REPO_MESSAGE =
  "STORAGE_LOCAL_PATH invalide : un chemin relatif est résolu depuis la racine du repo et doit " +
  "y rester (laisser vide pour le défaut « storage », ou indiquer un chemin absolu).";

/**
 * Racine du repo : premier dossier parent (inclus) contenant pnpm-workspace.yaml.
 * Les commentaires turbopackIgnore évitent que Turbopack trace tout le projet dans le build
 * (ces chemins ne désignent aucun fichier à embarquer).
 */
export function findRepoRoot(startDir: string): string | null {
  let dir = path.resolve(/* turbopackIgnore: true */ startDir);
  for (;;) {
    if (existsSync(/* turbopackIgnore: true */ path.join(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/** true si `child` est `parent` ou un de ses sous-dossiers (chemins absolus). */
export function isInsideDirectory(child: string, parent: string): boolean {
  const relative = path.relative(parent, child);
  return (
    relative === "" ||
    (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
  );
}

/**
 * Résout la racine de stockage :
 *  - chemin absolu : utilisé tel quel ;
 *  - chemin relatif (dev/test uniquement) : résolu depuis la RACINE DU REPO, et non depuis
 *    process.cwd() (qui vaut apps/web ou la racine selon la commande lancée).
 * En production, refuse un dossier situé dans l'application ou sous hbuilds/.
 */
export function resolveStorageRoot(options: {
  localPath: string;
  production: boolean;
  cwd?: string;
}): string {
  const cwd = options.cwd ?? process.cwd();
  const appRoot = findRepoRoot(cwd) ?? path.resolve(/* turbopackIgnore: true */ cwd);
  const root = path.resolve(/* turbopackIgnore: true */ appRoot, options.localPath);

  if (options.production) {
    const inBuildDirectory = root.split(/[\\/]/).includes("hbuilds");
    if (isInsideDirectory(root, appRoot) || inBuildDirectory) {
      throw new Error(STORAGE_INSIDE_APP_MESSAGE);
    }
  } else if (!path.isAbsolute(options.localPath) && !isInsideDirectory(root, appRoot)) {
    // Ancienne convention (relatif à apps/web, ex. ../../storage) : sortirait du repo.
    throw new Error(STORAGE_RELATIVE_OUTSIDE_REPO_MESSAGE);
  }
  return root;
}

let storageRoot: string | undefined;

/** Racine de stockage de l'app (validée et résolue une seule fois). */
export function getStorageRoot(): string {
  storageRoot ??= resolveStorageRoot({
    localPath: getStorageEnv().localPath,
    production: process.env.NODE_ENV === "production",
  });
  return storageRoot;
}
