"""Tests for Sprite-side agent tools, Gemini function calling, and SQLite chat persistence."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import httpx
import respx

from studysprite.agent_tools import TOOL_DECLARATIONS, execute_agent_tool
from studysprite.config import Settings
from studysprite.gemini_client import GeminiClient
from studysprite.models import Announcement, Assignment, Course
from studysprite.storage import StudyStorage


def _setup_settings(tmp_path) -> Settings:
    settings = Settings(
        canvas_base_url="https://api.sprites.dev/v1/gateway/custom/c1/api/v1",
        gemini_base_url="https://api.sprites.dev/v1/gateway/gemini/g1/v1beta",
        gemini_model="gemini-3.8-flash",
        workspace_dir=tmp_path,
    )
    storage = StudyStorage(settings.db_path)
    now = datetime.now(timezone.utc)
    storage.save_sync_snapshot(
        courses=[Course(id=1, name="CS 301", current_score=80.0)],
        assignments=[
            Assignment(
                id=101,
                course_id=1,
                course_name="CS 301",
                name="Lab 4: Raft",
                description_text="Build Raft leader election.",
                due_at=now + timedelta(hours=12),
                points_possible=100.0,
            )
        ],
        announcements=[
            Announcement(
                id=10,
                course_id=1,
                title="Office Hours",
                message_text="Friday at 2 PM.",
                posted_at=now,
            )
        ],
    )
    return settings


def test_execute_agent_tools_scaffold_read_append_search(tmp_path) -> None:
    settings = _setup_settings(tmp_path)

    triage = execute_agent_tool(settings, "triage_upcoming", {"limit": 3})
    assert len(triage["items"]) == 1
    assert triage["items"][0]["assignment_id"] == 101

    scaf = execute_agent_tool(settings, "scaffold_workspace", {"assignment_id": 101})
    assert scaf["scaffolded"] is True
    c_slug = scaf["course_slug"]
    a_slug = scaf["assignment_slug"]

    note_res = execute_agent_tool(
        settings,
        "append_note",
        {"course_slug": c_slug, "assignment_slug": a_slug, "note_text": "Ask about term numbers."},
    )
    assert note_res["appended"] is True

    read_res = execute_agent_tool(
        settings, "read_workspace", {"course_slug": c_slug, "assignment_slug": a_slug}
    )
    assert "Ask about term numbers." in read_res["notes_md"]

    hits = execute_agent_tool(settings, "search_notes", {"query": "Office Hours"})
    assert len(hits["matches"]) == 1


@respx.mock
def test_gemini_function_calling_loop_executes_tool(tmp_path) -> None:
    settings = _setup_settings(tmp_path)
    route = respx.post(
        "https://api.sprites.dev/v1/gateway/gemini/g1/v1beta/models/gemini-3.8-flash:generateContent"
    ).mock(
        side_effect=[
            httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {
                                        "functionCall": {
                                            "name": "scaffold_workspace",
                                            "args": {"assignment_id": 101},
                                        }
                                    }
                                ]
                            }
                        }
                    ]
                },
            ),
            httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "content": {
                                "parts": [{"text": "Done! I scaffolded Lab 4: Raft on your Sprite."}]
                            }
                        }
                    ]
                },
            ),
        ]
    )

    with GeminiClient(settings) as gemini:
        reply, used = gemini.generate_with_tools(
            prompt="Scaffold Lab 4 for me",
            tool_declarations=TOOL_DECLARATIONS,
            tool_executor=lambda name, args: execute_agent_tool(settings, name, args),
        )

    assert route.call_count == 2
    assert used == ["scaffold_workspace"]
    assert "scaffolded Lab 4: Raft" in reply
    assert (tmp_path / "courses" / "cs-301" / "lab-4-raft" / "BRIEF.md").exists()
