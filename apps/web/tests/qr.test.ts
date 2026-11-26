/** URL des QR codes et plages de tables. */
import { describe, expect, it } from "vitest";

import { publicMenuUrl, tableRange } from "@/features/qr-codes/qr";

describe("publicMenuUrl", () => {
  it("pointe vers /m/slug sans langue (le proxy choisit celle du client)", () => {
    expect(publicMenuUrl("https://armenu.example", "dar-atlas")).toBe(
      "https://armenu.example/m/dar-atlas",
    );
  });

  it("ajoute la table en paramètre", () => {
    expect(publicMenuUrl("http://localhost:3000", "demo", "12")).toBe(
      "http://localhost:3000/m/demo?table=12",
    );
  });
});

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
