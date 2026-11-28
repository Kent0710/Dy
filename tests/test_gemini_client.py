"""Unit tests for GeminiClient (gateway zero-secret mode + 404 fallback)."""

from __future__ import annotations

import httpx
import respx

from studysprite.config import FALLBACK_GEMINI_MODEL, Settings
from studysprite.gemini_client import GeminiClient


@respx.mock
def test_gemini_gateway_mode_omits_api_key_header(tmp_path) -> None:
    settings = Settings(
        canvas_base_url="https://api.sprites.dev/v1/gateway/custom/c1/api/v1",
        gemini_base_url="https://api.sprites.dev/v1/gateway/gemini/g1/v1beta",
        gemini_model="gemini-3.8-flash",
        workspace_dir=tmp_path,
        gemini_dev_api_key="must-not-be-sent",
    )
    route = respx.post(
        "https://api.sprites.dev/v1/gateway/gemini/g1/v1beta/models/gemini-3.8-flash:generateContent"
    ).mock(
        return_value=httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "Study plan ready!"}]}}]},
        )
    )

    with GeminiClient(settings) as client:
        text = client.generate_text("Help me plan Lab 4")

    assert text == "Study plan ready!"
    assert "x-goog-api-key" not in route.calls.last.request.headers


@respx.mock
def test_gemini_falls_back_on_404_model_not_found(tmp_path) -> None:
    settings = Settings(
        canvas_base_url="https://school.instructure.com/api/v1",
        gemini_base_url="https://generativelanguage.googleapis.com/v1beta",
        gemini_model="gemini-3.8-flash",
        workspace_dir=tmp_path,
        gemini_dev_api_key="local-key-123",
    )
    respx.post(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent"
    ).mock(return_value=httpx.Response(404, json={"error": {"message": "Not found"}}))
    fallback = respx.post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{FALLBACK_GEMINI_MODEL}:generateContent"
    ).mock(
        return_value=httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "Fallback response"}]}}]},
        )
    )

    with GeminiClient(settings) as client:
        text = client.generate_text("Ping")

    assert text == "Fallback response"
    assert fallback.calls.last.request.headers["x-goog-api-key"] == "local-key-123"


@respx.mock
def test_gemini_falls_back_on_503_overload(tmp_path) -> None:
    settings = Settings(
        canvas_base_url="https://school.instructure.com/api/v1",
        gemini_base_url="https://generativelanguage.googleapis.com/v1beta",
        gemini_model="gemini-3.8-flash",
        workspace_dir=tmp_path,
        gemini_dev_api_key="local-key-123",
    )
    respx.post(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent"
    ).mock(return_value=httpx.Response(503, json={"error": {"message": "Overloaded"}}))
    respx.post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{FALLBACK_GEMINI_MODEL}:generateContent"
    ).mock(
        return_value=httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "Recovered via flash-lite"}]}}]},
        )
    )

    with GeminiClient(settings) as client:
        assert client.generate_text("Ping") == "Recovered via flash-lite"
