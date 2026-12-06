"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import styles from "./menu.module.css";

export type LanguageMenuItem = {
  locale: string;
  href: string;
  /** Nom de la langue dans cette langue (« Français », « العربية »...). */
  label: string;
};

/**
 * Choix de la langue au téléphone : un bouton compact (code de langue) qui ouvre une petite
 * bottom sheet des langues activées, à portée du pouce. Masqué en CSS sur tablette et
 * ordinateur, où le sélecteur segmenté de l'en-tête prend le relais.
 */
export function LanguageMenu({
  current,
  items,
  title,
  closeLabel,
}: Readonly<{
  current: string;
  items: LanguageMenuItem[];
  title: string;
  closeLabel: string;
}>) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const currentLabel = items.find((item) => item.locale === current)?.label ?? current;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog || dialog.open) return;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    dialog.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
  }, [open]);

  // Clic sur le fond (le <dialog> lui-même) : fermeture.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClick = (event: MouseEvent) => {
      if (event.target === dialog) dialog.close();
    };
    dialog.addEventListener("click", onClick);
    return () => dialog.removeEventListener("click", onClick);
  }, []);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={styles.languageButton}
        aria-haspopup="dialog"
        aria-label={`${title} : ${currentLabel}`}
        onClick={() => setOpen(true)}
      >
        <GlobeIcon />
        <span aria-hidden="true">{current.toUpperCase()}</span>
      </button>
      <dialog
        ref={dialogRef}
        className={styles.languageSheet}
        aria-label={title}
        onClose={() => {
          setOpen(false);
          buttonRef.current?.focus();
        }}
      >
        {open && (
          <>
            <div className={styles.languageSheetHeader}>
              <h2 className={styles.languageSheetTitle}>{title}</h2>
              <button
                type="button"
                className={styles.close}
                aria-label={closeLabel}
                onClick={() => dialogRef.current?.close()}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M18 6 6 18M6 6l12 12"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
            <ul className={styles.languageList}>
              {items.map((item) => (
                <li key={item.locale}>
                  <Link
                    href={item.href}
                    className={styles.languageOption}
                    hrefLang={item.locale}
                    lang={item.locale}
                    aria-current={item.locale === current ? "true" : undefined}
                    replace
                    scroll={false}
                    onClick={() => dialogRef.current?.close()}
                  >
                    {item.label}
                    {item.locale === current && <CheckIcon />}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </dialog>
    </>
  );
}

function GlobeIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
}

function CheckIcon() {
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
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
