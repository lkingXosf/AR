/**
 * CONTRAT DE L'IMPORT IA — PROPOSITION du binôme, à aligner sur le schéma ExtractedMenu
 * de src/lib/ai/ et sur la table menu_imports (plateforme, phase 3).
 */
import type { Locale } from "@/i18n/config";

export const IMPORT_SOURCES = ["image", "pdf", "spreadsheet", "url"] as const;
export type ImportSource = (typeof IMPORT_SOURCES)[number];

/** Statuts d'un import (table menu_imports). Le suivi se fait par polling. */
export type ImportStatus =
  "pending" | "reading" | "extracting" | "translating" | "needs_review" | "completed" | "failed";

export const TERMINAL_STATUSES: readonly ImportStatus[] = ["needs_review", "completed", "failed"];

/** Confiance de l'IA par champ, de 0 à 1. En dessous du seuil, le champ est signalé. */
export type FieldConfidence = { name: number; description: number; price: number };

export type ExtractedDish = {
  name: string;
  description: string;
  /** Centimes ; null si aucun prix n'a été trouvé. */
  price: number | null;
  /** Page du document d'origine (1-based) où le plat a été lu. */
  page: number;
  confidence: FieldConfidence;
  /** Traductions automatiques (option « traduire »), par langue. */
  translations?: Partial<Record<Locale, { name: string; description: string }>>;
};

export type ExtractedCategory = {
  name: string;
  dishes: ExtractedDish[];
  translations?: Partial<Record<Locale, string>>;
};

export type ExtractedMenu = {
  /** Langue détectée du document. */
  language: Locale;
  currency: string | null;
  categories: ExtractedCategory[];
};

export type ImportPage = { name: string; url: string; kind: "image" | "pdf" | "other" };

export type MenuImportJob = {
  id: string;
  source: ImportSource;
  status: ImportStatus;
  /** 0 à 100. */
  progress: number;
  pages: ImportPage[];
  sourceUrl: string | null;
  result: ExtractedMenu | null;
  error: string | null;
};

export type ImportApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

export type MenuImportApi = {
  start(input: {
    source: ImportSource;
    files: File[];
    url: string | null;
    translate: boolean;
  }): Promise<ImportApiResult<MenuImportJob>>;
  getStatus(jobId: string): Promise<ImportApiResult<MenuImportJob>>;
  /** Import en transaction des plats retenus (après vérification). */
  confirm(
    jobId: string,
    menu: ExtractedMenu,
    /** Menu existant où importer ; null ou absent : nouveau menu. */
    menuId?: string | null,
  ): Promise<ImportApiResult<{ dishCount: number; menuId: string }>>;
};
