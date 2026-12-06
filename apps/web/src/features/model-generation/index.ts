// API publique du module model-generation : seul point d'entrée autorisé depuis l'extérieur (@/features/model-generation).
// Le repository n'est PAS exporté : on passe par les actions (requireTenant) ou par le webhook
// signé (handleGpuWebhook).
export {
  acceptGeneratedModel,
  getModelGeneration,
  retryModelGeneration,
  startModelGeneration,
} from "./actions";
export { ModelGenerator, type GenerationSource } from "./components/model-generator";
export { isGpuConfigured } from "./gpu-client";
export { GENERATION_MAX_PHOTOS } from "./schemas";
export { GPU_SIGNATURE_HEADER, handleGpuWebhook } from "./webhooks";
export type * from "./types";
