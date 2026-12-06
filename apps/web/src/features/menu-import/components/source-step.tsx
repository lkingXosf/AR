"use client";

import {
  FileSpreadsheetIcon,
  FileTextIcon,
  ImagesIcon,
  LinkIcon,
  Loader2Icon,
  SparklesIcon,
  UploadCloudIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, type DragEvent, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils/cn";

import { isWebUrl, SOURCE_RULES, validateImportFiles, type FileProblem } from "../rules";
import { IMPORT_SOURCES, type ImportSource } from "../types";

const SOURCE_ICONS: Record<ImportSource, LucideIcon> = {
  image: ImagesIcon,
  pdf: FileTextIcon,
  spreadsheet: FileSpreadsheetIcon,
  url: LinkIcon,
};

export type SourceSubmission = {
  source: ImportSource;
  files: File[];
  url: string | null;
  translate: boolean;
};

/** Étape 1 : choix de la source et envoi (photos multi-pages, PDF, tableur ou lien). */
export function SourceStep({
  onSubmit,
  aiUnavailable = false,
}: {
  onSubmit: (submission: SourceSubmission) => Promise<void>;
  /** Clé de l'API Claude absente côté serveur : l'import est désactivé. */
  aiUnavailable?: boolean;
}) {
  const t = useTranslations("menuImport");
  const inputRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<ImportSource>("image");
  const [files, setFiles] = useState<File[]>([]);
  const [url, setUrl] = useState("");
  const [translate, setTranslate] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [pending, setPending] = useState(false);

  const rules = SOURCE_RULES[source];

  const describe = (issue: FileProblem) =>
    issue.key === "tooManyFiles" ? t("tooManyFiles") : t(issue.key, { name: issue.name });

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files, ...Array.from(list)].slice(0, rules.maxFiles + 1);
    const issue = validateImportFiles(source, next);
    setProblem(issue ? describe(issue) : null);
    if (!issue) setFiles(next);
  }

  function chooseSource(next: ImportSource) {
    setSource(next);
    setFiles([]);
    setProblem(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (source === "url") {
      if (!isWebUrl(url)) return setProblem(t("urlInvalid"));
    } else {
      const issue = validateImportFiles(source, files);
      if (issue) return setProblem(describe(issue));
    }
    setPending(true);
    await onSubmit({ source, files, url: source === "url" ? url.trim() : null, translate });
    setPending(false);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragOver(false);
    addFiles(event.dataTransfer.files);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div role="radiogroup" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {IMPORT_SOURCES.map((item) => {
          const Icon = SOURCE_ICONS[item];
          const active = item === source;
          return (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => chooseSource(item)}
              className={cn(
                "flex flex-col items-start gap-2 rounded-2xl border bg-card p-4 text-start transition-colors",
                active ? "border-primary ring-1 ring-primary" : "hover:border-primary/40",
              )}
            >
              <Icon className={cn("size-5", active ? "text-primary" : "text-muted-foreground")} />
              <span className="font-medium">{t(`sources.${item}.title`)}</span>
              <span className="text-xs text-muted-foreground">{t(`sources.${item}.body`)}</span>
            </button>
          );
        })}
      </div>

      {source === "url" ? (
        <div className="max-w-xl space-y-2">
          <Label htmlFor="import-url">{t("urlLabel")}</Label>
          <Input
            id="import-url"
            type="url"
            dir="ltr"
            placeholder="https://"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
          />
        </div>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={cn(
              "flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors",
              dragOver
                ? "border-primary bg-primary/5"
                : "hover:border-primary/50 hover:bg-accent/40",
            )}
          >
            <UploadCloudIcon className="size-8 text-primary" />
            <span className="font-medium">{t("dropFiles")}</span>
            <span className="text-xs text-muted-foreground">
              {t("filesHint", { count: rules.maxFiles })}
            </span>
          </button>
          <input
            ref={inputRef}
            type="file"
            multiple={rules.maxFiles > 1}
            accept={[...rules.mimeTypes, ...rules.extensions].join(",")}
            className="hidden"
            onChange={(event) => {
              addFiles(event.target.files);
              event.target.value = "";
            }}
          />
          {files.length > 0 && (
            <ol className="flex flex-wrap gap-2">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className="flex items-center gap-2 rounded-full border bg-card py-1 ps-3 pe-1 text-sm"
                >
                  <span className="text-muted-foreground">{index + 1}.</span>
                  <span className="max-w-48 truncate" dir="ltr">
                    {file.name}
                  </span>
                  <button
                    type="button"
                    aria-label={t("removeFile", { name: file.name })}
                    onClick={() => setFiles(files.filter((_, item) => item !== index))}
                    className="rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <XIcon className="size-3.5" />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}

      <div className="flex items-center gap-3">
        <Checkbox
          id="translate"
          checked={translate}
          onCheckedChange={(value) => setTranslate(value === true)}
        />
        <Label htmlFor="translate" className="font-normal">
          {t("translate")}
        </Label>
      </div>

      {aiUnavailable && (
        <p
          role="alert"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm"
        >
          {t("errors.AI_UNAVAILABLE")}
        </p>
      )}

      <Button type="submit" size="lg" disabled={pending || aiUnavailable}>
        {pending ? <Loader2Icon className="animate-spin" /> : <SparklesIcon />}
        {t("start")}
      </Button>
    </form>
  );
}
