"use client";

import {
  AlertTriangleIcon,
  CameraIcon,
  CheckIcon,
  ImagePlusIcon,
  Loader2Icon,
  RotateCcwIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArViewer } from "@/features/ar-viewer";
import type { DishOption } from "@/features/dish-models";
import { cn } from "@/lib/utils/cn";

import type { GenerationJob } from "../types";

import { createMockGenerationApi } from "./mock-generation-api";
import { createServerGenerationApi } from "./server-generation-api";

/** Démo (simulation locale) ou données réelles d'un restaurant (worker GPU). */
export type GenerationSource =
  { kind: "demo" } | { kind: "live"; orgSlug: string; restaurantId: string };

const MAX_PHOTOS = 4;
const POLL_INTERVAL_MS = 1500;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Génération d'un modèle 3D depuis des photos du plat : prise de vue (appareil photo du
 * téléphone), suivi du statut par polling, aperçu 3D, puis validation ou relance.
 */
export function ModelGenerator({
  dishes,
  source,
}: {
  dishes: DishOption[];
  source: GenerationSource;
}) {
  const t = useTranslations("modelGeneration");
  const tErrors = useTranslations("errors");
  const orgSlug = source.kind === "live" ? source.orgSlug : null;
  const restaurantId = source.kind === "live" ? source.restaurantId : null;
  const api = useMemo(
    () =>
      orgSlug && restaurantId
        ? createServerGenerationApi({ orgSlug, restaurantId })
        : createMockGenerationApi(),
    [orgSlug, restaurantId],
  );

  /** Code d'erreur stable → message (propre à la génération, sinon message commun). */
  function errorMessage(code: string) {
    const key = `errors.${code}` as "errors.WORKER_ERROR";
    if (t.has(key)) return t(key);
    return tErrors.has(code as "UNKNOWN") ? tErrors(code as "UNKNOWN") : tErrors("UNKNOWN");
  }
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [dishId, setDishId] = useState("");
  const [width, setWidth] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [job, setJob] = useState<GenerationJob | null>(null);

  const dishName = (id: string) => dishes.find((dish) => dish.id === id)?.name ?? "";

  // Polling tant que la génération n'est pas terminée.
  useEffect(() => {
    if (!job || job.status === "ready" || job.status === "failed") return;
    const timer = setTimeout(async () => {
      const result = await api.getStatus(job.id);
      if (result.ok) setJob(result.data);
    }, POLL_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [api, job]);

  function addPhotos(list: FileList | null) {
    if (!list) return;
    const added = Array.from(list)
      .filter((file) => PHOTO_TYPES.includes(file.type) || file.type.startsWith("image/"))
      .map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPhotos((current) => [...current, ...added].slice(0, MAX_PHOTOS));
    setError(null);
  }

  async function start(event: FormEvent) {
    event.preventDefault();
    if (photos.length === 0 || !dishId) return setError(t("needPhotoAndDish"));
    const realWidthCm = width ? Number(width.replace(",", ".")) : null;
    setPending(true);
    const result = await api.start({
      dishId,
      photos: photos.map((photo) => photo.file),
      realWidthCm: realWidthCm && realWidthCm > 0 && realWidthCm <= 200 ? realWidthCm : null,
    });
    setPending(false);
    if (!result.ok) return void toast.error(errorMessage(result.error));
    setJob(result.data);
  }

  async function retry() {
    if (!job) return;
    const result = await api.retry(job.id);
    if (result.ok) setJob(result.data);
    else toast.error(errorMessage(result.error));
  }

  async function accept() {
    if (!job) return;
    setPending(true);
    const result = await api.accept(job.id);
    setPending(false);
    if (!result.ok) return void toast.error(errorMessage(result.error));
    toast.success(t("accepted", { dish: dishName(job.dishId) }));
    reset();
  }

  function reset() {
    setJob(null);
    setPhotos([]);
    setWidth("");
  }

  if (job) {
    return (
      <Card className="mx-auto max-w-2xl rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {job.status === "ready" ? (
              <CheckIcon className="size-5 text-success" />
            ) : job.status === "failed" ? (
              <AlertTriangleIcon className="size-5 text-destructive" />
            ) : (
              <Loader2Icon className="size-5 animate-spin text-primary" />
            )}
            <span aria-live="polite">{t(`status.${job.status}`)}</span>
          </CardTitle>
          {job.status === "failed" && job.error && (
            <p className="text-sm text-destructive">{errorMessage(job.error)}</p>
          )}
          <p className="text-sm text-muted-foreground">{dishName(job.dishId)}</p>
        </CardHeader>
        <CardContent className="space-y-5">
          {(job.status === "queued" || job.status === "processing") && (
            <div className="space-y-2">
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={job.progress}
                className="h-2 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-700"
                  style={{ width: `${Math.max(job.progress, 3)}%` }}
                />
              </div>
              {job.etaSeconds !== null && (
                <p className="text-xs text-muted-foreground">
                  {t("eta", { minutes: Math.max(1, Math.round(job.etaSeconds / 60)) })}
                </p>
              )}
              <div className="flex gap-2 pt-2">
                {job.photoUrls.map((url, index) => (
                  // eslint-disable-next-line @next/next/no-img-element -- aperçu local
                  <img
                    key={url}
                    src={url}
                    alt={t("removePhoto", { number: index + 1 })}
                    className="size-16 rounded-lg object-cover"
                  />
                ))}
              </div>
            </div>
          )}

          {job.status === "ready" && job.glbUrl && (
            <>
              <ArViewer
                src={job.glbUrl}
                name={dishName(job.dishId)}
                realWidthCm={job.realWidthCm}
                ar={false}
              />
              <p className="text-sm text-muted-foreground">{t("previewHint")}</p>
            </>
          )}

          {(job.status === "ready" || job.status === "failed") && (
            <div className="flex flex-wrap gap-2">
              {job.status === "ready" && (
                <Button onClick={accept} disabled={pending}>
                  {pending ? <Loader2Icon className="animate-spin" /> : <CheckIcon />}
                  {t("accept")}
                </Button>
              )}
              <Button variant="outline" onClick={retry}>
                <RotateCcwIcon />
                {t("retry")}
              </Button>
              <Button variant="ghost" onClick={reset}>
                <CameraIcon />
                {t("retryNewPhotos")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,20rem)]">
      <form onSubmit={start} className="space-y-6 rounded-2xl border bg-card p-6">
        <p className="text-sm text-muted-foreground">{t("intro")}</p>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => cameraRef.current?.click()}
              disabled={photos.length >= MAX_PHOTOS}
            >
              <CameraIcon />
              {t("takePhoto")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => galleryRef.current?.click()}
              disabled={photos.length >= MAX_PHOTOS}
            >
              <ImagePlusIcon />
              {t("addPhotos")}
            </Button>
          </div>
          {/* capture="environment" : ouvre directement l'appareil photo arrière sur téléphone. */}
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(event) => {
              addPhotos(event.target.files);
              event.target.value = "";
            }}
          />
          <input
            ref={galleryRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(event) => {
              addPhotos(event.target.files);
              event.target.value = "";
            }}
          />
          <p className="text-xs text-muted-foreground">
            {t("photosHint", { count: photos.length })}
          </p>
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: MAX_PHOTOS }, (_, index) => {
              const photo = photos[index];
              return (
                <div
                  key={index}
                  className={cn(
                    "relative aspect-square overflow-hidden rounded-xl border",
                    !photo && "border-dashed bg-muted/40",
                  )}
                >
                  {photo && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local */}
                      <img src={photo.url} alt="" className="size-full object-cover" />
                      <button
                        type="button"
                        aria-label={t("removePhoto", { number: index + 1 })}
                        onClick={() => setPhotos(photos.filter((_, item) => item !== index))}
                        className="absolute end-1 top-1 rounded-full bg-background/80 p-1 hover:bg-background"
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{t("dish")}</Label>
            <Select value={dishId} onValueChange={setDishId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t("chooseDish")} />
              </SelectTrigger>
              <SelectContent>
                {dishes.map((dish) => (
                  <SelectItem key={dish.id} value={dish.id}>
                    {dish.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="generation-width">{t("realWidth")}</Label>
            <Input
              id="generation-width"
              inputMode="decimal"
              dir="ltr"
              value={width}
              onChange={(event) => setWidth(event.target.value)}
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" disabled={pending}>
          {pending ? <Loader2Icon className="animate-spin" /> : <SparklesIcon />}
          {t("start")}
        </Button>
      </form>

      <aside className="h-fit space-y-3 rounded-2xl bg-secondary/50 p-6">
        <h3 className="font-semibold">{t("tipsTitle")}</h3>
        <ul className="space-y-2 text-sm text-muted-foreground">
          {t("tips")
            .split("|")
            .map((tip) => (
              <li key={tip} className="flex gap-2">
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-olive" />
                {tip}
              </li>
            ))}
        </ul>
      </aside>
    </div>
  );
}
