/**
 * GET /api/files/[...path] (issue #52) : lecture via le pilote, contrôle d'accès par
 * organisation, en-têtes de sécurité. La session Better Auth est simulée ; l'appartenance
 * à l'organisation est vérifiée en base (requireTenant réel).
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ userId: null as string | null }));

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth/server", () => ({
  auth: {
    api: {
      getSession: async () =>
        session.userId
          ? {
              user: { id: session.userId, email: "u@example.test", name: "U", emailVerified: true },
            }
          : null,
    },
  },
}));

import { GET } from "@/app/api/files/[...path]/route";
import { closePool, db } from "@/lib/db/client";
import { restaurants } from "@/lib/db/schema";
import { getStorage } from "@/lib/storage";

import { createTenantFixture } from "./fixtures";

type Fixture = Awaited<ReturnType<typeof createTenantFixture>>;

let storageDir: string;
let a: Fixture;
let b: Fixture;

async function request(...segments: string[]): Promise<Response> {
  return GET(new Request("http://localhost/api/files"), {
    params: Promise.resolve({ path: segments }),
  });
}

beforeAll(async () => {
  storageDir = await mkdtemp(path.join(tmpdir(), "ar-files-route-"));
  // Lu à la première utilisation du stockage (getStorageEnv est paresseux).
  process.env.STORAGE_LOCAL_PATH = storageDir;

  a = await createTenantFixture("staff");
  b = await createTenantFixture("owner");

  const storage = getStorage();
  const put = (key: string, content: string) => storage.put(key, new TextEncoder().encode(content));
  await put(`${a.organizationId}/${a.restaurantId}/private/import.pdf`, "%PDF prive A");
  await put(`${a.organizationId}/${a.restaurantId}/public/plat.png`, "png A");
  await put(`${a.organizationId}/${a.restaurantId}/public/logo.svg`, "<svg onload=alert(1)>");
});

beforeEach(() => {
  session.userId = null;
});

afterAll(async () => {
  await closePool();
  await rm(storageDir, { recursive: true, force: true });
});

describe("fichiers privés", () => {
  it("servis à un membre de l'organisation, avec les en-têtes de sécurité", async () => {
    session.userId = a.userId;
    const response = await request(a.organizationId, a.restaurantId, "private", "import.pdf");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("%PDF prive A");
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Content-Security-Policy")).toContain("sandbox");
  });

  it("401 sans session", async () => {
    const response = await request(a.organizationId, a.restaurantId, "private", "import.pdf");
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("404 pour un membre d'une autre organisation (existence non révélée)", async () => {
    session.userId = b.userId;
    const response = await request(a.organizationId, a.restaurantId, "private", "import.pdf");
    expect(response.status).toBe(404);
  });

  it("404 si le restaurant n'appartient pas à l'organisation de la clé", async () => {
    session.userId = b.userId;
    const response = await request(b.organizationId, a.restaurantId, "private", "import.pdf");
    expect(response.status).toBe(404);
  });
});

describe("fichiers publics", () => {
  it("réservés aux membres tant que le restaurant n'est pas publié", async () => {
    const response = await request(a.organizationId, a.restaurantId, "public", "plat.png");
    expect(response.status).toBe(401);
  });

  it("servis à tous une fois le restaurant publié, avec cache public court", async () => {
    await db
      .update(restaurants)
      .set({ isPublished: true })
      .where(eq(restaurants.id, a.restaurantId));

    const response = await request(a.organizationId, a.restaurantId, "public", "plat.png");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=300, must-revalidate");

    // Un fichier privé du même restaurant reste privé.
    const privateFile = await request(a.organizationId, a.restaurantId, "private", "import.pdf");
    expect(privateFile.status).toBe(401);
  });

  it("un SVG n'est jamais servi comme image (téléchargement, octet-stream)", async () => {
    const response = await request(a.organizationId, a.restaurantId, "public", "logo.svg");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(response.headers.get("Content-Disposition")).toMatch(/^attachment/);
  });

  it("404 pour un fichier absent", async () => {
    const response = await request(a.organizationId, a.restaurantId, "public", "absent.png");
    expect(response.status).toBe(404);
  });
});

describe("path traversal", () => {
  it("refuse les segments dangereux (400) avant tout accès disque ou base", async () => {
    session.userId = a.userId;
    const attempts = [
      ["..", "..", "etc", "passwd"],
      [a.organizationId, a.restaurantId, "..", "..", b.organizationId, "x.pdf"],
      // Segment encodé deux fois (%252e%252e) : arrive sous la forme "%2e%2e".
      [a.organizationId, "%2e%2e", "%2e%2e", "x.pdf"],
      ["/etc/passwd"],
      ["C:", "Windows", "win.ini"],
      [a.organizationId, a.restaurantId, "public", "plat.png\0.txt"],
      [a.organizationId, a.restaurantId, "public", "..\\..\\x.pdf"],
    ];
    for (const segments of attempts) {
      const response = await request(...segments);
      expect(response.status, JSON.stringify(segments)).toBe(400);
    }
  });
});
