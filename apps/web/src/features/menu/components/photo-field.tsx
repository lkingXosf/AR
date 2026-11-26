"use client";

import { ImagePlusIcon, Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Choix de la photo d'un plat avec aperçu. Contrôles côté client (type, taille) pour un
 * retour immédiat ; le serveur revalide et ré-encode l'image (tâche plateforme).
 */
export function PhotoField({
  url,
  onUpload,
  onRemove,
}: {
  url: string | null;
  onUpload: (file: File) => Promise<string | null>;
  onRemove: () => void;
}) {
  const t = useTranslations("menuEditor");
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!PHOTO_TYPES.includes(file.type)) return setError(t("photoInvalidType"));
    if (file.size > PHOTO_MAX_BYTES) return setError(t("photoTooLarge"));
    setUploading(true);
    const uploadError = await onUpload(file);
    setUploading(false);
    if (uploadError) setError(uploadError);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-4">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted">
          {uploading ? (
            <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
          ) : url ? (
            // eslint-disable-next-line @next/next/no-img-element -- aperçu blob: local
            <img src={url} alt="" className="size-full object-cover" />
          ) : (
            <ImagePlusIcon className="size-6 text-muted-foreground" />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {url ? t("changePhoto") : t("uploadPhoto")}
          </Button>
          {url && (
            <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
              {t("removePhoto")}
            </Button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={PHOTO_TYPES.join(",")}
          className="hidden"
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
      <p className={error ? "text-sm text-destructive" : "text-xs text-muted-foreground"}>
        {error ?? t("photoHint")}
      </p>
    </div>
  );
}
