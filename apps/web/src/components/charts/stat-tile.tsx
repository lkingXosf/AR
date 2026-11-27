import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react";

import { cn } from "@/lib/utils/cn";

/**
 * Tuile de chiffre clé : libellé, valeur, variation facultative vs période précédente.
 * La variation n'est jamais portée par la couleur seule : flèche + texte (« en hausse »).
 */
export function StatTile({
  label,
  value,
  hint,
  delta,
}: {
  label: string;
  value: string;
  hint?: string;
  delta?: { value: string; direction: "up" | "down"; label: string; good: boolean };
}) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-xs">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      {delta && (
        <p
          className={cn(
            "mt-2 flex items-center gap-1 text-xs font-medium",
            delta.good ? "text-success" : "text-destructive",
          )}
        >
          {delta.direction === "up" ? (
            <ArrowUpRightIcon className="size-3.5" />
          ) : (
            <ArrowDownRightIcon className="size-3.5" />
          )}
          <span className="tabular-nums">{delta.value}</span>
          <span className="font-normal text-muted-foreground">{delta.label}</span>
        </p>
      )}
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
