/** Redirection après connexion (?next=) : uniquement vers un chemin interne. */
import { describe, expect, it } from "vitest";

import { safeNextPath } from "@/features/auth/redirect";

describe("safeNextPath", () => {
  it("accepte un chemin interne", () => {
    expect(safeNextPath("/fr/app/atlas")).toBe("/fr/app/atlas");
    expect(safeNextPath("/ar/app/atlas?tab=menu")).toBe("/ar/app/atlas?tab=menu");
  });

  it.each([
    null,
    undefined,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "fr/app",
  ])("refuse %j", (value) => {
    expect(safeNextPath(value)).toBeNull();
  });
});
