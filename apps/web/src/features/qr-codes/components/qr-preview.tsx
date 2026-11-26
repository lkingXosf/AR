"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils/cn";

/** Aperçu SVG d'un QR code (net à toutes les tailles). */
export function QrPreview({ url, className }: { url: string; className?: string }) {
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(url, { type: "svg", errorCorrectionLevel: "H", margin: 1 }).then(
      (value) => !cancelled && setSvg(value),
    );
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!svg) return <Skeleton className={cn("aspect-square", className)} />;
  return (
    <div
      className={cn("aspect-square rounded-lg bg-white p-1 [&>svg]:size-full", className)}
      // SVG généré localement par la bibliothèque qrcode à partir de notre propre URL.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
