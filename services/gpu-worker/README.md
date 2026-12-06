# gpu-worker

Worker de génération 3D des plats : **photo(s) → modèle `.glb`** avec [TRELLIS.2](https://github.com/microsoft/TRELLIS.2) sur GPU loué (**Vast.ai Serverless**). Hors du workspace pnpm (Python, Docker).

## Fonctionnement

```
App web (Hostinger)                         Worker GPU (Vast.ai)
startModelGeneration ── photos WebP ──▶ after() ── POST /generate ──▶ PyWorker ──▶ app/server.py (TRELLIS.2)
                                                   (requête ouverte                    │
                                                    pendant le calcul)                 │
/api/webhooks/gpu ◀── progression / échec (JSON signé) ────────────────────────────────┤
/api/webhooks/gpu ◀── .glb (binaire signé, lié au job et à la tentative) ──────────────┘
```

1. Le manager envoie 1 à 4 photos ; l'app les contrôle, les ré-encode en WebP sans métadonnées et les range en **privé**.
2. Après la réponse (`after()`), l'app appelle le worker. La requête reste ouverte pendant la génération : Vast.ai voit l'instance occupée et ne l'éteint pas en plein calcul.
3. Le worker envoie progression, échec ou `.glb` au webhook **signé** de l'app. L'URL du webhook est fixée dans la configuration du worker, jamais reçue dans une requête.
4. Le manager voit l'aperçu 3D, puis valide (le modèle devient public et associé au plat) ou relance (nouvelle graine).

## Contrat

`POST /generate` (corps JSON, ou `payload` derrière le PyWorker) :

```json
{
  "jobId": "uuid",
  "attempt": 1,
  "seed": 123,
  "realWidthCm": 24,
  "photos": [{ "mediaType": "image/webp", "data": "<base64>" }]
}
```

Webhooks vers `WEBHOOK_URL` (`/api/webhooks/gpu`), en-tête `x-ar-signature: t=<s>,v1=<hex>` (HMAC-SHA256 avec `WEBHOOK_SECRET`, tolérance 5 min) :

| Événement   | Content-Type        | Corps                                                                | Signé sur                       |
| ----------- | ------------------- | -------------------------------------------------------------------- | ------------------------------- |
| progression | `application/json`  | `{ jobId, attempt, status: "processing", progress, etaSeconds }`     | `t.` + corps                    |
| échec       | `application/json`  | `{ jobId, attempt, status: "failed", error: "NO_OBJECT" }`           | `t.` + corps                    |
| résultat    | `model/gltf-binary` | octets du `.glb` (15 Mo max), en-têtes `x-ar-job-id`, `x-ar-attempt` | `t.<jobId>.<attempt>.` + octets |

Réponse `409` : tentative relancée ou génération terminée côté app, le worker abandonne. Codes d'erreur : `INVALID_IMAGE`, `NO_OBJECT`, `OUT_OF_MEMORY`, `GENERATION_FAILED`, `MODEL_TOO_LARGE`.

## Fichiers

| Fichier                              | Rôle                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------ |
| `app/server.py`                      | Serveur du modèle (FastAPI) : `/generate`, `/health`, une génération à la fois |
| `app/pipeline.py`                    | Appel TRELLIS.2 et export `.glb` (seul fichier dépendant du modèle)            |
| `app/webhook.py`, `app/signature.py` | Webhooks signés vers l'app web                                                 |
| `worker.py`                          | PyWorker Vast.ai (file d'attente, benchmark, détection du chargement)          |
| `start_server.sh`                    | Démarrage du serveur (journal lu par le PyWorker)                              |
| `Dockerfile`                         | Image CUDA 12.4 + PyTorch 2.6 + TRELLIS.2                                      |
| `tests/test_signature.py`            | Compatibilité de la signature avec l'app (`python -m pytest tests/`)           |

## Configuration

Worker :

| Variable                            | Rôle                                                                                         |
| ----------------------------------- | -------------------------------------------------------------------------------------------- |
| `WEBHOOK_URL`                       | `https://<domaine>/api/webhooks/gpu`                                                         |
| `WEBHOOK_SECRET`                    | = `GPU_WEBHOOK_SECRET` de l'app                                                              |
| `GPU_API_KEY`                       | Mode direct uniquement : jeton Bearer attendu (= `GPU_API_KEY` de l'app)                     |
| `HOST`                              | `127.0.0.1` (Vast.ai, derrière le PyWorker) ou `0.0.0.0` (direct, `GPU_API_KEY` obligatoire) |
| `TRELLIS_MODEL`                     | `microsoft/TRELLIS.2-4B`                                                                     |
| `TEXTURE_SIZE`, `DECIMATION_TARGET` | Qualité du `.glb` (défaut 1024 px, 200 000 faces : adapté au mobile)                         |

App web : `GPU_PROVIDER` (`direct` ou `vast`), `GPU_ENDPOINT_URL`, `GPU_API_KEY`, `GPU_VAST_ENDPOINT`, `GPU_WEBHOOK_SECRET` (voir `.env.example`).

## Déploiement

**Vast.ai Serverless** (production) :

1. Construire et publier l'image : `docker build -t <registre>/ar-menu-gpu-worker services/gpu-worker`, avec `--build-arg PRELOAD_WEIGHTS=1` pour un démarrage à froid plus court.
2. Créer un template Serverless avec cette image et les variables ci-dessus, `PYWORKER_REPO` pointant vers un dépôt contenant `worker.py` et `requirements-pyworker.txt`, et `start_server.sh` en script de démarrage du serveur.
3. Créer l'endpoint (GPU ≥ 24 Go : RTX 4090/5090, L40S, A100, H100), puis renseigner dans l'app `GPU_PROVIDER=vast`, `GPU_ENDPOINT_URL=https://run.vast.ai/route/`, `GPU_API_KEY=<clé API Vast>` et `GPU_VAST_ENDPOINT=<nom de l'endpoint>`.

**Direct** (essai sur une instance GPU) : `docker run --gpus all -p 18000:18000 -e HOST=0.0.0.0 -e GPU_API_KEY=… -e WEBHOOK_URL=… -e WEBHOOK_SECRET=… <image>`, puis dans l'app `GPU_PROVIDER=direct` et `GPU_ENDPOINT_URL=http://<ip>:18000`.

## À faire sur un vrai GPU (non testable sans GPU)

- [ ] Construire l'image et fixer `TRELLIS_REF` sur un commit testé.
- [ ] Vérifier l'API de `pipeline.run` (graine, plusieurs images) sur la révision choisie.
- [ ] **Benchmark** : durée, VRAM, taille du `.glb` et qualité sur 10 plats réels, sur 2 ou 3 types de GPU ; choisir le GPU et ajuster `TEXTURE_SIZE` / `DECIMATION_TARGET`.
- [ ] Valider le format exact de la réponse `/route/` de Vast.ai avec l'endpoint réel (voir `apps/web/src/features/model-generation/gpu-client.ts`).
- [ ] Tester les modèles générés en AR sur iPhone (Quick Look) et Android (Scene Viewer).
