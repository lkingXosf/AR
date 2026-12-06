"""PyWorker Vast.ai Serverless (https://docs.vast.ai/guides/serverless/creating-new-pyworkers).

Le PyWorker vérifie la signature du routeur Vast.ai (auth_data), met les requêtes en file
(une génération à la fois par GPU), puis transmet `payload` au serveur du modèle local
(app/server.py sur 127.0.0.1:18000). Il lit le journal du serveur pour savoir quand le
modèle est chargé et pour détecter une erreur fatale (redémarrage de l'instance).
"""

import base64
import io
import os

from PIL import Image
from vastai import BenchmarkConfig, HandlerConfig, LogActionConfig, Worker, WorkerConfig

MODEL_SERVER_URL = "http://127.0.0.1"
MODEL_SERVER_PORT = int(os.environ.get("MODEL_SERVER_PORT", "18000"))
MODEL_LOG_FILE = os.environ.get("MODEL_LOG_FILE", "/var/log/gpu-worker/server.log")


def benchmark_payload() -> dict:
    """Génération réelle sur une image synthétique, sans webhook (benchmark=True)."""
    image = Image.new("RGB", (512, 512), (235, 235, 235))
    image.paste((190, 90, 40), (128, 160, 384, 352))
    buffer = io.BytesIO()
    image.save(buffer, format="WEBP", quality=85)
    return {
        "jobId": "00000000-0000-0000-0000-000000000000",
        "attempt": 1,
        "seed": 1,
        "photos": [{"mediaType": "image/webp", "data": base64.b64encode(buffer.getvalue()).decode()}],
        "benchmark": True,
    }


worker_config = WorkerConfig(
    model_server_url=MODEL_SERVER_URL,
    model_server_port=MODEL_SERVER_PORT,
    model_log_file=MODEL_LOG_FILE,
    handlers=[
        HandlerConfig(
            route="/generate",
            # Un seul GPU : une génération à la fois, les autres attendent dans la file.
            allow_parallel_requests=False,
            # Au-delà, le PyWorker répond 429 et l'app web affiche GPU_UNAVAILABLE.
            max_queue_time=600.0,
            # Coût constant par génération (une image → un modèle).
            workload_calculator=lambda payload: 100.0,
            benchmark_config=BenchmarkConfig(generator=benchmark_payload, runs=2, concurrency=1),
        ),
    ],
    log_action_config=LogActionConfig(
        on_load=["Application startup complete."],
        on_error=["Traceback (most recent call last):", "RuntimeError: CUDA"],
        on_info=["Chargement de"],
    ),
)

if __name__ == "__main__":
    Worker(worker_config).run()
