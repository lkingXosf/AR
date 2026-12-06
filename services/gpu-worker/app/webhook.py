"""Envoi des événements signés à l'app web (/api/webhooks/gpu)."""

from __future__ import annotations

import json
import logging

import httpx

from .config import Settings
from .signature import SIGNATURE_HEADER, sign

log = logging.getLogger("gpu-worker.webhook")


class Webhook:
    def __init__(self, settings: Settings):
        self._url = settings.webhook_url
        self._secret = settings.webhook_secret
        self._client = httpx.Client(timeout=httpx.Timeout(60.0, connect=10.0))

    def event(self, job_id: str, attempt: int, **fields) -> int:
        """Progression ou échec (JSON). Renvoie le statut HTTP (409 = tentative obsolète)."""
        body = json.dumps({"jobId": job_id, "attempt": attempt, **fields}).encode()
        return self._post(
            body,
            {"content-type": "application/json", SIGNATURE_HEADER: sign(self._secret, body)},
        )

    def result(self, job_id: str, attempt: int, glb: bytes) -> int:
        """Le .glb produit, signé avec le contexte "<jobId>.<attempt>"."""
        return self._post(
            glb,
            {
                "content-type": "model/gltf-binary",
                "x-ar-job-id": job_id,
                "x-ar-attempt": str(attempt),
                SIGNATURE_HEADER: sign(self._secret, glb, context=f"{job_id}.{attempt}"),
            },
        )

    def _post(self, body: bytes, headers: dict[str, str]) -> int:
        for attempt in range(3):
            try:
                response = self._client.post(self._url, content=body, headers=headers)
                if response.status_code < 500:
                    return response.status_code
            except httpx.HTTPError as error:
                log.warning("webhook injoignable (essai %s) : %s", attempt + 1, type(error).__name__)
        return 0
