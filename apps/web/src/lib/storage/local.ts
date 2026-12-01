import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { assertValidStorageKey } from "./keys";
import type { StorageDriver } from "./types";

/** Dossiers : lecture/écriture pour l'utilisateur de l'app, lecture pour son groupe. */
const DIRECTORY_MODE = 0o750;
const FILE_MODE = 0o640;

/**
 * Pilote local : fichiers sur le disque du serveur, sous `rootPath` (chemin absolu fourni par
 * getStorageRoot(), HORS du dossier de l'app et hors de public/). Les fichiers ne sont jamais
 * servis directement, mais via /api/files/... après contrôle d'accès.
 */
export function createLocalStorage(rootPath: string): StorageDriver {
  // Résolu une seule fois.
  const root = path.resolve(rootPath);
  let rootReady: Promise<void> | undefined;

  /** Crée la racine au premier usage (et réessaie au prochain appel si la création échoue). */
  function ensureRoot(): Promise<void> {
    rootReady ??= mkdir(root, { recursive: true, mode: DIRECTORY_MODE }).then(
      () => undefined,
      (error: unknown) => {
        rootReady = undefined;
        throw error;
      },
    );
    return rootReady;
  }

  /** Chemin d'une clé, garanti sous la racine (path.resolve + vérification du préfixe). */
  function resolveKey(key: string): string {
    assertValidStorageKey(key);
    const filePath = path.resolve(root, ...key.split("/"));
    // Défense en profondeur contre toute sortie du dossier racine.
    if (!filePath.startsWith(root + path.sep)) {
      throw new Error("Clé de stockage hors du dossier autorisé.");
    }
    return filePath;
  }

  return {
    async put(key, data) {
      const filePath = resolveKey(key);
      await ensureRoot();
      const directory = path.dirname(filePath);
      await mkdir(directory, { recursive: true, mode: DIRECTORY_MODE });

      // Écriture atomique : fichier temporaire dans le MÊME dossier (même disque), puis rename.
      // Un lecteur voit l'ancien fichier ou le nouveau complet, jamais un fichier partiel.
      // Le nom commence par "." : aucune clé valide ne peut le désigner.
      const temporary = path.join(directory, `.${path.basename(filePath)}.${randomUUID()}.tmp`);
      try {
        await writeFile(temporary, data, { mode: FILE_MODE, flag: "wx" });
        await rename(temporary, filePath);
      } catch (error) {
        await rm(temporary, { force: true });
        throw error;
      }
    },
    async get(key) {
      try {
        return new Uint8Array(await readFile(resolveKey(key)));
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code === "ENOENT" || code === "EISDIR" || code === "ENOTDIR") return null;
        throw error;
      }
    },
    async delete(key) {
      await rm(resolveKey(key), { force: true });
    },
    getUrl(key) {
      assertValidStorageKey(key);
      return `/api/files/${key}`;
    },
  };
}
