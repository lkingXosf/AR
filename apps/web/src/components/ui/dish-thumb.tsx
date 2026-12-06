import { UtensilsIcon } from "lucide-react";

import { cn } from "@/lib/utils/cn";

/**
 * Vignette d'un plat : la photo si elle existe, sinon un aplat chaud avec l'initiale du plat
 * (teinte stable dérivée du nom, pour que le menu reste lisible même sans photos).
 */
export function DishThumb({
  name,
  photoUrl,
  className,
}: {
  name: string;
  photoUrl: string | null;
  className?: string;
}) {
  if (photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- URL servie par /api/files ou blob: local
      <img
        src={photoUrl}
        alt=""
        loading="lazy"
        className={cn("shrink-0 rounded-xl object-cover", className)}
      />
    );
  }
  const hue = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 50;
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl font-display text-xl font-semibold text-white/90",
        className,
      )}
      style={{
        background: `linear-gradient(135deg, oklch(0.68 0.13 ${25 + hue}), oklch(0.52 0.12 ${40 + hue}))`,
      }}
    >
      {name.trim().charAt(0) || <UtensilsIcon className="size-5" />}
    </div>
  );
}
