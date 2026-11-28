"""Unit tests for the FastMCP Canvas tool wrappers."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from studysprite import mcp_server
from studysprite.models import Announcement, Assignment, Course
from studysprite.storage import StudyStorage


def test_mcp_search_and_scaffold_tools(monkeypatch, tmp_path) -> None:
    monkeypatch.setenv("STUDYSPRITE_WORKSPACE_DIR", str(tmp_path))
    storage = StudyStorage(tmp_path / "studysprite.db")
    now = datetime.now(timezone.utc)

    courses = [Course(id=1, name="CS 301", current_score=80.0)]
    assignments = [
        Assignment(
            id=77,
            course_id=1,
            course_name="CS 301",
            name="Lab 5: Paxos",
            description_text="Implement basic Paxos consensus in Python.",
            due_at=now + timedelta(hours=24),
            points_possible=100.0,
        )
    ]
    announcements = [
        Announcement(
            id=88,
            course_id=1,
            title="Office Hours",
            message_text="Extra Paxos review session Thursday at 3pm.",
            posted_at=now,
        )
    ]
    storage.save_sync_snapshot(courses, assignments, announcements)

    hits = mcp_server.canvas_search_local_notes("Paxos")
    assert len(hits) >= 1

    msg = mcp_server.canvas_scaffold_assignment(77)
    assert "Scaffolded workspace at" in msg
    assert (tmp_path / "courses" / "cs-301" / "lab-5-paxos" / "BRIEF.md").exists()
