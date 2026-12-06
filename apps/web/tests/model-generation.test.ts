/**
 * Génération 3D via les vraies actions et le vrai webhook : photos contrôlées et rangées en
 * privé, envoi au worker (simulé), événements signés, validation en modèle du restaurant,
 * relance, rôles et isolation entre organisations.
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "whsec-gpu-test-0123456789";
vi.hoisted(() => {
  process.env.GPU_PROVIDER = "direct";
  process.env.GPU_ENDPOINT_URL = "http://gpu.example.test";
  process.env.GPU_API_KEY = "gpu-key-test";
  process.env.GPU_WEBHOOK_SECRET = "whsec-gpu-test-0123456789";
});

const pending = vi.hoisted(() => ({ tasks: [] as (() => Promise<void> | void)[] }));
const worker = vi.hoisted(() => ({
  payloads: [] as { jobId: string; attempt: number; seed: number; photos: unknown[] }[],
  /** Ce que fait le « worker » pendant l'appel (envoi des webhooks). */
  behaviour: null as null | ((payload: { jobId: string; attempt: number }) => Promise<void>),
}));

vi.mock("next/headers", async () => (await import("./session-mock")).nextHeadersModule);
vi.mock("@/lib/auth/server", async () => (await import("./session-mock")).authServerModule);
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => Promise<void> | void) => void pending.tasks.push(task),
}));
vi.mock("@/features/model-generation/gpu-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/model-generation/gpu-client")>()),
  dispatchGeneration: async (payload: {
    jobId: string;
    attempt: number;
    seed: number;
    photos: unknown[];
  }) => {
    worker.payloads.push(payload);
    await worker.behaviour?.(payload);
  },
}));

import {
  acceptGeneratedModel,
  getModelGeneration,
  handleGpuWebhook,
  retryModelGeneration,
  startModelGeneration,
  type GenerationJob,
} from "@/features/model-generation";
import { closePool, db } from "@/lib/db/client";
import { dishModels, modelGenerationJobs } from "@/lib/db/schema";
import { getStorage } from "@/lib/storage";
import { signWebhook } from "@/lib/webhooks/signature";

import { createMenuFixture, createTenantFixture } from "./fixtures";
import { actAs } from "./session-mock";

type Tenant = Awaited<ReturnType<typeof createTenantFixture>>;
let storageDir: string;
let a: Tenant;
let b: Tenant;
let dishA: string;
let dishB: string;
let jpeg: Uint8Array<ArrayBuffer>;

const now = () => Math.floor(Date.now() / 1000);

function glb(size = 64): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, size, true);
  return bytes;
}

function jsonEvent(event: Record<string, unknown>, secret = SECRET): Request {
  const body = JSON.stringify(event);
  return new Request("http://localhost/api/webhooks/gpu", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-ar-signature": signWebhook(secret, body, now()),
    },
    body,
  });
}

function resultUpload(jobId: string, attempt: number, bytes = glb()): Request {
  return new Request("http://localhost/api/webhooks/gpu", {
    method: "POST",
    headers: {
      "content-type": "model/gltf-binary",
      "content-length": String(bytes.byteLength),
      "x-ar-job-id": jobId,
      "x-ar-attempt": String(attempt),
      "x-ar-signature": signWebhook(SECRET, bytes, now(), `${jobId}.${attempt}`),
    },
    body: bytes,
  });
}

function startForm(tenant: Tenant, dishId: string, photos = 1): FormData {
  const form = new FormData();
  form.set("restaurantId", tenant.restaurantId);
  form.set("dishId", dishId);
  form.set("realWidthCm", "24");
  for (let index = 0; index < photos; index++) {
    form.append("photos", new File([jpeg], `plat-${index}.jpg`, { type: "image/jpeg" }));
  }
  return form;
}

async function runPending(): Promise<void> {
  const tasks = pending.tasks.splice(0);
  for (const task of tasks) await task();
}

function unwrap<T>(result: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(`action refusée : ${result.error}`);
  return result.data;
}

beforeAll(async () => {
  storageDir = await mkdtemp(path.join(tmpdir(), "ar-generation-"));
  process.env.STORAGE_LOCAL_PATH = storageDir;
  a = await createTenantFixture("manager");
  b = await createTenantFixture("owner");
  dishA = (await createMenuFixture(a)).dishId;
  dishB = (await createMenuFixture(b)).dishId;
  jpeg = new Uint8Array(
    await sharp({ create: { width: 64, height: 48, channels: 3, background: "#c0602a" } })
      .jpeg()
      .toBuffer(),
  );
});

beforeEach(() => {
  worker.payloads.length = 0;
  worker.behaviour = null;
  pending.tasks.length = 0;
});

afterAll(async () => {
  await closePool();
  await rm(storageDir, { recursive: true, force: true });
});

