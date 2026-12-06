"use client";

import { BoxIcon, FlameIcon, LeafIcon, SparklesIcon, StarIcon, WheatOffIcon } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { LogoMark } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ArViewer } from "@/features/ar-viewer";
import { DishThumb } from "@/components/ui/dish-thumb";
import type { DishTag } from "@/features/menu";
import { isLocale, type Locale } from "@/i18n/config";
import { Link } from "@/i18n/navigation";
import { localize, type LocalizedText } from "@/lib/localized-text";
import { centsToAmount } from "@/lib/money";
import { cn } from "@/lib/utils/cn";

import { track } from "../track";
import type { PublicMenuViewData, PublicMenuViewDish as PublicDish } from "../view-types";

const TAG_ICONS: Partial<Record<DishTag, ReactNode>> = {
  signature: <StarIcon />,
  new: <SparklesIcon />,
  vegetarian: <LeafIcon />,
  vegan: <LeafIcon />,
  spicy: <FlameIcon />,
  glutenFree: <WheatOffIcon />,
};

/**
 * Menu public mobile-first (/[locale]/m/[slug]) : barre de catégories collante qui suit le
 * défilement, cartes des plats, fiche plat en tiroir avec photo ou viewer 3D / AR.
 */
export function PublicMenuView({ menu }: { menu: PublicMenuViewData }) {
  const t = useTranslations("publicMenu");
  const locale = useLocale() as Locale;
  const { restaurant } = menu;
  // Plusieurs menus (ex. midi / soir) : onglets ; un seul : pas d'onglets.
  const [menuIndex, setMenuIndex] = useState(0);
  const categories = useMemo(() => menu.menus[menuIndex]?.categories ?? [], [menu, menuIndex]);
  const fallback = isLocale(restaurant.defaultLocale) ? restaurant.defaultLocale : undefined;
  const available = restaurant.enabledLocales.filter(isLocale);
  const [selected, setSelected] = useState<PublicDish | null>(null);
  const [activeCategory, setActiveCategory] = useState(categories[0]?.id);
  const navRef = useRef<HTMLDivElement>(null);

  const text = (value: LocalizedText | null) => localize(value, locale, fallback);

  useEffect(() => {
    track({ type: "menu_view", slug: restaurant.slug, locale });
  }, [restaurant.slug, locale]);

  // Catégorie active = section visible en haut de l'écran.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible) setActiveCategory(visible.target.id.replace("category-", ""));
      },
      { rootMargin: "-120px 0px -65% 0px" },
    );
    categories.forEach((category) => {
      const element = document.getElementById(`category-${category.id}`);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [categories]);

  // Garde le bouton de la catégorie active visible dans la barre horizontale.
  useEffect(() => {
    navRef.current
      ?.querySelector(`[data-category="${activeCategory}"]`)
      ?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [activeCategory]);

  function openDish(dish: PublicDish) {
    setSelected(dish);
    track({ type: "dish_view", slug: restaurant.slug, dishId: dish.id });
  }

  return (
    <div className="mx-auto min-h-dvh w-full max-w-2xl bg-background">
      <header className="px-5 pt-6 pb-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{restaurant.name}</h1>
          <div className="flex items-center">
            <LocaleSwitcher compact available={available.length > 0 ? available : undefined} />
            <ThemeToggle />
          </div>
        </div>
        {menu.menus.length > 1 && (
          <div
            role="tablist"
            aria-label={t("menus")}
            className="mt-4 flex gap-1 rounded-full bg-muted p-1"
          >
            {menu.menus.map((section, index) => (
              <button
                key={section.id}
                type="button"
                role="tab"
                aria-selected={index === menuIndex}
                onClick={() => {
                  setMenuIndex(index);
                  window.scrollTo({ top: 0 });
                }}
                className={cn(
                  "flex-1 rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                  index === menuIndex ? "bg-background shadow-sm" : "text-muted-foreground",
                )}
              >
                {text(section.name)}
              </button>
            ))}
          </div>
        )}
      </header>

      {categories.length > 0 && (
        <nav
          ref={navRef}
          aria-label={t("categories")}
          className="sticky top-0 z-20 flex [scrollbar-width:none] gap-2 overflow-x-auto border-b bg-background/90 px-5 py-3 backdrop-blur"
        >
          {categories.map((category) => (
            <a
              key={category.id}
              href={`#category-${category.id}`}
              data-category={category.id}
              className={cn(
                "shrink-0 rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                activeCategory === category.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground hover:bg-accent",
              )}
            >
              {text(category.name)}
            </a>
          ))}
        </nav>
      )}

      <main className="space-y-10 px-5 py-6">
        {categories.length === 0 ? (
          <div className="py-24 text-center">
            <h2 className="font-display text-2xl font-semibold">{t("emptyTitle")}</h2>
            <p className="mt-2 text-muted-foreground">{t("emptyBody")}</p>
          </div>
        ) : (
          categories.map((category) => (
            <section
              key={category.id}
              id={`category-${category.id}`}
              className="scroll-mt-20 space-y-4"
            >
              <div>
                <h2 className="font-display text-2xl font-semibold">{text(category.name)}</h2>
                {text(category.description) && (
                  <p className="mt-1 text-sm text-muted-foreground">{text(category.description)}</p>
                )}
              </div>
              <ul className="space-y-3">
                {category.dishes.map((dish) => (
                  <li key={dish.id}>
                    <DishCard
                      dish={dish}
                      name={text(dish.name)}
                      description={text(dish.description)}
                      currency={restaurant.currency}
                      onOpen={() => openDish(dish)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </main>

      <footer className="flex items-center justify-center gap-2 pt-4 pb-10 text-xs text-muted-foreground">
        <LogoMark className="size-4" />
        <Link href="/" className="hover:text-foreground">
          {t("poweredBy")}
        </Link>
      </footer>

      <DishSheet
        dish={selected}
        currency={restaurant.currency}
        text={text}
        onClose={() => setSelected(null)}
        onArOpen={(dish) => track({ type: "ar_open", slug: restaurant.slug, dishId: dish.id })}
      />
    </div>
  );
}

function Price({ cents, currency }: { cents: number; currency: string }) {
  const format = useFormatter();
  return <>{format.number(centsToAmount(cents), { style: "currency", currency })}</>;
}

function TagList({ tags, className }: { tags: DishTag[]; className?: string }) {
  const t = useTranslations("dishTags");
  if (tags.length === 0) return null;
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {tags.map((tag) => (
        <Badge
          key={tag}
          variant="secondary"
          className={cn(
            "gap-1 font-normal [&>svg]:size-3",
            tag === "signature" && "bg-primary/10 text-primary",
            (tag === "vegetarian" || tag === "vegan") && "bg-olive/15 text-olive",
          )}
        >
          {TAG_ICONS[tag]}
          {t(tag)}
        </Badge>
      ))}
    </div>
  );
}

function DishCard({
  dish,
  name,
  description,
  currency,
  onOpen,
}: {
  dish: PublicDish;
  name: string;
  description: string;
  currency: string;
  onOpen: () => void;
}) {
  const t = useTranslations("publicMenu");
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex w-full gap-4 rounded-2xl border bg-card p-3 text-start shadow-xs transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        !dish.isAvailable && "opacity-60",
      )}
    >
      <div className="relative">
        <DishThumb
          name={name}
          photoUrl={dish.imageUrl}
          className={cn("size-24", !dish.isAvailable && "grayscale")}
        />
        {dish.model && (
          <span className="absolute -end-1.5 -bottom-1.5 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground shadow">
            <BoxIcon className="size-3" />
            AR
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="leading-snug font-semibold">{name}</h3>
        {description && (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{description}</p>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span className="font-semibold text-primary">
            <Price cents={dish.priceCents} currency={currency} />
          </span>
          {!dish.isAvailable && (
            <Badge variant="outline" className="text-muted-foreground">
              {t("unavailable")}
            </Badge>
          )}
        </div>
      </div>
    </button>
  );
}

function DishSheet({
  dish,
  currency,
  text,
  onClose,
  onArOpen,
}: {
  dish: PublicDish | null;
  currency: string;
  text: (value: LocalizedText | null) => string;
  onClose: () => void;
  onArOpen: (dish: PublicDish) => void;
}) {
  const t = useTranslations("publicMenu");
  const locale = useLocale();
  const name = dish ? text(dish.name) : "";
  const translated = dish ? Boolean(dish.name[locale as Locale]) : true;

  return (
    <Sheet open={dish !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[92dvh] max-w-2xl overflow-y-auto rounded-t-3xl px-5 pt-3 pb-8"
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-muted" />
        {dish && (
          <div className="space-y-5">
            {dish.model ? (
              <ArViewer
                src={dish.model.glbUrl}
                iosSrc={dish.model.usdzUrl}
                poster={dish.model.posterUrl ?? dish.imageUrl}
                realWidthCm={dish.model.realWidthCm}
                name={name}
                onArOpen={() => onArOpen(dish)}
              />
            ) : (
              <DishThumb
                name={name}
                photoUrl={dish.imageUrl}
                className="aspect-[4/3] w-full text-6xl"
              />
            )}
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-4">
                <SheetTitle className="font-display text-2xl font-semibold">{name}</SheetTitle>
                <span className="shrink-0 text-lg font-semibold text-primary">
                  <Price cents={dish.priceCents} currency={currency} />
                </span>
              </div>
              <SheetDescription className="text-base leading-relaxed">
                {text(dish.description)}
              </SheetDescription>
              {!translated && (
                <p className="text-xs text-muted-foreground italic">{t("translationMissing")}</p>
              )}
            </div>
            <TagList tags={dish.tags ?? []} />
            {!dish.isAvailable && (
              <Badge variant="outline" className="text-muted-foreground">
                {t("unavailable")}
              </Badge>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
