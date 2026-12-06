import Image from "next/image";
import Link from "next/link";

import { directionOf, MENU_STRINGS, menuLocales } from "../i18n";
import type { PublicMenu } from "../types";
import { buildMenuView, type DishView } from "../view-model";

import { DishDialogHost } from "./dish-dialog";
import { LanguageMenu } from "./language-menu";
import { menuFontVariables } from "./fonts";
import styles from "./menu.module.css";
import { MenuNav } from "./menu-nav";

const TITLE_ID = "menu-restaurant-name";

/**
 * Menu public complet (composant serveur). Seuls la navigation des catégories et la fiche du
 * plat sont des composants client ; tout le reste est du HTML rendu côté serveur.
 */
export function PublicMenuView({ menu, locale }: Readonly<{ menu: PublicMenu; locale: string }>) {
  const view = buildMenuView(menu, locale);
  const strings = MENU_STRINGS[view.locale];
  const dir = directionOf(view.locale);
  const dishes = Object.fromEntries(
    view.categories.flatMap((category) => category.dishes).map((dish) => [dish.id, dish]),
  );
  const showMenuNames = view.sections.length > 1;
  const locales = menuLocales(menu);
  // Téléphone : bouton compact + bottom sheet (dans l'en-tête et dans la barre réduite).
  const languageMenu =
    locales.length > 1 ? (
      <LanguageMenu
        current={view.locale}
        title={strings.languages}
        closeLabel={strings.close}
        items={locales.map((locale) => ({
          locale,
          href: `/${locale}/m/${menu.restaurant.slug}`,
          label: MENU_STRINGS[locale].languageName,
        }))}
      />
    ) : null;

  return (
    <div className={`${styles.root} ${menuFontVariables}`} dir={dir} lang={view.locale}>
      <header className={styles.masthead}>
        <div className={styles.mastheadText}>
          <p className={styles.eyebrow}>{strings.menuLabel}</p>
          <h1 id={TITLE_ID} className={styles.title}>
            {view.restaurantName}
          </h1>
        </div>
        {languageMenu}
        <div className={styles.headerLanguages}>
          <LanguageSwitcher
            slug={menu.restaurant.slug}
            current={view.locale}
            locales={locales}
            label={strings.languages}
          />
        </div>
      </header>

      {view.categories.length > 0 && (
        <MenuNav
          items={view.categories.map((category) => ({
            anchor: category.anchor,
            label: category.name.value,
            lang: category.name.lang,
          }))}
          restaurantName={view.restaurantName}
          heading={strings.categories}
          titleId={TITLE_ID}
          actions={languageMenu}
        />
      )}

      <DishDialogHost dishes={dishes} labels={{ close: strings.close, soldOut: strings.soldOut }}>
        <main className={styles.main}>
          {view.categories.length === 0 && <p className={styles.empty}>{strings.emptyMenu}</p>}
          {view.sections.map((section) => (
            <div key={section.id}>
              {showMenuNames && (
                <p className={styles.menuName} lang={section.name.lang}>
                  {section.name.value}
                </p>
              )}
              {section.categories.map((category) => (
                <section
                  key={category.id}
                  id={category.anchor}
                  className={styles.category}
                  aria-labelledby={`${category.anchor}-title`}
                >
                  <h2
                    id={`${category.anchor}-title`}
                    className={styles.categoryTitle}
                    lang={category.name.lang}
                  >
                    {category.name.value}
                  </h2>
                  {category.description && (
                    <p className={styles.categoryDescription} lang={category.description.lang}>
                      {category.description.value}
                    </p>
                  )}
                  <ul className={styles.dishes}>
                    {category.dishes.map((dish) => (
                      <li key={dish.id}>
                        <DishCard dish={dish} soldOutLabel={strings.soldOut} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ))}
        </main>
      </DishDialogHost>
    </div>
  );
}

/** Carte d'un plat : le bouton (nom) couvre toute la carte et ouvre la fiche. */
function DishCard({ dish, soldOutLabel }: Readonly<{ dish: DishView; soldOutLabel: string }>) {
  return (
    <article className={styles.card} data-sold-out={!dish.isAvailable}>
      <div className={styles.cardBody}>
        <div className={styles.dishRow}>
          <h3 className={styles.dishTitle}>
            <button
              type="button"
              className={styles.dishButton}
              data-dish-id={dish.id}
              aria-haspopup="dialog"
              lang={dish.name.lang}
            >
              <span className={styles.dishName}>{dish.name.value}</span>
            </button>
          </h3>
          <span className={styles.price}>{dish.price}</span>
        </div>
        {dish.description && (
          <p className={styles.description} lang={dish.description.lang}>
            {dish.description.value}
          </p>
        )}
        {!dish.isAvailable && <span className={styles.badge}>{soldOutLabel}</span>}
      </div>
      {dish.imageUrl && (
        <div className={styles.media}>
          <Image
            src={dish.imageUrl}
            alt={dish.imageAlt}
            fill
            sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 88px"
          />
        </div>
      )}
    </article>
  );
}

/** Langues activées par le restaurant : de simples liens (aucun JavaScript). */
function LanguageSwitcher({
  slug,
  current,
  locales,
  label,
}: Readonly<{
  slug: string;
  current: string;
  locales: string[];
  label: string;
}>) {
  if (locales.length < 2) return null;
  return (
    <nav aria-label={label}>
      <ul className={styles.languages}>
        {locales.map((locale) => (
          <li key={locale}>
            <Link
              href={`/${locale}/m/${slug}`}
              className={styles.language}
              hrefLang={locale}
              lang={locale}
              aria-current={locale === current ? "true" : undefined}
              replace
              scroll={false}
            >
              {MENU_STRINGS[locale as keyof typeof MENU_STRINGS].languageName}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