describe("startModelGeneration", () => {
  it("refuse un plat d'une autre organisation (404) et un rôle staff (403)", async () => {
    actAs(a.userId);
    expect(await startModelGeneration(a.orgSlug, startForm(a, dishB))).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
    const staff = await createTenantFixture("staff");
    actAs(staff.userId);
    expect(await startModelGeneration(staff.orgSlug, startForm(staff, dishA))).toEqual({
      ok: false,
      error: "FORBIDDEN",
    });
  });

  it("refuse plus de 4 photos et un fichier qui n'est pas une image", async () => {
    actAs(a.userId);
    expect(await startModelGeneration(a.orgSlug, startForm(a, dishA, 5))).toEqual({
      ok: false,
      error: "TOO_MANY_PHOTOS",
    });
    const form = startForm(a, dishA, 0);
    form.append("photos", new File(["<svg/>"], "x.svg", { type: "image/svg+xml" }));
    expect(await startModelGeneration(a.orgSlug, form)).toEqual({
      ok: false,
      error: "UNSUPPORTED_IMAGE_TYPE",
    });
  });

  it("range les photos ré-encodées en privé et envoie la tentative au worker", async () => {
    actAs(a.userId);
    const job = unwrap(await startModelGeneration(a.orgSlug, startForm(a, dishA, 2)));
    expect(job).toMatchObject({ status: "queued", attempt: 1, realWidthCm: 24, accepted: false });
    const [row] = await db
      .select()
      .from(modelGenerationJobs)
      .where(eq(modelGenerationJobs.id, job.id));
    expect(row!.organizationId).toBe(a.organizationId);
    for (const key of row!.photoKeys) {
      expect(key.startsWith(`${a.organizationId}/${a.restaurantId}/generation/${job.id}/`)).toBe(
        true,
      );
      const stored = await getStorage().get(key);
      expect((await sharp(stored!).metadata()).format).toBe("webp");
    }

    // Le worker répond sans envoyer de résultat : la tentative échoue proprement.
    await runPending();
    expect(worker.payloads).toHaveLength(1);
    expect(worker.payloads[0]).toMatchObject({ jobId: job.id, attempt: 1, seed: row!.seed });
    expect(worker.payloads[0]!.photos).toHaveLength(2);
    const after = unwrap(await getModelGeneration(a.orgSlug, { jobId: job.id }));
    expect(after).toMatchObject({ status: "failed", error: "NO_RESULT" });
  });
});

describe("webhook du worker et validation", () => {
  let job: GenerationJob;

  it("applique progression puis résultat signés, et ignore le reste", async () => {
    actAs(a.userId);
    job = unwrap(await startModelGeneration(a.orgSlug, startForm(a, dishA)));
    worker.behaviour = async ({ jobId, attempt }) => {
      // Signature invalide, tentative inconnue : refusés sans effet.
      expect(
        await handleGpuWebhook(
          jsonEvent({ jobId, attempt, status: "processing", progress: 50 }, "autre"),
        ),
      ).toBe(401);
      expect(
        await handleGpuWebhook(jsonEvent({ jobId, attempt: attempt + 1, status: "processing" })),
      ).toBe(409);
      expect(
        await handleGpuWebhook(
          jsonEvent({ jobId, attempt, status: "processing", progress: 40, etaSeconds: 90 }),
        ),
      ).toBe(200);
      const progress = unwrap(await getModelGeneration(a.orgSlug, { jobId }));
      expect(progress).toMatchObject({ status: "processing", progress: 40, etaSeconds: 90 });
      // Un résultat signé pour une autre génération ne passe pas.
      const forged = resultUpload(jobId, attempt);
      forged.headers.set("x-ar-job-id", crypto.randomUUID());
      expect(await handleGpuWebhook(forged)).toBe(401);
      expect(await handleGpuWebhook(resultUpload(jobId, attempt))).toBe(200);
    };
    await runPending();

    const ready = unwrap(await getModelGeneration(a.orgSlug, { jobId: job.id }));
    expect(ready.status).toBe("ready");
    expect(ready.glbUrl).toContain("/generation/");
    // Le job terminé n'accepte plus d'événement.
    expect(await handleGpuWebhook(jsonEvent({ jobId: job.id, attempt: 1, status: "failed" }))).toBe(
      409,
    );
  });

  it("une autre organisation ne voit ni ne valide la génération", async () => {
    actAs(b.userId);
    expect(await getModelGeneration(b.orgSlug, { jobId: job.id })).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
    expect(await acceptGeneratedModel(b.orgSlug, { jobId: job.id })).toEqual({
      ok: false,
      error: "NOT_FOUND",
    });
  });

  it("la validation crée le modèle public associé au plat", async () => {
    actAs(a.userId);
    const { modelId } = unwrap(await acceptGeneratedModel(a.orgSlug, { jobId: job.id }));
    const [model] = await db.select().from(dishModels).where(eq(dishModels.id, modelId));
    expect(model).toMatchObject({
      organizationId: a.organizationId,
      dishId: dishA,
      source: "generated",
      realWidthCm: 24,
    });
    expect(model!.fileKey.startsWith(`${a.organizationId}/${a.restaurantId}/public/models/`)).toBe(
      true,
    );
    // Idempotent, et plus de relance possible.
    expect(unwrap(await acceptGeneratedModel(a.orgSlug, { jobId: job.id })).modelId).toBe(modelId);
    expect(await retryModelGeneration(a.orgSlug, { jobId: job.id })).toEqual({
      ok: false,
      error: "NOT_READY",
    });
  });
});

describe("relance", () => {
  it("nouvelle tentative avec une nouvelle graine ; l'ancienne tentative est ignorée", async () => {
    actAs(a.userId);
    worker.behaviour = async ({ jobId, attempt }) => {
      await handleGpuWebhook(jsonEvent({ jobId, attempt, status: "failed", error: "NO_OBJECT" }));
    };
    const job = unwrap(await startModelGeneration(a.orgSlug, startForm(a, dishA)));
    await runPending();
    expect(unwrap(await getModelGeneration(a.orgSlug, { jobId: job.id }))).toMatchObject({
      status: "failed",
      error: "NO_OBJECT",
    });

    worker.behaviour = null;
    const retried = unwrap(await retryModelGeneration(a.orgSlug, { jobId: job.id }));
    expect(retried).toMatchObject({ status: "queued", attempt: 2, error: null });
    expect(await handleGpuWebhook(resultUpload(job.id, 1))).toBe(409);
    expect(await handleGpuWebhook(resultUpload(job.id, 2))).toBe(200);
  });
});
