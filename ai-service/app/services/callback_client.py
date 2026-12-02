import hashlib
import hmac
import json
from typing import Any
import httpx
from app.config import get_settings


def sign_webhook_payload(raw_body: bytes, secret: str) -> str:
    return hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()


async def send_completion_callback(callback_url: str | None, payload: dict[str, Any]) -> bool:
    settings = get_settings()
    url = callback_url or f"{settings.next_app_url.rstrip('/')}/api/ai/internal/callback"
    body_bytes = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    signature = sign_webhook_payload(body_bytes, settings.internal_webhook_secret)

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                url,
                content=body_bytes,
                headers={
                    "Content-Type": "application/json",
                    "X-Service-Signature": signature,
                },
            )
            return resp.status_code < 400
    except Exception:
        return False


async def send_corridor_sync(callback_url: str | None, payload: dict[str, Any]) -> dict[str, Any] | None:
    settings = get_settings()
    if callback_url and "/api/ai/internal/callback" in callback_url:
        url = callback_url.replace("/api/ai/internal/callback", "/api/ai/internal/corridor-sync")
    else:
        url = f"{settings.next_app_url.rstrip('/')}/api/ai/internal/corridor-sync"

    body_bytes = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    signature = sign_webhook_payload(body_bytes, settings.internal_webhook_secret)

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                url,
                content=body_bytes,
                headers={
                    "Content-Type": "application/json",
                    "X-Service-Signature": signature,
                },
            )
            if resp.status_code < 400:
                return resp.json()
            print(f"[nlams.ai] corridor-sync HTTP {resp.status_code}: {resp.text[:200]}", flush=True)
    except Exception as exc:
        print(f"[nlams.ai] corridor-sync error: {exc}", flush=True)
    return None
