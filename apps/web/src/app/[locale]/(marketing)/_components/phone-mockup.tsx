import { BoxIcon, ScanLineIcon } from "lucide-react";

/** Illustration du hero : un téléphone affichant une fiche plat avec le bouton AR. Pur CSS/SVG. */
export function PhoneMockup({
  dish,
  price,
  arLabel,
}: {
  dish: string;
  price: string;
  arLabel: string;
}) {
  return (
    <div className="relative mx-auto w-full max-w-[19rem]" aria-hidden="true">
      {/* Halo */}
      <div className="absolute -inset-10 -z-10 rounded-full bg-primary/15 blur-3xl" />

      <div className="rounded-[2.5rem] border-[10px] border-foreground/90 bg-card shadow-2xl">
        <div className="mx-auto mt-2 h-1.5 w-16 rounded-full bg-foreground/20" />
        <div className="space-y-4 p-4">
          {/* Plat « posé » sur la table, avec repères AR */}
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-gradient-to-b from-secondary to-accent">
            <div className="absolute inset-x-6 bottom-8 h-10 rounded-[50%] bg-foreground/10 blur-md" />
            <DishIllustration className="absolute inset-0 m-auto size-3/4" />
            <ScanLineIcon className="absolute start-3 top-3 size-6 text-primary/70" />
            <span className="absolute end-3 top-3 rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-primary uppercase">
              AR
            </span>
          </div>

          <div className="space-y-1">
            <p className="font-display text-lg leading-tight font-semibold">{dish}</p>
            <p className="text-sm font-medium text-primary">{price}</p>
          </div>

          <div className="flex items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground">
            <BoxIcon className="size-4" />
            {arLabel}
          </div>

          <div className="flex gap-2">
            <div className="h-2 flex-1 rounded-full bg-muted" />
            <div className="h-2 w-10 rounded-full bg-muted" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Tajine stylisé (vue de trois quarts). */
function DishIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className}>
      <ellipse cx="100" cy="150" rx="88" ry="24" className="fill-olive/80" />
      <ellipse cx="100" cy="144" rx="78" ry="18" className="fill-olive" />
      <path
        d="M38 140 C 45 85, 80 40, 100 30 C 120 40, 155 85, 162 140 Z"
        className="fill-primary"
      />
      <path
        d="M52 132 C 60 92, 84 56, 100 46"
        className="fill-none stroke-primary-foreground/30"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="100" cy="26" r="9" className="fill-primary" />
      <path
        d="M40 138 Q 100 156 160 138"
        className="fill-none stroke-foreground/15"
        strokeWidth="3"
      />
    </svg>
  );
}
