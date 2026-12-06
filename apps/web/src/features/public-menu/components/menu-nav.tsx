"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import styles from "./menu.module.css";

export type MenuNavItem = { anchor: string; label: string; lang: string };

/**
 * Navigation des catégories : liens d'ancre (utilisables sans JavaScript), complétés par
 *  - la catégorie active suivie au scroll (aria-current), onglet ramené dans la zone visible ;
 *  - le nom du restaurant en version compacte quand le grand titre quitte l'écran.
 * La présentation (onglets horizontaux collants, ou colonne latérale) est entièrement CSS.
 */
export function MenuNav({
  items,
  restaurantName,
  heading,
  titleId,
  actions,
}: Readonly<{
  items: MenuNavItem[];
  restaurantName: string;
  heading: string;
  /** id du grand titre de l'en-tête, observé pour réduire la barre. */
  titleId: string;
  /** Contenu de la barre réduite, côté fin (ex. bouton des langues au téléphone). */
  actions?: ReactNode;
}>) {
  const [active, setActive] = useState(items[0]?.anchor ?? "");
  const [condensed, setCondensed] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  // Catégorie active : la dernière section dont le haut a passé le premier tiers de l'écran.
  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.anchor))
      .filter((section): section is HTMLElement => section !== null);
    if (sections.length === 0) return;

    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        const current = sections.find((section) => visible.has(section.id));
        if (current) setActive(current.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  }, [items]);

  // En-tête réduit dès que le grand titre n'est plus visible.
  useEffect(() => {
    const title = document.getElementById(titleId);
    if (!title) return;
    const observer = new IntersectionObserver(([entry]) => setCondensed(!entry?.isIntersecting));
    observer.observe(title);
    return () => observer.disconnect();
  }, [titleId]);

  // Onglet actif ramené dans la zone visible de la barre défilante (téléphone, tablette).
  useEffect(() => {
    const list = listRef.current;
    const link = list?.querySelector<HTMLElement>(`[data-anchor="${CSS.escape(active)}"]`);
    if (!list || !link || list.scrollWidth <= list.clientWidth) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    link.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: reduce ? "auto" : "smooth",
    });
  }, [active]);

  return (
    <nav className={styles.nav} aria-labelledby="menu-nav-heading" data-condensed={condensed}>
      <div className={styles.navBar}>
        <span className={styles.navTitle} aria-hidden="true">
          {restaurantName}
        </span>
        {/* Barre masquée tant que le grand titre est visible : rien à atteindre au clavier. */}
        <div inert={!condensed}>{actions}</div>
      </div>
      <h2 id="menu-nav-heading" className={styles.navHeading}>
        {heading}
      </h2>
      <ul ref={listRef} className={styles.tabs}>
        {items.map((item) => (
          <li key={item.anchor}>
            <a
              href={`#${item.anchor}`}
              className={styles.tab}
              data-anchor={item.anchor}
              lang={item.lang}
              aria-current={item.anchor === active ? "true" : undefined}
              onClick={() => setActive(item.anchor)}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
