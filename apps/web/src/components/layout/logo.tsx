import { cn } from "@/lib/utils/cn";

/**
 * Logo provisoire : une assiette vue de dessus d'où sort un cube (le plat en 3D / AR).
 * Remplaçable par le logo définitif sans toucher aux pages.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8", className)}>
      <circle cx="16" cy="16" r="15" className="fill-primary" />
      <circle
        cx="16"
        cy="16"
        r="10.5"
        className="fill-none stroke-primary-foreground/35"
        strokeWidth="1.2"
      />
      <path
        d="M16 8.5 22.5 12v8L16 23.5 9.5 20v-8Z"
        className="fill-primary-foreground/15 stroke-primary-foreground"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 12 16 15.5 22.5 12M16 15.5v8"
        className="fill-none stroke-primary-foreground"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="font-display text-xl font-semibold tracking-tight">AR Menu</span>
    </span>
  );
}
