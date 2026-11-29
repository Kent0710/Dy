"""Google Gemini REST client supporting Fly.io Sprites Gemini Connector.

Uses native `POST /models/{model}:generateContent` and `:streamGenerateContent?alt=sse`
over `httpx` so zero extra vendor SDK dependencies are required and Fly.io's
Sprites Gateway injects the API key seamlessly when `STUDYSPRITE_GEMINI_BASE_URL`
points to `api.sprites.dev`.
"""

from __future__ import annotations

import json
from collections.abc import Callable, Iterator
from typing import Any

import httpx

from studysprite.config import FALLBACK_GEMINI_MODEL, Settings

_FALLBACK_STATUSES = {404, 429, 503}


def _extract_text_from_chunk(body: dict) -> str:
    candidates = body.get("candidates") or []
    if not candidates:
        return ""
    parts = (candidates[0].get("content") or {}).get("parts") or []
    return "".join(str(p.get("text", "")) for p in parts if p.get("text"))


_FRIENDLY_TOOL_STEPS = {
    "sync_canvas": "Syncing Canvas updates",
    "triage_upcoming": "Checking upcoming deadlines",
    "scaffold_assignment": "Preparing your workspace",
    "search_local_notes": "Searching your course notes",
    "get_assignment_details": "Reading assignment details",
}


class GeminiClient:
    """Minimal REST client for Google Gemini (`v1beta`)."""

    def __init__(
        self,
        settings: Settings,
        client: httpx.Client | None = None,
        timeout: float = 15.0,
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

    def _build_payload(self, prompt: str, system_instruction: str | None) -> dict[str, object]:
        payload: dict[str, object] = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        }
        if system_instruction:
            payload["systemInstruction"] = {"parts": [{"text": system_instruction}]}
        return payload

    def generate_text(
        self,
        prompt: str,
        system_instruction: str | None = None,
        model: str | None = None,
    ) -> str:
        """Call `POST /models/{model}:generateContent` with automatic fallback on 404/429/503/timeout."""
        target_model = model or self.settings.gemini_model
        payload = self._build_payload(prompt, system_instruction)

        try:
            resp = self._client.post(f"/models/{target_model}:generateContent", json=payload)
            if resp.status_code in _FALLBACK_STATUSES and target_model != FALLBACK_GEMINI_MODEL:
                resp = self._client.post(
                    f"/models/{FALLBACK_GEMINI_MODEL}:generateContent", json=payload
                )
        except httpx.TimeoutException:
            if target_model == FALLBACK_GEMINI_MODEL:
                raise
            resp = self._client.post(
                f"/models/{FALLBACK_GEMINI_MODEL}:generateContent", json=payload
            )

        resp.raise_for_status()
        return _extract_text_from_chunk(resp.json()).strip()

    def stream_text(
        self,
        prompt: str,
        system_instruction: str | None = None,
        model: str | None = None,
    ) -> Iterator[str]:
        """Yield text deltas via `:streamGenerateContent?alt=sse` with automatic fallback."""
        target_model = model or self.settings.gemini_model
        payload = self._build_payload(prompt, system_instruction)
        models_to_try = (
            [target_model, FALLBACK_GEMINI_MODEL]
            if target_model != FALLBACK_GEMINI_MODEL
            else [target_model]
        )

        last_exc: Exception | None = None
        for idx, candidate_model in enumerate(models_to_try):
            has_next = idx + 1 < len(models_to_try)
            yielded_any = False
            try:
                with self._client.stream(
                    "POST",
                    f"/models/{candidate_model}:streamGenerateContent",
                    params={"alt": "sse"},
                    json=payload,
                ) as resp:
                    if resp.status_code in _FALLBACK_STATUSES and has_next:
                        continue
                    resp.raise_for_status()
                    for line in resp.iter_lines():
                        if not line or not line.startswith("data:"):
                            continue
                        raw = line.removeprefix("data:").strip()
                        if not raw or raw == "[DONE]":
                            continue
                        try:
                            chunk_obj = json.loads(raw)
                        except json.JSONDecodeError:
                            continue
                        delta = _extract_text_from_chunk(chunk_obj)
                        if delta:
                            yielded_any = True
                            yield delta
                return
            except (httpx.TimeoutException, httpx.HTTPStatusError) as exc:
                last_exc = exc
                if not yielded_any and has_next:
                    continue
                raise

        if last_exc is not None:
            raise last_exc

    def generate_with_tools(
        self,
        prompt: str,
        tool_declarations: list[dict[str, Any]],
        tool_executor: Callable[[str, dict[str, Any]], dict[str, Any]],
        system_instruction: str | None = None,
        model: str | None = None,
        max_steps: int = 5,
        on_step: Callable[[str], None] | None = None,
    ) -> tuple[str, list[str]]:
        """Run a multi-turn Gemini function-calling loop and return (final_text, tools_used)."""
        target_model = model or self.settings.gemini_model
        contents: list[dict[str, Any]] = [{"role": "user", "parts": [{"text": prompt}]}]
        tools_used: list[str] = []

        for step_idx in range(max_steps):
            if on_step and step_idx <= 1:
                on_step(
                    "Thinking through your request"
                    if step_idx == 0
                    else "Pulling everything together"
                )
            payload: dict[str, Any] = {
                "contents": contents,
                "tools": [{"functionDeclarations": tool_declarations}],
            }
            if system_instruction:
                payload["systemInstruction"] = {"parts": [{"text": system_instruction}]}

            try:
                resp = self._client.post(f"/models/{target_model}:generateContent", json=payload)
                if resp.status_code in _FALLBACK_STATUSES and target_model != FALLBACK_GEMINI_MODEL:
                    target_model = FALLBACK_GEMINI_MODEL
                    if on_step:
                        on_step("Optimizing response")
                    resp = self._client.post(
                        f"/models/{target_model}:generateContent", json=payload
                    )
            except httpx.TimeoutException:
                if target_model == FALLBACK_GEMINI_MODEL:
                    raise
                target_model = FALLBACK_GEMINI_MODEL
                if on_step:
                    on_step("Optimizing response")
                resp = self._client.post(f"/models/{target_model}:generateContent", json=payload)

            resp.raise_for_status()
            body = resp.json()
            candidates = body.get("candidates") or []
            if not candidates:
                return "", tools_used

            model_content = candidates[0].get("content") or {}
            parts = model_content.get("parts") or []
            function_calls = [p["functionCall"] for p in parts if "functionCall" in p]

            if not function_calls:
                if on_step:
                    on_step("Writing your answer")
                text = "".join(str(p.get("text", "")) for p in parts if p.get("text")).strip()
                return text, tools_used

            contents.append({"role": "model", "parts": parts})
            response_parts: list[dict[str, Any]] = []
            for fc in function_calls:
                fn_name = str(fc.get("name") or "")
                fn_args = fc.get("args") or {}
                tools_used.append(fn_name)
                if on_step:
                    on_step(_FRIENDLY_TOOL_STEPS.get(fn_name, "Checking your Canvas data"))
                try:
                    result = tool_executor(fn_name, fn_args)
                except Exception as exc:  # pragma: no cover - defensive tool error wrapper
                    result = {"error": str(exc)}
                response_parts.append(
                    {
                        "functionResponse": {
                            "name": fn_name,
                            "response": result,
                        }
                    }
                )
            contents.append({"role": "user", "parts": response_parts})

        return "Completed tool actions, but reached maximum tool steps.", tools_used
