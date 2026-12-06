"""Configuration du worker (variables d'environnement)."""

from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    # Webhook de l'app web : FIXÉ ici (jamais reçu dans une requête : pas de SSRF).
    webhook_url: str
    webhook_secret: str
    # Mode « direct » : jeton attendu dans Authorization: Bearer. Vide = pas de contrôle
    # (mode Vast.ai : le PyWorker vérifie la signature du routeur et écoute seul en local).
    api_key: str
    model_id: str
    texture_size: int
    decimation_target: int
    max_photos: int
    max_photo_bytes: int


def load_settings() -> Settings:
    def required(name: str) -> str:
        value = os.environ.get(name, "").strip()
        if not value:
            raise RuntimeError(f"Variable d'environnement manquante : {name}")
        return value

    return Settings(
        webhook_url=required("WEBHOOK_URL"),
        webhook_secret=required("WEBHOOK_SECRET"),
        api_key=os.environ.get("GPU_API_KEY", "").strip(),
        model_id=os.environ.get("TRELLIS_MODEL", "microsoft/TRELLIS.2-4B"),
        # Menu sur téléphone : textures et maillage raisonnables (.glb < 15 Mo).
        texture_size=int(os.environ.get("TEXTURE_SIZE", "1024")),
        decimation_target=int(os.environ.get("DECIMATION_TARGET", "200000")),
        max_photos=4,
        max_photo_bytes=4 * 1024 * 1024,
    )
