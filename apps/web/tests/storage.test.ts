/**
 * Stockage local persistant (issue #52) : configuration, protection path traversal,
 * isolation entre organisations, écriture atomique.
 */
import { mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  DEFAULT_STORAGE_LOCAL_PATH,
  isAbsolutePath,
  parseStorageEnv,
  STORAGE_LOCAL_PATH_PRODUCTION_MESSAGE,
} from "@/lib/env";
import { scopeStorage } from "@/lib/storage";
import { assertValidStorageKey } from "@/lib/storage/keys";
import { createLocalStorage } from "@/lib/storage/local";
import {
  findRepoRoot,
  resolveStorageRoot,
  STORAGE_INSIDE_APP_MESSAGE,
  STORAGE_RELATIVE_OUTSIDE_REPO_MESSAGE,
} from "@/lib/storage/root";

const HOSTINGER_PATH = "/home/u134372215/ar-storage";
const SECRET = "ne-doit-jamais-apparaitre-0000000000000";
const repoRoot = findRepoRoot(process.cwd())!;

function captureError(action: () => unknown): Error {
  try {
    action();
  } catch (error) {
    return error as Error;
  }
  throw new Error("aucune erreur levée");
}

describe("STORAGE_LOCAL_PATH (env.ts)", () => {
  const production = {
    NODE_ENV: "production",
    STORAGE_DRIVER: "local",
    BETTER_AUTH_SECRET: SECRET,
  };

  it("refuse un chemin relatif en production, sans afficher d'autre variable", () => {
    for (const value of ["../../storage", "storage", "./ar-storage"]) {
      const error = captureError(() =>
        parseStorageEnv({ ...production, STORAGE_LOCAL_PATH: value }),
      );
      expect(error.message).toBe(STORAGE_LOCAL_PATH_PRODUCTION_MESSAGE);
      expect(error.message).not.toContain(SECRET);
      expect(error.message).not.toContain("BETTER_AUTH");
    }
  });

  it("exige STORAGE_LOCAL_PATH en production avec le pilote local", () => {
    expect(() => parseStorageEnv(production)).toThrow(STORAGE_LOCAL_PATH_PRODUCTION_MESSAGE);
    expect(() => parseStorageEnv({ ...production, STORAGE_LOCAL_PATH: "" })).toThrow(
      STORAGE_LOCAL_PATH_PRODUCTION_MESSAGE,
    );
  });

  it("accepte un chemin absolu en production", () => {
    expect(parseStorageEnv({ ...production, STORAGE_LOCAL_PATH: HOSTINGER_PATH })).toEqual({
      driver: "local",
      localPath: HOSTINGER_PATH,
    });
  });

  it("garde le défaut relatif en dev/test", () => {
    for (const NODE_ENV of ["development", "test", undefined]) {
      expect(parseStorageEnv({ NODE_ENV }).localPath).toBe(DEFAULT_STORAGE_LOCAL_PATH);
    }
  });

  it("n'exige pas de chemin local avec le pilote r2", () => {
    expect(parseStorageEnv({ NODE_ENV: "production", STORAGE_DRIVER: "r2" }).driver).toBe("r2");
  });

  it("reconnaît les chemins absolus POSIX et Windows", () => {
    for (const value of ["/home/u/ar", "C:\\ar", "d:/ar", "\\\\serveur\\partage"]) {
      expect(isAbsolutePath(value), value).toBe(true);
    }
    for (const value of ["storage", "../storage", "./x", "C:ar", ""]) {
      expect(isAbsolutePath(value), value).toBe(false);
    }
  });
});

describe("racine de stockage", () => {
  it("résout le défaut relatif depuis la racine du repo, quel que soit le cwd", () => {
    const expected = path.join(repoRoot, "storage");
    for (const cwd of [repoRoot, path.join(repoRoot, "apps", "web")]) {
      expect(resolveStorageRoot({ localPath: "storage", production: false, cwd })).toBe(expected);
    }
  });

  it("refuse en dev un chemin relatif qui sortirait du repo (ancienne convention ../../storage)", () => {
    expect(() =>
      resolveStorageRoot({ localPath: "../../storage", production: false, cwd: repoRoot }),
    ).toThrow(STORAGE_RELATIVE_OUTSIDE_REPO_MESSAGE);
  });

  it("refuse en production un dossier dans l'application ou sous hbuilds/", () => {
    const cwd = path.join(repoRoot, "apps", "web");
    for (const localPath of [
      path.join(repoRoot, "storage"),
      repoRoot,
      "/home/u134372215/domains/ar.example/hbuilds/current/storage",
    ]) {
      expect(() => resolveStorageRoot({ localPath, production: true, cwd }), localPath).toThrow(
        STORAGE_INSIDE_APP_MESSAGE,
      );
    }
  });

  it("accepte en production un chemin absolu hors de l'application", () => {
    const outside = path.join(path.dirname(repoRoot), `ar-storage-${Date.now()}`);
    expect(resolveStorageRoot({ localPath: outside, production: true, cwd: repoRoot })).toBe(
      outside,
    );
  });
});

