/** Contrôle de l'en-tête des fichiers .glb avant upload. */
import { describe, expect, it } from "vitest";

import { checkGlbHeader, GLB_MAX_BYTES } from "@/features/ar-viewer/glb";

function header(magic: number, version: number, length: number): ArrayBuffer {
  const buffer = new ArrayBuffer(12);
  const view = new DataView(buffer);
  view.setUint32(0, magic, true);
  view.setUint32(4, version, true);
  view.setUint32(8, length, true);
  return buffer;
}

const GLTF = 0x46546c67;

describe("checkGlbHeader", () => {
  it("accepte un GLB 2.0 dont la longueur correspond au fichier", () => {
    expect(checkGlbHeader(header(GLTF, 2, 2048), 2048)).toEqual({ ok: true });
  });

  it("refuse un autre format, une autre version ou une longueur incohérente", () => {
    expect(checkGlbHeader(header(0x04034b50, 2, 2048), 2048).ok).toBe(false); // zip
    expect(checkGlbHeader(header(GLTF, 1, 2048), 2048).ok).toBe(false);
    expect(checkGlbHeader(header(GLTF, 2, 1000), 2048).ok).toBe(false);
    expect(checkGlbHeader(new ArrayBuffer(4), 4).ok).toBe(false);
  });

  it("refuse un fichier trop lourd", () => {
    const size = GLB_MAX_BYTES + 1;
    expect(checkGlbHeader(header(GLTF, 2, size), size)).toEqual({ ok: false, reason: "tooLarge" });
  });
});
