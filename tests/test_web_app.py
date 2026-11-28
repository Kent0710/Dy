"""Tests for StudySprite Starlette web app, JSON API, and strict design constraints."""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
import respx
from starlette.testclient import TestClient

from studysprite.config import Settings
from studysprite.models import Announcement, Assignment, Course
from studysprite.storage import StudyStorage
from studysprite.web_app import STATIC_DIR, create_app

# Broad Unicode emoji range check
_EMOJI_RE = re.compile(
    "["
    "\U0001F300-\U0001F9FF"
    "\U0001FA00-\U0001FAFF"
    "\U00002600-\U000027BF"
    "]+"
)


def _seed_storage(tmp_path: Path) -> Settings:
    settings = Settings(
        canvas_base_url="https://api.sprites.dev/v1/gateway/custom/c1/api/v1",
        gemini_base_url="https://api.sprites.dev/v1/gateway/gemini/g1/v1beta",
        gemini_model="gemini-3.8-flash",
        workspace_dir=tmp_path,
    )
    storage = StudyStorage(settings.db_path)
    now = datetime.now(timezone.utc)
    storage.save_sync_snapshot(
        courses=[Course(id=1, name="CS 301 Distributed Systems", current_score=82.0)],
        assignments=[
            Assignment(
                id=101,
                course_id=1,
                course_name="CS 301 Distributed Systems",
                name="Lab 4: Raft",
                description_text="Implement heartbeat RPCs in Python.",
                due_at=now + timedelta(hours=16),
                points_possible=100.0,
            )
        ],
        announcements=[
            Announcement(
                id=501,
                course_id=1,
                title="Late Policy",
                message_text="Late submissions lose 10 percent per day.",
                posted_at=now,
            )
        ],
    )
    return settings


@respx.mock
def test_web_app_full_api_flow(tmp_path: Path) -> None:
    settings = _seed_storage(tmp_path)
    respx.post(
        "https://api.sprites.dev/v1/gateway/gemini/g1/v1beta/models/gemini-3.8-flash:generateContent"
    ).mock(
        return_value=httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "Focus on Lab 4 first."}]}}]},
        )
    )

    client = TestClient(create_app(settings_override=settings))

    # 1. HTML shell & static assets (must disable browser caching and version asset URLs)
    root_resp = client.get("/")
    assert root_resp.status_code == 200
    assert "no-store" in root_resp.headers.get("cache-control", "")
    assert "/static/js/app.js?v=" in root_resp.text
    assert client.get("/static/css/tokens.css").status_code == 200
    assert client.get("/static/js/components/StudySpriteMascot3D.js").status_code == 200
    assert client.get("/static/js/vendor/three.module.min.js").status_code == 200
    app_js_resp = client.get("/static/js/app.js")
    assert app_js_resp.status_code == 200
    assert "no-store" in app_js_resp.headers.get("cache-control", "")

    # 2. Status & triage
    status = client.get("/api/status").json()
    assert status["counts"]["courses"] == 1
    assert status["counts"]["assignments_pending"] == 1

    triage = client.get("/api/triage").json()
    assert len(triage["items"]) == 1
    assert triage["items"][0]["assignment"]["id"] == 101

    # 3. Scaffold workspace & persist NOTES.md edits
    scaf = client.post("/api/scaffold/101?llm=1")
    assert scaf.status_code == 200
    body = scaf.json()
    assert "Focus on Lab 4 first." in body["brief_md"]

    c_slug = body["item"]["course_slug"]
    a_slug = body["item"]["assignment_slug"]
    save = client.put(
        f"/api/workspace/{c_slug}/{a_slug}/notes",
        json={"notes_md": "# My Notes\nCheck heartbeat timeout."},
    )
    assert save.status_code == 200
    ws = client.get(f"/api/workspace/{c_slug}/{a_slug}").json()
    assert "Check heartbeat timeout." in ws["notes_md"]

    # 4. Conversational chat endpoint (both standard and SSE streaming)
    chat = client.post("/api/chat", json={"message": "What is the late policy?"})
    assert chat.status_code == 200
    assert chat.json()["reply"] == "Focus on Lab 4 first."

    sse_payload = (
        'data: {"candidates":[{"content":{"parts":[{"text":"Hello "}]}}]}\n\n'
        'data: {"candidates":[{"content":{"parts":[{"text":"there!"}]}}]}\n\n'
    )
    respx.post(
        "https://api.sprites.dev/v1/gateway/gemini/g1/v1beta/models/gemini-3.8-flash:streamGenerateContent",
        params={"alt": "sse"},
    ).mock(
        return_value=httpx.Response(
            200,
            headers={"Content-Type": "text/event-stream"},
            content=sse_payload.encode("utf-8"),
        )
    )
    stream_resp = client.post("/api/chat/stream", json={"message": "hi"})
    assert stream_resp.status_code == 200
    assert "Hello " in stream_resp.text
    assert "there!" in stream_resp.text


def test_strict_minimalist_design_constraints_audit() -> None:
    """Enforce zero emojis, icons, circle/pill radii, letter-spacing, and uppercase transforms."""
    files = list(STATIC_DIR.rglob("*"))
    text_files = [
        f
        for f in files
        if f.is_file()
        and f.suffix in {".html", ".css", ".js"}
        and "vendor" not in f.parts
    ]
    assert len(text_files) >= 8

    for path in text_files:
        content = path.read_text(encoding="utf-8")
        lower = content.lower()
        assert not _EMOJI_RE.search(content), f"Emoji found in {path}"
        if path.name != "StudySpriteMascot.js":
            assert "<svg" not in lower, f"SVG icon found in {path}"
        assert "border-radius: 50%" not in lower, f"Circle radius found in {path}"
        assert "border-radius: 999" not in lower, f"Pill radius found in {path}"
        assert "letter-spacing" not in lower, f"letter-spacing found in {path}"
        assert "text-transform: uppercase" not in lower, f"uppercase transform found in {path}"
