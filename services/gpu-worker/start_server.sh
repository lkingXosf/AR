#!/usr/bin/env bash
# Démarre le serveur du modèle ; son journal est lu par le PyWorker (MODEL_LOG_FILE).
# Mode direct : HOST=0.0.0.0 et GPU_API_KEY obligatoire (Bearer). Mode Vast.ai : HOST=127.0.0.1
# (seul le PyWorker, sur la même instance, appelle le serveur).
set -euo pipefail
HOST="${HOST:-127.0.0.1}"
PORT="${MODEL_SERVER_PORT:-18000}"
LOG="${MODEL_LOG_FILE:-/var/log/gpu-worker/server.log}"

if [ "$HOST" != "127.0.0.1" ] && [ -z "${GPU_API_KEY:-}" ]; then
  echo "GPU_API_KEY est obligatoire quand le serveur écoute sur $HOST" >&2
  exit 1
fi

mkdir -p "$(dirname "$LOG")"
exec uvicorn app.server:app --host "$HOST" --port "$PORT" --workers 1 --timeout-keep-alive 30 \
  2>&1 | tee -a "$LOG"
