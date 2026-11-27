"use client";

import { useEffect, useId, useRef, useState, type PointerEvent } from "react";

/**
 * Courbe d'une série unique (pas de légende : le titre nomme la série).
 * Spécifications (skill dataviz) : trait 2px, aplat à 10 %, grille 1px discrète, une seule
 * échelle Y, réticule + infobulle au survol, point >= 8px avec anneau de 2px couleur surface.
 * L'axe du temps reste de gauche à droite, y compris en arabe.
 */
export type LinePoint = { x: string; y: number };

const HEIGHT = 220;
const PAD = { top: 12, right: 12, bottom: 28, left: 44 };

/** Graduations « rondes » de 0 au maximum (4 intervalles). */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const rough = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough)!;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
}

export function LineChart({
  data,
  label,
  formatX,
  formatY,
  formatTooltipX = formatX,
}: {
  data: LinePoint[];
  /** Nom accessible du graphique. */
  label: string;
  formatX: (x: string) => string;
  formatY: (y: number) => string;
  formatTooltipX?: (x: string) => string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const gradientId = useId();

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const ticks = niceTicks(Math.max(...data.map((point) => point.y), 0));
  const maxY = ticks.at(-1)!;
  const plotWidth = Math.max(width - PAD.left - PAD.right, 1);
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const x = (index: number) =>
    PAD.left + (data.length <= 1 ? plotWidth / 2 : (index / (data.length - 1)) * plotWidth);
  const y = (value: number) => PAD.top + plotHeight - (value / maxY) * plotHeight;

  const line = data.map((point, index) => `${index ? "L" : "M"}${x(index)},${y(point.y)}`).join("");
  const area = data.length ? `${line}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z` : "";
  // Au plus ~6 étiquettes sur l'axe X.
  const labelEvery = Math.max(1, Math.ceil(data.length / 6));

  function onPointerMove(event: PointerEvent<SVGRectElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / rect.width;
    setHover(Math.round(Math.min(Math.max(ratio, 0), 1) * (data.length - 1)));
  }

  const hovered = hover !== null ? data[hover] : undefined;

  return (
    <div ref={containerRef} className="relative w-full" dir="ltr">
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={label} className="block">
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.14} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.06} />
            </linearGradient>
          </defs>

          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="var(--border)"
                strokeWidth={1}
              />
              <text
                x={PAD.left - 8}
                y={y(tick)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-muted-foreground text-[11px] tabular-nums"
              >
                {formatY(tick)}
              </text>
            </g>
          ))}

          {data.map((point, index) =>
            index % labelEvery === 0 || index === data.length - 1 ? (
              <text
                key={point.x}
                x={x(index)}
                y={HEIGHT - 8}
                textAnchor={index === 0 ? "start" : index === data.length - 1 ? "end" : "middle"}
                className="fill-muted-foreground text-[11px]"
              >
                {formatX(point.x)}
              </text>
            ) : null,
          )}

          <path d={area} fill={`url(#${gradientId})`} />
          <path
            d={line}
            fill="none"
            stroke="var(--chart-1)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {hovered && hover !== null && (
            <g pointerEvents="none">
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={PAD.top}
                y2={PAD.top + plotHeight}
                stroke="var(--muted-foreground)"
                strokeOpacity={0.4}
                strokeWidth={1}
              />
              <circle
                cx={x(hover)}
                cy={y(hovered.y)}
                r={5}
                fill="var(--chart-1)"
                stroke="var(--card)"
                strokeWidth={2}
              />
            </g>
          )}

          {/* Zone de survol plus grande que le tracé. */}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={plotWidth}
            height={plotHeight}
            fill="transparent"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      )}

      {hovered && hover !== null && (
        <div
          role="status"
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border bg-popover px-2.5 py-1.5 text-xs shadow-md"
          style={{ left: Math.min(Math.max(x(hover), 60), width - 60) }}
        >
          <p className="text-muted-foreground">{formatTooltipX(hovered.x)}</p>
          <p className="font-semibold tabular-nums">{formatY(hovered.y)}</p>
        </div>
      )}
    </div>
  );
}