describe("pilote local", () => {
  let root: string;
  let parent: string;
  const ORG_A = "org-a";
  const ORG_B = "org-b";
  const bytes = (text: string) => new TextEncoder().encode(text);
  const text = (data: Uint8Array | null) => (data ? new TextDecoder().decode(data) : null);

  beforeAll(async () => {
    parent = await mkdtemp(path.join(tmpdir(), "ar-storage-test-"));
    root = path.join(parent, "storage"); // créé par le pilote au premier usage
  });

  afterAll(async () => {
    await rm(parent, { recursive: true, force: true });
  });

  it("crée la racine au premier usage puis écrit, lit et supprime", async () => {
    const storage = createLocalStorage(root);
    await expect(stat(root)).rejects.toMatchObject({ code: "ENOENT" });

    await storage.put(`${ORG_A}/r1/public/plat.png`, bytes("v1"));
    expect((await stat(root)).isDirectory()).toBe(true);
    if (process.platform !== "win32") {
      expect((await stat(root)).mode & 0o777).toBe(0o750);
    }
    expect(text(await storage.get(`${ORG_A}/r1/public/plat.png`))).toBe("v1");

    // Remplacement atomique : aucun fichier temporaire ne reste.
    await storage.put(`${ORG_A}/r1/public/plat.png`, bytes("v2"));
    expect(text(await storage.get(`${ORG_A}/r1/public/plat.png`))).toBe("v2");
    expect(await readdir(path.join(root, ORG_A, "r1", "public"))).toEqual(["plat.png"]);

    await storage.delete(`${ORG_A}/r1/public/plat.png`);
    expect(await storage.get(`${ORG_A}/r1/public/plat.png`)).toBeNull();
    await expect(storage.delete(`${ORG_A}/r1/public/plat.png`)).resolves.toBeUndefined();
  });

  it("refuse toute clé de path traversal, sans rien écrire hors de la racine", async () => {
    const storage = createLocalStorage(root);
    const malicious = [
      "../evil.txt",
      `${ORG_A}/../../evil.txt`,
      `${ORG_A}/r1/../../../evil.txt`,
      "%2e%2e/%2e%2e/evil.txt",
      `${ORG_A}/%2e%2e/evil.txt`,
      "/etc/passwd",
      "C:/Windows/evil.txt",
      "C:\\Windows\\evil.txt",
      `${ORG_A}\\..\\..\\evil.txt`,
      `${ORG_A}/r1/evil\0.txt`,
      `${ORG_A}/r1/.hidden`,
      `${ORG_A}//evil.txt`,
      "evil.txt",
    ];
    for (const key of malicious) {
      expect(() => assertValidStorageKey(key), JSON.stringify(key)).toThrow(/Clé de stockage/);
      await expect(storage.put(key, bytes("x")), JSON.stringify(key)).rejects.toThrow();
      await expect(storage.get(key), JSON.stringify(key)).rejects.toThrow();
      await expect(storage.delete(key), JSON.stringify(key)).rejects.toThrow();
    }
    expect(await readdir(parent)).toEqual(["storage"]);
  });

  it("isole deux organisations (clés préfixées par l'organizationId)", async () => {
    const base = createLocalStorage(root);
    const a = scopeStorage(base, ORG_A);
    const b = scopeStorage(base, ORG_B);

    await a.put("r1/private/import.pdf", bytes("menu A"));
    await b.put("r1/private/import.pdf", bytes("menu B"));

    // Même clé relative : chaque organisation lit SON fichier.
    expect(text(await a.get("r1/private/import.pdf"))).toBe("menu A");
    expect(text(await b.get("r1/private/import.pdf"))).toBe("menu B");
    // Clé déjà préfixée par sa propre organisation : pas de double préfixe.
    expect(text(await a.get(`${ORG_A}/r1/private/import.pdf`))).toBe("menu A");
    expect(a.getUrl("r1/x.png")).toBe(`/api/files/${ORG_A}/r1/x.png`);
    // Clé visant l'autre organisation : rangée sous la sienne, jamais celle de A.
    expect(await b.get(`${ORG_A}/r1/private/import.pdf`)).toBeNull();
    await b.delete(`${ORG_A}/r1/private/import.pdf`);
    expect(text(await a.get("r1/private/import.pdf"))).toBe("menu A");
    await expect(b.get("../org-a/r1/private/import.pdf")).rejects.toThrow();
  });
});
