/** Échelle réelle des plats en AR (real_width_cm). */
import { describe, expect, it } from "vitest";

import { realScaleFactor } from "@/features/ar-viewer/scale";

describe("realScaleFactor", () => {
  it("ramène la plus grande dimension horizontale à la largeur réelle", () => {
    // Modèle de 2 m de large, plat réel de 30 cm -> 0,15.
    expect(realScaleFactor({ x: 2, y: 0.5, z: 1 }, 30)).toBeCloseTo(0.15);
    // Profondeur plus grande que la largeur : c'est elle qui compte.
    expect(realScaleFactor({ x: 0.05, y: 0.02, z: 0.1 }, 20)).toBeCloseTo(2);
  });

  it("ignore une largeur absente ou un modèle sans dimensions", () => {
    expect(realScaleFactor({ x: 1, y: 1, z: 1 }, null)).toBeNull();
    expect(realScaleFactor({ x: 1, y: 1, z: 1 }, 0)).toBeNull();
    expect(realScaleFactor({ x: 0, y: 0, z: 0 }, 25)).toBeNull();
  });

  it("refuse un facteur absurde (modèle cassé)", () => {
    expect(realScaleFactor({ x: 1e-9, y: 1, z: 1e-9 }, 25)).toBeNull();
  });
});
