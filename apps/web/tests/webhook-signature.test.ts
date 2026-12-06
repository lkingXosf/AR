/** Signature HMAC partagée des webhooks (corps texte ou binaire, contexte lié). */
import { describe, expect, it } from "vitest";

import { signWebhook, verifyWebhookSignature } from "@/lib/webhooks/signature";

const SECRET = "whsec-gpu-test";
const NOW = 1_800_000_000;
const GLB = new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 12, 0, 0, 0]);

describe("verifyWebhookSignature", () => {
  it("vérifie un corps binaire", () => {
    const header = signWebhook(SECRET, GLB, NOW);
    expect(verifyWebhookSignature(SECRET, GLB, header, { nowSeconds: NOW })).toBe(true);
    const altered = GLB.slice();
    altered[11] = 1;
    expect(verifyWebhookSignature(SECRET, altered, header, { nowSeconds: NOW })).toBe(false);
  });

  it("lie la signature au contexte (job et tentative)", () => {
    const header = signWebhook(SECRET, GLB, NOW, "job-1.1");
    const options = { nowSeconds: NOW };
    expect(verifyWebhookSignature(SECRET, GLB, header, { ...options, context: "job-1.1" })).toBe(
      true,
    );
    expect(verifyWebhookSignature(SECRET, GLB, header, { ...options, context: "job-2.1" })).toBe(
      false,
    );
    expect(verifyWebhookSignature(SECRET, GLB, header, { ...options, context: "job-1.2" })).toBe(
      false,
    );
    expect(verifyWebhookSignature(SECRET, GLB, header, options)).toBe(false);
  });

  it("refuse une signature expirée", () => {
    const header = signWebhook(SECRET, "{}", NOW - 600);
    expect(verifyWebhookSignature(SECRET, "{}", header, { nowSeconds: NOW })).toBe(false);
  });

  it("produit les mêmes signatures que le worker Python (vecteurs partagés)", () => {
    // Mêmes vecteurs dans services/gpu-worker/tests/test_signature.py.
    const t = 1_800_000_000;
    expect(signWebhook("whsec-vector", '{"jobId":"x"}', t)).toBe(
      `t=${t},v1=12e9ba0ca53c53f7e4c30895e956f1065b85567819d903c51a69615cd45f2a7c`,
    );
    expect(signWebhook("whsec-vector", GLB, t, "job-1.2")).toBe(
      `t=${t},v1=a59d97f748ed7c7e6faf1b9ba855d4a6ca99bff9ea9ce12f777b867eba378e2d`,
    );
  });
});
