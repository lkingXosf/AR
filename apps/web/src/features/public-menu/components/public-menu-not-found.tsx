"use client";

import { useParams } from "next/navigation";

import { directionOf, MENU_STRINGS, uiLocale } from "../i18n";

import { menuFontVariables } from "./fonts";
import styles from "./not-found.module.css";

/**
 * Menu introuvable (slug inconnu ou restaurant non publié), traduit d'après la langue de l'URL.
 * Composant client : not-found.tsx ne reçoit pas les paramètres de la route.
 */
export function PublicMenuNotFound() {
  const params = useParams<{ locale?: string }>();
  const locale = uiLocale(params?.locale ?? "");
  const strings = MENU_STRINGS[locale];
  return (
    <main className={`${styles.page} ${menuFontVariables}`} dir={directionOf(locale)} lang={locale}>
      <p className={styles.code}>404</p>
      <h1 className={styles.title}>{strings.notFoundTitle}</h1>
      <p className={styles.body}>{strings.notFoundBody}</p>
    </main>
  );
}
