/** Règles côté client de l'import IA (fichiers, URL, champs incertains). */
import { describe, expect, it } from "vitest";

import { doubtfulFields, isWebUrl, validateImportFiles } from "@/features/menu-import/rules";

const file = (name: string, type: string, size = 1000) => ({ name, type, size });

describe("validateImportFiles", () => {
  it("accepte des photos multi-pages", () => {
    expect(
      validateImportFiles("image", [file("p1.jpg", "image/jpeg"), file("p2.png", "image/png")]),
    ).toBeNull();
  });

  it("refuse un type non prévu pour la source", () => {
    expect(validateImportFiles("pdf", [file("menu.jpg", "image/jpeg")])).toEqual({
      key: "fileInvalid",
      name: "menu.jpg",
    });
  });

  it("limite le nombre et la taille des fichiers", () => {
    expect(
      validateImportFiles("spreadsheet", [file("a.csv", "text/csv"), file("b.csv", "text/csv")]),
    ).toEqual({ key: "tooManyFiles" });
    expect(validateImportFiles("image", [])).toEqual({ key: "tooManyFiles" });
    expect(
      validateImportFiles("pdf", [file("big.pdf", "application/pdf", 11 * 1024 * 1024)]),
    ).toEqual({ key: "fileTooLarge", name: "big.pdf" });
  });

  it("reconnaît un .xlsx par son extension si le type est vide", () => {
    expect(validateImportFiles("spreadsheet", [file("carte.xlsx", "")])).toBeNull();
  });
});

describe("isWebUrl", () => {
  it.each(["https://resto.example/menu", "http://www.example.ma"])("accepte %s", (url) => {
    expect(isWebUrl(url)).toBe(true);
  });
  it.each(["", "menu", "ftp://example.com", "javascript:alert(1)", "http://localhost"])(
    "refuse %j",
    (url) => {
      expect(isWebUrl(url)).toBe(false);
    },
  );
});

describe("doubtfulFields", () => {
  it("signale les champs sous le seuil et un prix absent", () => {
    expect(doubtfulFields({ name: 0.9, description: 0.5, price: 0.9 }, 1000)).toEqual([
      "description",
    ]);
    expect(doubtfulFields({ name: 0.9, description: 0.9, price: 0.95 }, null)).toEqual(["price"]);
  });
});
