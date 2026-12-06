"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import type { DishView } from "../view-model";

import styles from "./menu.module.css";

/** Distance (px) au-delà de laquelle un glissement vers le bas ferme la fiche (téléphone). */
const DRAG_CLOSE_DISTANCE = 120;
const PHONE_QUERY = "(max-width: 639px)";

export type DishDialogLabels = { close: string; soldOut: string };

/**
 * Fiche du plat. Les cartes sont rendues côté serveur (children) : un clic sur un élément
 * [data-dish-id] ouvre la fiche. Un seul <dialog> natif en mode modal :
 *  - le reste de la page devient inerte (piège de focus natif), Échap ferme ;
 *  - le focus va sur « Fermer » à l'ouverture et revient au déclencheur à la fermeture ;
 *  - un clic sur le fond ferme ; au téléphone, glisser la poignée vers le bas ferme.
 * Présentation (bottom sheet, panneau latéral, modale centrée) : CSS uniquement.
 */
export function DishDialogHost({
  dishes,
  labels,
  children,
}: Readonly<{
  dishes: Record<string, DishView>;
  labels: DishDialogLabels;
  children: ReactNode;
}>) {
  const [openId, setOpenId] = useState<string | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const drag = useRef<{ startY: number; dy: number } | null>(null);
  const dish = openId ? dishes[openId] : undefined;

  const close = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
    else setOpenId(null);
  }, []);

  // Ouverture : showModal() une fois le contenu rendu, focus sur « Fermer », page figée.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dish || !dialog || dialog.open) return;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    closeRef.current?.focus();
    document.documentElement.style.overflow = "hidden";
  }, [dish]);

  const handleClosed = useCallback(() => {
    document.documentElement.style.overflow = "";
    setOpenId(null);
    const trigger = triggerRef.current;
    triggerRef.current = null;
    trigger?.focus();
  }, []);

  // Page libérée si le composant disparaît fiche ouverte.
  useEffect(
    () => () => {
      document.documentElement.style.overflow = "";
    },
    [],
  );

  // Délégation : un clic (souris, toucher, ou Entrée / Espace sur le <button> du plat) sur un
  // [data-dish-id] ouvre sa fiche. Écouteur natif : les déclencheurs sont des boutons rendus
  // côté serveur, le conteneur lui-même n'est pas interactif.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const openFrom = (event: MouseEvent) => {
      const trigger = (event.target as HTMLElement).closest<HTMLElement>("[data-dish-id]");
      const id = trigger?.dataset.dishId;
      if (!trigger || !id || !dishes[id]) return;
      triggerRef.current = trigger;
      setOpenId(id);
    };
    host.addEventListener("click", openFrom);
    return () => host.removeEventListener("click", openFrom);
  }, [dishes]);

  // Clic sur le fond (le <dialog> lui-même, hors de son contenu) : fermeture. Au clavier,
  // Échap (natif) et le bouton « Fermer » jouent ce rôle.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const closeOnBackdrop = (event: MouseEvent) => {
      if (event.target === dialog) close();
    };
    dialog.addEventListener("click", closeOnBackdrop);
    return () => dialog.removeEventListener("click", closeOnBackdrop);
  }, [close]);

  // --- Glissement vers le bas (téléphone uniquement) -------------------------------------
  function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!window.matchMedia(PHONE_QUERY).matches) return;
    drag.current = { startY: event.clientY, dy: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (dialogRef.current) dialogRef.current.dataset.dragging = "true";
  }

  function moveDrag(event: React.PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    const dialog = dialogRef.current;
    if (!state || !dialog) return;
    state.dy = Math.max(0, event.clientY - state.startY);
    dialog.style.transform = `translateY(${state.dy}px)`;
  }

  function endDrag() {
    const state = drag.current;
    const dialog = dialogRef.current;
    drag.current = null;
    if (!state || !dialog) return;
    delete dialog.dataset.dragging;
    dialog.style.transform = "";
    if (state.dy > DRAG_CLOSE_DISTANCE) close();
  }

  return (
    <div ref={hostRef}>
      {children}
      <dialog
        ref={dialogRef}
        className={styles.sheet}
        aria-labelledby="dish-dialog-title"
        data-sold-out={dish ? !dish.isAvailable : undefined}
        data-has-media={dish ? dish.imageUrl !== null : undefined}
        onClose={handleClosed}
      >
        {dish && (
          <>
            <div
              className={styles.sheetGrab}
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              aria-hidden="true"
            >
              <span />
            </div>
            <button
              ref={closeRef}
              type="button"
              className={styles.close}
              onClick={close}
              aria-label={labels.close}
            >
              <CloseIcon />
            </button>
            <div className={styles.sheetScroll}>
              <div className={styles.sheetLayout}>
                {dish.imageUrl && (
                  <div className={styles.sheetMedia}>
                    <Image
                      src={dish.imageUrl}
                      alt={dish.imageAlt}
                      fill
                      sizes="(min-width: 1024px) 440px, (min-width: 640px) 440px, 100vw"
                    />
                  </div>
                )}
                <div className={styles.sheetText}>
                  <h2 id="dish-dialog-title" className={styles.sheetTitle} lang={dish.name.lang}>
                    {dish.name.value}
                  </h2>
                  <p className={styles.sheetPrice}>
                    <span>{dish.price}</span>
                    {!dish.isAvailable && <span className={styles.badge}>{labels.soldOut}</span>}
                  </p>
                  {dish.description && (
                    <p className={styles.sheetDescription} lang={dish.description.lang}>
                      {dish.description.value}
                    </p>
                  )}
                  {/*
                   * Phase 2 (AR) : emplacement réservé au bouton « Voir en AR ». Non affiché tant
                   * que le visualiseur <model-viewer> n'existe pas.
                   */}
                  <div data-slot="ar-viewer" hidden />
                </div>
              </div>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}
