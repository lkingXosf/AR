// @vitest-environment happy-dom
/**
 * Fiche du plat (bottom sheet / panneau / modale) : ouverture, focus, fermeture par le bouton
 * et par le fond, retour du focus au déclencheur. Échap est le comportement natif de <dialog>
 * (vérifié dans un vrai navigateur avec Playwright, voir la PR).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { DishDialogHost } from "@/features/public-menu/components/dish-dialog";
import type { DishView } from "@/features/public-menu/view-model";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DISH: DishView = {
  id: "d1",
  name: { value: "Harira", lang: "fr" },
  description: { value: "Soupe traditionnelle aux lentilles.", lang: "fr" },
  price: "25 MAD",
  isAvailable: false,
  imageUrl: null,
  imageAlt: "Photo : Harira",
};

let container: HTMLDivElement;
let root: Root;

beforeEach(async () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <DishDialogHost dishes={{ d1: DISH }} labels={{ close: "Fermer", soldOut: "Épuisé" }}>
        <button type="button" data-dish-id="d1">
          Harira
        </button>
        <button type="button" data-dish-id="inconnu">
          Autre
        </button>
      </DishDialogHost>,
    );
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

const trigger = () => container.querySelector<HTMLButtonElement>('[data-dish-id="d1"]')!;
const dialog = () => container.querySelector("dialog")!;
const closeButton = () =>
  container.querySelector<HTMLButtonElement>('button[aria-label="Fermer"]')!;

async function open() {
  trigger().focus();
  await act(async () => trigger().click());
}

describe("fiche du plat", () => {
  it("s'ouvre au clic, en modal, avec le contenu complet et le focus sur « Fermer »", async () => {
    expect(dialog().open).toBe(false);
    await open();

    expect(dialog().open).toBe(true);
    expect(dialog().getAttribute("aria-labelledby")).toBe("dish-dialog-title");
    expect(container.querySelector("#dish-dialog-title")?.textContent).toBe("Harira");
    expect(dialog().textContent).toContain("Soupe traditionnelle aux lentilles.");
    expect(dialog().textContent).toContain("25 MAD");
    expect(dialog().textContent).toContain("Épuisé");
    expect(dialog().dataset.soldOut).toBe("true");
    expect(document.activeElement).toBe(closeButton());
    // Page figée sous la fiche.
    expect(document.documentElement.style.overflow).toBe("hidden");
    // Emplacement du futur bouton « Voir en AR », masqué.
    expect(container.querySelector('[data-slot="ar-viewer"]')?.hasAttribute("hidden")).toBe(true);
  });

  it("se ferme par « Fermer » et rend le focus au déclencheur", async () => {
    await open();
    await act(async () => closeButton().click());

    expect(dialog().open).toBe(false);
    expect(document.activeElement).toBe(trigger());
    expect(document.documentElement.style.overflow).toBe("");
    expect(container.querySelector("#dish-dialog-title")).toBeNull();
  });

  it("se ferme par un clic sur le fond (le dialog lui-même), pas sur son contenu", async () => {
    await open();
    await act(async () => container.querySelector<HTMLElement>("#dish-dialog-title")!.click());
    expect(dialog().open).toBe(true);

    await act(async () => dialog().dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(dialog().open).toBe(false);
    expect(document.activeElement).toBe(trigger());
  });

  it("se ferme à la fermeture native (Échap déclenche close) et rend le focus", async () => {
    await open();
    await act(async () => dialog().close());
    expect(dialog().open).toBe(false);
    expect(document.activeElement).toBe(trigger());
  });

  it("ignore un plat inconnu", async () => {
    const other = container.querySelector<HTMLButtonElement>('[data-dish-id="inconnu"]')!;
    await act(async () => other.click());
    expect(dialog().open).toBe(false);
  });
});
