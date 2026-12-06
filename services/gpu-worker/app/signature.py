"""Signature HMAC-SHA256 des webhooks envoyés à l'app web.

Même format que apps/web/src/lib/webhooks/signature.ts :
    en-tête  x-ar-signature: t=<timestamp>,v1=<hmac hex>
    hmac   = HMAC-SHA256(secret, "<timestamp>." + ["<contexte>."] + corps brut)
"""

from __future__ import annotations

import hashlib
import hmac
import time

SIGNATURE_HEADER = "x-ar-signature"


def sign(secret: str, body: bytes, timestamp: int | None = None, context: str | None = None) -> str:
    ts = int(time.time()) if timestamp is None else timestamp
    mac = hmac.new(secret.encode(), digestmod=hashlib.sha256)
    mac.update(f"{ts}.".encode())
    if context is not None:
        mac.update(f"{context}.".encode())
    mac.update(body)
    return f"t={ts},v1={mac.hexdigest()}"
