/** Plages de tables (QR codes « Table N ») et URL encodée dans les QR. */
import { describe, expect, it } from "vitest";

import { tableRange } from "@/features/qr-codes/qr";

describe("tableRange", () => {
  it("génère la plage demandée", () => {
    expect(tableRange(3, 5)).toEqual(["3", "4", "5"]);
  });

  it.each([
    [0, 3],
    [5, 3],
    [1, 501],
    [1.5, 3],
  ])("refuse %d -> %d", (from, to) => {
    expect(tableRange(from, to)).toBeNull();
  });
});
