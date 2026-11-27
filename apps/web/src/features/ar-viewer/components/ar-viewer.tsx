"use client";

import type { ModelViewerElement } from "@google/model-viewer";
import { AlertTriangleIcon, BoxIcon, Loader2Icon, MoveIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

import { realScaleFactor } from "../scale";

type Status = "loading" | "ready" | "error";

export type ArViewerProps = {
  /** URL du .glb. */
  src: string;
  /** URL du .usdz pour Quick Look (iPhone) ; sinon model-viewer le génère à la volée. */
  iosSrc?: string | null;
  poster?: string | null;
  /** Nom du plat (texte alternatif). */
  name: string;
  /** Largeur réelle du plat en cm : affichage AR à l'échelle 1:1. */
  realWidthCm?: number | null;
  className?: string;
  /** Appelé quand le client lance l'AR (événement ar_open des statistiques). */
  onArOpen?: () => void;
  /** false : 3D seulement, sans bouton AR (aperçu dans le dashboard). */
  ar?: boolean;
};

/**
 * Viewer 3D / AR d'un plat avec <model-viewer> :
 *  - Android : Scene Viewer ou WebXR ; iPhone : Quick Look ; ordinateur : 3D seulement ;
 *  - bouton « Voir sur ma table » si l'AR est possible, sinon repli 3D avec explication ;
 *  - échelle réelle à partir de realWidthCm.
 * Le web component est chargé uniquement dans le navigateur (import dynamique).
 */
export function ArViewer({
  src,
  iosSrc,
  poster,
  name,
  realWidthCm,
  className,
  onArOpen,
  ar = true,
}: ArViewerProps) {
  const t = useTranslations("arViewer");
  const ref = useRef<ModelViewerElement>(null);
  const [defined, setDefined] = useState(false);
  const [status, setStatus] = useState<Status>("loading");
  const [canAr, setCanAr] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import("@google/model-viewer")
      .then(() => !cancelled && setDefined(true))
      .catch(() => !cancelled && setStatus("error"));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const viewer = ref.current;
    if (!defined || !viewer) return;
    setStatus("loading");

    function handleLoad() {
      if (!viewer) return;
      const factor = realScaleFactor(viewer.getDimensions(), realWidthCm);
      if (factor) viewer.scale = `${factor} ${factor} ${factor}`;
      setCanAr(viewer.canActivateAR);
      setStatus("ready");
    }
    const handleError = () => setStatus("error");

    viewer.addEventListener("load", handleLoad);
    viewer.addEventListener("error", handleError);
    return () => {
      viewer.removeEventListener("load", handleLoad);
      viewer.removeEventListener("error", handleError);
    };
  }, [defined, src, realWidthCm]);

  function openAr() {
    onArOpen?.();
    void ref.current?.activateAR();
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-gradient-to-b from-secondary to-accent">
        {defined && (
          <model-viewer
            ref={ref}
            src={src}
            ios-src={iosSrc ?? undefined}
            poster={poster ?? undefined}
            alt={t("alt", { name })}
            ar
            ar-modes="webxr scene-viewer quick-look"
            ar-scale={realWidthCm ? "fixed" : "auto"}
            ar-placement="floor"
            camera-controls
            auto-rotate
            touch-action="pan-y"
            shadow-intensity="1"
            shadow-softness="0.8"
            interaction-prompt="none"
            style={{ width: "100%", height: "100%", backgroundColor: "transparent" }}
          />
        )}
        {status === "loading" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2Icon className="size-6 animate-spin text-primary" />
            {t("loading")}
          </div>
        )}
        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
            <AlertTriangleIcon className="size-6 text-destructive" />
            {t("error")}
          </div>
        )}
        {status === "ready" && (
          <p className="pointer-events-none absolute inset-x-0 bottom-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <MoveIcon className="size-3.5" />
            {t("hint")}
          </p>
        )}
      </div>

      {ar &&
        status === "ready" &&
        (canAr ? (
          <Button size="lg" className="w-full" onClick={openAr}>
            <BoxIcon />
            {t("viewOnTable")}
          </Button>
        ) : (
          <p className="rounded-lg bg-secondary/60 px-3 py-2 text-center text-xs text-muted-foreground">
            {t("unsupported")}
          </p>
        ))}
      {realWidthCm ? (
        <p className="text-center text-xs text-muted-foreground">
          {t("realSize", { width: realWidthCm })}
        </p>
      ) : null}
    </div>
  );
}
