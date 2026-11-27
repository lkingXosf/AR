/** Seuils des jauges de quotas et cohérence des formules. */
import { describe, expect, it } from "vitest";

import { PLANS, quotaLevel } from "@/features/billing/plans";

describe("quotaLevel", () => {
  it("passe en avertissement à 80 % et en dépassement à la limite", () => {
    expect(quotaLevel(7, 10)).toBe("ok");
    expect(quotaLevel(8, 10)).toBe("warning");
    expect(quotaLevel(10, 10)).toBe("exceeded");
    expect(quotaLevel(12, 10)).toBe("exceeded");
  });

  it("n'alerte jamais sur un quota illimité", () => {
    expect(quotaLevel(10_000, null)).toBe("ok");
  });
});

describe("PLANS", () => {
  it("chaque formule supérieure est au moins aussi généreuse", () => {
    for (let index = 1; index < PLANS.length; index++) {
      const lower = PLANS[index - 1]!;
      const higher = PLANS[index]!;
      expect(higher.monthlyPrice).toBeGreaterThan(lower.monthlyPrice);
      for (const [key, limit] of Object.entries(higher.limits)) {
        const lowerLimit = lower.limits[key as keyof typeof lower.limits];
        if (limit !== null && lowerLimit !== null) expect(limit).toBeGreaterThanOrEqual(lowerLimit);
        if (lowerLimit === null) expect(limit).toBeNull();
      }
    }
  });
});
