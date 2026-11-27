"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Barres horizontales d'une série unique, triées (classement).
 * Spécifications (skill dataviz) : barre <= 24px, extrémité arrondie de 4px et départ carré
 * sur la ligne de base, valeur au bout de la barre (texte en couleur de texte, jamais en
 * couleur de série), infobulle au survol. En RTL, les barres partent de la droite.
 */
export type BarItem = { id: string; label: string; value: number };

export function BarList({
  items,
  formatValue,
}: {
  items: BarItem[];
  formatValue: (value: number) => string;
}) {
  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.id} className="space-y-1">
          <p className="truncate text-sm">{item.label}</p>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center gap-2" tabIndex={0}>
                <div className="h-5 flex-1">
                  <div
                    className="h-full rounded-e-[4px] bg-chart-1 transition-[width] duration-500"
                    style={{ width: `${Math.max((item.value / max) * 100, 1)}%` }}
                  />
                </div>
                <span className="w-12 shrink-0 text-end text-sm font-medium tabular-nums">
                  {formatValue(item.value)}
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              {item.label} : {formatValue(item.value)}
            </TooltipContent>
          </Tooltip>
        </li>
      ))}
    </ul>
  );
}
