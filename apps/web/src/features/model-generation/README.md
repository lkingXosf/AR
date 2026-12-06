# model-generation

Génération des modèles 3D des plats depuis des photos, par le worker GPU TRELLIS.2 (phase 5). Architecture et contrat du worker : [services/gpu-worker/README.md](../../../../../services/gpu-worker/README.md).

## Actions (rôle manager)

| Action                                     | Entrée                                                       | Erreurs spécifiques                                                                                                              |
| ------------------------------------------ | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `startModelGeneration(orgSlug, formData)`  | `restaurantId`, `dishId`, `realWidthCm?`, `photos[]` (1 à 4) | `GPU_UNAVAILABLE`, `TOO_MANY_PHOTOS`, `TOO_MANY_JOBS` (2 en cours max), `RATE_LIMITED` (10/h), codes photo de `processDishImage` |
| `getModelGeneration(orgSlug, { jobId })`   | polling                                                      | — (déclare `TIMEOUT` après 25 min sans nouvelles)                                                                                |
| `retryModelGeneration(orgSlug, { jobId })` | nouvelle graine                                              | `NOT_READY` (en cours ou déjà validée)                                                                                           |
| `acceptGeneratedModel(orgSlug, { jobId })` | crée le `dish_models` public associé au plat                 | `NOT_READY`, `QUOTA_EXCEEDED` (`arModels`)                                                                                       |

## Statuts

`queued` → `processing` → `ready` | `failed` (code dans `error`). Chaque relance incrémente `attempt` : les événements d'une ancienne tentative sont refusés (409).

## Sécurité

- Photos contrôlées par leurs octets et ré-encodées sans métadonnées (`processDishImage`, module menu), rangées en **privé** : `{org}/{restaurant}/generation/{jobId}/`.
- Le `.glb` reste privé (lisible par les membres) jusqu'à la validation, puis il est copié sous `public/models/` et les fichiers de travail sont supprimés.
- Webhook `/api/webhooks/gpu` : signature HMAC obligatoire (`GPU_WEBHOOK_SECRET`) ; le résultat binaire est signé avec son job et sa tentative. L'organisation vient de la génération enregistrée, jamais de la requête.
- Tests : `tests/model-generation.test.ts`, `tests/webhook-signature.test.ts`.
