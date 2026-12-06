"use client";

import { BoxIcon, Loader2Icon, Trash2Icon, UploadCloudIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/layout/empty-state";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { cn } from "@/lib/utils/cn";

import { ArViewer, checkGlbFile } from "@/features/ar-viewer";

import type { DishModelRecord, DishOption } from "../types";

import { createMockModelsApi } from "./mock-models-api";
import { createServerModelsApi } from "./server-models-api";

export type ModelsSource =
  { kind: "demo" } | { kind: "live"; orgSlug: string; restaurantId: string };

const NO_DISH = "__none__";

/** Page « Modèles 3D » : upload .glb, aperçu 3D, largeur réelle, association à un plat. */
export function ModelsManager({
  source,
  dishes,
  initialModels = [],
}: {
  source: ModelsSource;
  dishes: DishOption[];
  initialModels?: DishModelRecord[];
}) {
  const t = useTranslations("models");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("errors");
  const format = useFormatter();
  const orgSlug = source.kind === "live" ? source.orgSlug : null;
  const restaurantId = source.kind === "live" ? source.restaurantId : null;
  const api = useMemo(
    () =>
      orgSlug && restaurantId
        ? createServerModelsApi(orgSlug, restaurantId)
        : createMockModelsApi(),
    [orgSlug, restaurantId],
  );
  const errorMessage = (code: string) =>
    tErrors.has(code as "UNKNOWN") ? tErrors(code as "UNKNOWN") : tErrors("UNKNOWN");
  const inputRef = useRef<HTMLInputElement>(null);

  const [models, setModels] = useState<DishModelRecord[]>(initialModels);
  const [selectedId, setSelectedId] = useState<string | null>(initialModels[0]?.id ?? null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<DishModelRecord | null>(null);

  const selected = models.find((model) => model.id === selectedId) ?? null;
  const dishName = (id: string | null) => dishes.find((dish) => dish.id === id)?.name;

  async function upload(file: File | undefined) {
    if (!file) return;
    setUploadError(null);
    const check = await checkGlbFile(file);
    if (!check.ok) return setUploadError(t(check.reason));

    setUploading(true);
    const result = await api.upload(file);
    setUploading(false);
    if (!result.ok) return setUploadError(errorMessage(result.error));
    setModels((current) => [result.data, ...current]);
    setSelectedId(result.data.id);
  }

  async function update(model: DishModelRecord, patch: Partial<DishModelRecord>) {
    const snapshot = models;
    setModels((current) =>
      current.map((item) => {
        if (item.id === model.id) return { ...item, ...patch };
        // Un plat n'a qu'un modèle : on le détache des autres modèles.
        if (patch.dishId && item.dishId === patch.dishId) return { ...item, dishId: null };
        return item;
      }),
    );
    const result = await api.update(model.id, patch);
    if (!result.ok) {
      setModels(snapshot);
      toast.error(errorMessage(result.error));
    } else {
      toast.success(t("saved"));
    }
  }

  async function remove(model: DishModelRecord) {
    setToDelete(null);
    const snapshot = models;
    setModels((current) => current.filter((item) => item.id !== model.id));
    if (selectedId === model.id) setSelectedId(null);
    const result = await api.remove(model.id);
    if (!result.ok) {
      setModels(snapshot);
      toast.error(errorMessage(result.error));
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragOver(false);
    void upload(event.dataTransfer.files[0]);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,24rem)]">
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          disabled={uploading}
          className={cn(
            "flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors",
            dragOver ? "border-primary bg-primary/5" : "hover:border-primary/50 hover:bg-accent/40",
          )}
        >
          {uploading ? (
            <Loader2Icon className="size-8 animate-spin text-primary" />
          ) : (
            <UploadCloudIcon className="size-8 text-primary" />
          )}
          <span className="font-medium">{uploading ? t("uploading") : t("dropHere")}</span>
          <span className="max-w-md text-xs text-muted-foreground">{t("uploadHint")}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".glb,model/gltf-binary"
          className="hidden"
          onChange={(event) => {
            void upload(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {uploadError && (
          <p role="alert" className="text-sm text-destructive">
            {uploadError}
          </p>
        )}

        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">{t("list")}</h2>
          {models.length === 0 ? (
            <EmptyState icon={<BoxIcon />} title={t("empty")} className="py-10" />
          ) : (
            <ul className="space-y-3">
              {models.map((model) => (
                <ModelRow
                  key={model.id}
                  model={model}
                  selected={model.id === selectedId}
                  dishes={dishes}
                  sizeLabel={t("size", {
                    size: format.number(model.sizeBytes / 1024 / 1024, {
                      maximumFractionDigits: 1,
                    }),
                  })}
                  onSelect={() => setSelectedId(model.id)}
                  onChange={(patch) => update(model, patch)}
                  onDelete={() => setToDelete(model)}
                />
              ))}
            </ul>
          )}
        </section>
      </div>

      <Card className="h-fit rounded-2xl lg:sticky lg:top-20">
        <CardHeader>
          <CardTitle>{t("preview")}</CardTitle>
        </CardHeader>
        <CardContent>
          {selected ? (
            <div className="space-y-3">
              <ArViewer
                key={selected.id}
                src={selected.glbUrl}
                name={dishName(selected.dishId) ?? selected.fileName}
                realWidthCm={selected.realWidthCm}
                ar={false}
              />
              <p className="truncate text-center text-sm font-medium">
                {dishName(selected.dishId) ?? selected.fileName}
              </p>
            </div>
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">{t("selectModel")}</p>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCommon("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => toDelete && remove(toDelete)}
            >
              {tCommon("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ModelRow({
  model,
  selected,
  dishes,
  sizeLabel,
  onSelect,
  onChange,
  onDelete,
}: {
  model: DishModelRecord;
  selected: boolean;
  dishes: DishOption[];
  sizeLabel: string;
  onSelect: () => void;
  onChange: (patch: Partial<DishModelRecord>) => void;
  onDelete: () => void;
}) {
  const t = useTranslations("models");
  const [width, setWidth] = useState(model.realWidthCm ? String(model.realWidthCm) : "");
  const [widthError, setWidthError] = useState(false);

  function commitWidth() {
    if (width.trim() === "") {
      setWidthError(false);
      if (model.realWidthCm !== null) onChange({ realWidthCm: null });
      return;
    }
    const value = Number(width.replace(",", "."));
    const valid = Number.isFinite(value) && value >= 1 && value <= 200;
    setWidthError(!valid);
    if (valid && value !== model.realWidthCm) onChange({ realWidthCm: value });
  }

  return (
    <li
      className={cn(
        "rounded-2xl border bg-card p-4 transition-shadow",
        selected && "border-primary ring-1 ring-primary",
      )}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onSelect}
          className="flex min-w-0 flex-1 items-center gap-3 text-start"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BoxIcon className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-medium" dir="ltr">
              {model.fileName}
            </span>
            <span className="text-xs text-muted-foreground">{sizeLabel}</span>
          </span>
        </button>
        <Button variant="ghost" size="icon-sm" aria-label={t("delete")} onClick={onDelete}>
          <Trash2Icon />
        </Button>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>{t("dish")}</Label>
          <Select
            value={model.dishId ?? NO_DISH}
            onValueChange={(value) => onChange({ dishId: value === NO_DISH ? null : value })}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_DISH}>{t("noDish")}</SelectItem>
              {dishes.map((dish) => (
                <SelectItem key={dish.id} value={dish.id}>
                  {dish.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`width-${model.id}`}>{t("realWidth")}</Label>
          <Input
            id={`width-${model.id}`}
            inputMode="decimal"
            dir="ltr"
            value={width}
            onChange={(event) => setWidth(event.target.value)}
            onBlur={commitWidth}
            aria-invalid={widthError}
          />
          <p className={cn("text-xs", widthError ? "text-destructive" : "text-muted-foreground")}>
            {widthError ? t("realWidthInvalid") : t("realWidthHint")}
          </p>
        </div>
      </div>
    </li>
  );
}
