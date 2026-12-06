/** Signature HMAC des webhooks de paiement (sans base de données). */
import { describe, expect, it } from "vitest";

import { signPayload, verifySignature } from "@/features/billing/providers/signature";

const SECRET = "whsec-test-0123456789";
const BODY = JSON.stringify({ id: "evt_1", type: "subscription.activated" });
const NOW = 1_800_000_000;

describe("verifySignature", () => {
  it("accepte une signature valide et récente", () => {
    expect(verifySignature(SECRET, BODY, signPayload(SECRET, BODY, NOW), NOW)).toBe(true);
    expect(verifySignature(SECRET, BODY, signPayload(SECRET, BODY, NOW - 299), NOW)).toBe(true);
  });

  it("refuse un corps modifié", () => {
    const header = signPayload(SECRET, BODY, NOW);
    expect(verifySignature(SECRET, `${BODY} `, header, NOW)).toBe(false);
  });

  it("refuse un autre secret", () => {
    expect(verifySignature(SECRET, BODY, signPayload("autre", BODY, NOW), NOW)).toBe(false);
  });

  it("refuse une signature trop ancienne ou trop en avance (rejeu)", () => {
    expect(verifySignature(SECRET, BODY, signPayload(SECRET, BODY, NOW - 301), NOW)).toBe(false);
    expect(verifySignature(SECRET, BODY, signPayload(SECRET, BODY, NOW + 301), NOW)).toBe(false);
  });

  it("refuse un timestamp réécrit avec l'ancien hmac", () => {
    const hmac = signPayload(SECRET, BODY, NOW - 3600).split("v1=")[1];
    expect(verifySignature(SECRET, BODY, `t=${NOW},v1=${hmac}`, NOW)).toBe(false);
  });

  it("refuse les en-têtes absents ou mal formés", () => {
    for (const header of [
      null,
      "",
      "t=abc,v1=00",
      `t=${NOW}`,
      `v1=${"a".repeat(64)}`,
      "n'importe quoi",
    ]) {
      expect(verifySignature(SECRET, BODY, header, NOW)).toBe(false);
    }
    expect(verifySignature(SECRET, BODY, `t=${NOW},v1=${"z".repeat(64)}`, NOW)).toBe(false);
  });
});
