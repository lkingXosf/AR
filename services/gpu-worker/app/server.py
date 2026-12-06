"""Serveur du modèle (FastAPI) : POST /generate, GET /health.

La requête /generate reste ouverte pendant toute la génération (une à la fois : un seul
GPU). Progression, échec et .glb sont envoyés à l'app web par webhook signé ; la réponse
HTTP n'est qu'un accusé de fin de traitement. Le modèle est chargé AVANT que le serveur
annonce « Application startup complete. » (repère du PyWorker Vast.ai).
"""

from __future__ import annotations

import base64
import binascii
import hmac
import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from .config import load_settings
from .pipeline import GenerationError, Trellis
from .webhook import Webhook

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("gpu-worker")

settings = load_settings()
state: dict[str, object] = {}
gpu_lock = threading.Lock()


class Photo(BaseModel):
    mediaType: str = Field(pattern=r"^image/(webp|jpeg|png)$")
    data: str = Field(max_length=6 * 1024 * 1024)


class GenerateRequest(BaseModel):
    jobId: str = Field(pattern=r"^[0-9a-f-]{36}$")
    attempt: int = Field(ge=1, le=1000)
    seed: int = Field(ge=0, le=2**31 - 1)
    realWidthCm: int | None = Field(default=None, ge=1, le=200)
    photos: list[Photo] = Field(min_length=1, max_length=4)
    # Benchmark du PyWorker : génération réelle, mais aucun webhook envoyé.
    benchmark: bool = False


@asynccontextmanager
async def lifespan(_: FastAPI):
    log.info("Chargement de %s…", settings.model_id)
    state["model"] = Trellis.load(
        settings.model_id, settings.texture_size, settings.decimation_target
    )
    state["webhook"] = Webhook(settings)
    log.info("Modèle chargé.")
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


def check_auth(authorization: str | None) -> None:
    if not settings.api_key:
        return
    expected = f"Bearer {settings.api_key}"
    if not authorization or not hmac.compare_digest(authorization, expected):
        raise HTTPException(status_code=401)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok" if "model" in state else "loading"}


def decode_photos(request: GenerateRequest) -> list[bytes]:
    photos = []
    for photo in request.photos:
        try:
            data = base64.b64decode(photo.data, validate=True)
        except (binascii.Error, ValueError):
            raise HTTPException(status_code=400) from None
        if len(data) > settings.max_photo_bytes:
            raise HTTPException(status_code=413)
        photos.append(data)
    return photos


def process(request: GenerateRequest, photos: list[bytes]) -> str:
    model: Trellis = state["model"]  # type: ignore[assignment]
    webhook: Webhook = state["webhook"]  # type: ignore[assignment]
    job, attempt = request.jobId, request.attempt
    notify = not request.benchmark

    def progress(percent: int, eta: int | None) -> None:
        if notify:
            status = webhook.event(job, attempt, status="processing", progress=percent, etaSeconds=eta)
            if status == 409:  # tentative relancée ou annulée côté app : on abandonne
                raise GenerationError("SUPERSEDED")

    with gpu_lock:
        try:
            progress(5, int(model.average_seconds))
            glb = model.generate(photos, request.seed, progress)
        except GenerationError as error:
            log.info("job %s tentative %s : échec %s", job, attempt, error.code)
            if notify and error.code != "SUPERSEDED":
                webhook.event(job, attempt, status="failed", error=error.code)
            return error.code
    if notify:
        status = webhook.result(job, attempt, glb)
        log.info("job %s tentative %s : résultat envoyé (%s)", job, attempt, status)
    return "done"


@app.post("/generate")
async def generate(
    request: GenerateRequest, authorization: str | None = Header(default=None)
) -> dict[str, str]:
    check_auth(authorization)
    if "model" not in state:
        raise HTTPException(status_code=503)
    photos = decode_photos(request)
    outcome = await run_in_threadpool(process, request, photos)
    return {"status": outcome}
