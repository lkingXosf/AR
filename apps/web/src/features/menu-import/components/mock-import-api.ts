import type { ExtractedMenu, ImportPage, MenuImportApi, MenuImportJob } from "../types";

/**
 * Implémentation FICTIVE de l'import IA : simule les étapes (lecture, extraction, traduction)
 * dans le temps pour tester le suivi par polling, puis renvoie un menu extrait d'exemple
 * avec des champs incertains.
 * TODO(menu-import) : brancher sur les actions de la plateforme (création de menu_imports,
 * route de statut, import en transaction).
 */
type MockJob = MenuImportJob & { startedAt: number; translate: boolean };

const jobs = new Map<string, MockJob>();
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

const SAMPLE: ExtractedMenu = {
  language: "fr",
  currency: "MAD",
  categories: [
    {
      name: "Entrées",
      dishes: [
        {
          name: "Salade marocaine",
          description: "Tomates, concombres, oignons, coriandre",
          price: 3500,
          page: 1,
          confidence: { name: 0.98, description: 0.92, price: 0.97 },
        },
        {
          name: "Soupe harira",
          description: "",
          price: 3000,
          page: 1,
          confidence: { name: 0.95, description: 0.9, price: 0.55 },
        },
        {
          name: "Briouat kefta",
          description: "Feuilleté à la viande hachée épicée",
          price: 4500,
          page: 1,
          confidence: { name: 0.62, description: 0.8, price: 0.93 },
        },
      ],
    },
    {
      name: "Tajines",
      dishes: [
        {
          name: "Tajine poulet citron confit",
          description: "Olives violettes, citron confit, gingembre",
          price: 11000,
          page: 1,
          confidence: { name: 0.97, description: 0.88, price: 0.96 },
        },
        {
          name: "Tajine kefta aux œufs",
          description: "Boulettes, sauce tomate, œufs",
          price: null,
          page: 2,
          confidence: { name: 0.94, description: 0.86, price: 0.2 },
        },
        {
          name: "Tajine de légumes",
          description: "Légumes de saison",
          price: 9000,
          page: 2,
          confidence: { name: 0.96, description: 0.64, price: 0.91 },
        },
      ],
    },
    {
      name: "Desserts",
      dishes: [
        {
          name: "Chebakia et thé",
          description: "",
          price: 3500,
          page: 2,
          confidence: { name: 0.9, description: 0.95, price: 0.92 },
        },
      ],
    },
  ],
};

function snapshot(job: MockJob): MenuImportJob {
  const elapsed = Date.now() - job.startedAt;
  const steps: [number, MenuImportJob["status"]][] = [
    [1000, "pending"],
    [3000, "reading"],
    [5500, "extracting"],
    ...(job.translate ? ([[7500, "translating"]] as [number, MenuImportJob["status"]][]) : []),
  ];
  const total = steps.at(-1)![0];
  const step = steps.find(([until]) => elapsed < until);
  const publicJob: MenuImportJob = {
    id: job.id,
    source: job.source,
    status: job.status,
    progress: job.progress,
    pages: job.pages,
    sourceUrl: job.sourceUrl,
    result: job.result,
    error: job.error,
  };
  if (step) {
    return { ...publicJob, status: step[1], progress: Math.round((elapsed / total) * 95) };
  }
  return {
    ...publicJob,
    status: job.status === "completed" ? "completed" : "needs_review",
    progress: 100,
    result: SAMPLE,
  };
}

function pageKind(file: File): ImportPage["kind"] {
  if (file.type.startsWith("image/")) return "image";
  if (file.type === "application/pdf") return "pdf";
  return "other";
}

export function createMockImportApi(): MenuImportApi {
  return {
    async start({ source, files, url, translate }) {
      await delay(500);
      const job: MockJob = {
        id: crypto.randomUUID(),
        source,
        status: "pending",
        progress: 0,
        pages: files.map((file) => ({
          name: file.name,
          url: URL.createObjectURL(file),
          kind: pageKind(file),
        })),
        sourceUrl: url,
        result: null,
        error: null,
        startedAt: Date.now(),
        translate,
      };
      jobs.set(job.id, job);
      return { ok: true, data: snapshot(job) };
    },
    async getStatus(jobId) {
      await delay(150);
      const job = jobs.get(jobId);
      return job ? { ok: true, data: snapshot(job) } : { ok: false, error: "NOT_FOUND" };
    },
    async confirm(jobId, menu) {
      await delay(700);
      const job = jobs.get(jobId);
      if (!job) return { ok: false, error: "NOT_FOUND" };
      job.status = "completed";
      const dishCount = menu.categories.reduce((sum, category) => sum + category.dishes.length, 0);
      return { ok: true, data: { dishCount, menuId: "demo-menu" } };
    },
  };
}
