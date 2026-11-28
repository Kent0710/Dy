"""Google Gemini REST client supporting Fly.io Sprites Gemini Connector.

Uses native `POST /models/{model}:generateContent` over `httpx` so zero extra
vendor SDK dependencies are required and Fly.io's Sprites Gateway injects the
API key seamlessly when `STUDYSPRITE_GEMINI_BASE_URL` points to `api.sprites.dev`.
"""

from __future__ import annotations

import httpx

from studysprite.config import FALLBACK_GEMINI_MODEL, Settings


class GeminiClient:
    """Minimal REST client for Google Gemini (`v1beta`)."""

    def __init__(
        self,
        settings: Settings,
        client: httpx.Client | None = None,
        timeout: float = 30.0,
    ) -> None:
        self.settings = settings
        headers: dict[str, str] = {"Content-Type": "application/json"}
        # Never attach a raw API key when routing through Fly.io's Sprites Gateway
        if not settings.gemini_uses_gateway and settings.gemini_dev_api_key:
            headers["x-goog-api-key"] = settings.gemini_dev_api_key

        self._owns_client = client is None
        self._client = client or httpx.Client(
            base_url=settings.gemini_base_url,
            headers=headers,
            timeout=timeout,
            follow_redirects=True,
        )

    def close(self) -> None:
        if self._owns_client:
            self._client.close()

    def __enter__(self) -> "GeminiClient":
        return self

    def __exit__(self, *args: object) -> None:
        self.close()

    def is_configured(self) -> bool:
        """True if calling via Sprites Gateway or if a local dev API key is provided."""
        return self.settings.gemini_uses_gateway or bool(self.settings.gemini_dev_api_key)

    def list_models(self) -> list[str]:
        """Query `GET /models` to list available Gemini model IDs."""
        resp = self._client.get("/models")
        resp.raise_for_status()
        data = resp.json()
        models: list[str] = []
        for item in data.get("models") or []:
            name = str(item.get("name") or "")
            if name.startswith("models/"):
                name = name.removeprefix("models/")
            if name:
                models.append(name)
        return models

    def generate_text(
        self,
        prompt: str,
        system_instruction: str | None = None,
        model: str | None = None,
    ) -> str:
        """Call `POST /models/{model}:generateContent` with automatic fallback on 404."""
        target_model = model or self.settings.gemini_model
        payload: dict[str, object] = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        }
        if system_instruction:
            payload["systemInstruction"] = {"parts": [{"text": system_instruction}]}

        resp = self._client.post(f"/models/{target_model}:generateContent", json=payload)
        if resp.status_code in {404, 429, 503} and target_model != FALLBACK_GEMINI_MODEL:
            resp = self._client.post(
                f"/models/{FALLBACK_GEMINI_MODEL}:generateContent", json=payload
            )
        resp.raise_for_status()
        body = resp.json()
        candidates = body.get("candidates") or []
        if not candidates:
            return ""
        parts = (candidates[0].get("content") or {}).get("parts") or []
        return "\n".join(str(p.get("text", "")) for p in parts if p.get("text")).strip()
