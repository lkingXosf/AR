/** Saisie des prix (centimes) et repli des textes multilingues. */
import { describe, expect, it } from "vitest";

import { localize } from "@/lib/localized-text";
import { parsePrice, priceToInput } from "@/lib/money";

describe("parsePrice", () => {
  it.each([
    ["145", 14500],
    ["145,5", 14550],
    ["145.50", 14550],
    [" 1 450,00 ", 145000],
    ["0", 0],
    ["12.", 1200],
  ])("%j -> %d centimes", (input, cents) => {
    expect(parsePrice(input)).toBe(cents);
  });

  it.each(["", "abc", "-5", "1.234", "1,2,3", "1e3"])("refuse %j", (input) => {
    expect(parsePrice(input)).toBeNull();
  });

  it("priceToInput est l'inverse de parsePrice", () => {
    for (const cents of [0, 5, 1500, 14550, 999999]) {
      expect(parsePrice(priceToInput(cents))).toBe(cents);
    }
  });
});

describe("localize", () => {
  const text = { fr: "Thé", ar: "أتاي" };

  it("renvoie la langue demandée", () => {
    expect(localize(text, "ar", "fr")).toBe("أتاي");
  });

  it("se replie sur la langue par défaut, puis sur n'importe quelle traduction", () => {
    expect(localize(text, "en", "fr")).toBe("Thé");
    expect(localize({ ar: "أتاي" }, "en", "fr")).toBe("أتاي");
    expect(localize(null, "fr")).toBe("");
  });
});
