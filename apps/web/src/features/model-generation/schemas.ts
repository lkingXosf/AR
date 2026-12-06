import { z } from "zod";

import { menuEntityIdSchema } from "@/features/menu";

/** Photos par génération (TRELLIS.2 n'en exploite qu'une ; les suivantes servent aux relances). */
export const GENERATION_MAX_PHOTOS = 4;

export const jobIdSchema = z.object({ jobId: z.uuid() });

/** Champs texte du FormData de startModelGeneration (les photos sont lues à part). */
export const startGenerationSchema = z.object({
  restaurantId: z.uuid(),
  dishId: menuEntityIdSchema,
  realWidthCm: z.preprocess(
    (value) => (value === null || value === "" ? null : value),
    z.coerce.number().int().min(1).max(200).nullable(),
  ),
});

/** Code d'erreur renvoyé par le worker : majuscules, chiffres et « _ » uniquement. */
const workerErrorSchema = z.string().regex(/^[A-Z0-9_]{1,48}$/);

/** Événement JSON envoyé par le worker (progression ou échec). Le résultat arrive en binaire. */
export const workerEventSchema = z.object({
  jobId: z.uuid(),
  attempt: z.number().int().min(1).max(1000),
  status: z.enum(["processing", "failed"]),
  progress: z.number().int().min(0).max(100).optional(),
  etaSeconds: z.number().int().min(0).max(86_400).nullable().optional(),
  error: workerErrorSchema.optional(),
});
export type WorkerEvent = z.infer<typeof workerEventSchema>;
