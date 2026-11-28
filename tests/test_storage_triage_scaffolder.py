"""Unit tests for SQLite + FTS5 storage, triage ranking, and workspace scaffolding."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from studysprite.models import Announcement, Assignment, Course
from studysprite.scaffolder import scaffold_assignment_workspace
from studysprite.storage import StudyStorage
from studysprite.triage import triage_assignments


def test_storage_upsert_and_fts5_search(tmp_path) -> None:
    storage = StudyStorage(tmp_path / "studysprite.db")
    now = datetime(2026, 11, 28, 12, 0, tzinfo=timezone.utc)

    courses = [Course(id=1, name="CS 301", course_code="CS301", current_score=78.0)]
    assignments = [
        Assignment(
            id=11,
            course_id=1,
            course_name="CS 301",
            name="Raft Consensus Lab",
            description_text="Implement leader election and log replication.",
            due_at=now + timedelta(hours=12),
            points_possible=100.0,
        )
    ]
    announcements = [
        Announcement(
            id=99,
            course_id=1,
            title="Late Policy",
            message_text="Late homework loses 10 percent per day.",
            posted_at=now,
        )
    ]

    storage.save_sync_snapshot(courses, assignments, announcements)
    # Re-saving should be idempotent (no duplicate FTS entries)
    storage.save_sync_snapshot(courses, assignments, announcements)

    assert len(storage.get_courses()) == 1
    assert len(storage.get_assignments()) == 1

    hits = storage.search_notes("late policy")
    assert len(hits) == 1
    assert hits[0]["title"] == "Late Policy"


def test_triage_ranks_urgent_high_weight_low_grade_first() -> None:
    now = datetime(2026, 11, 28, 12, 0, tzinfo=timezone.utc)
    courses = [
        Course(id=1, name="CS 301", current_score=75.0),
        Course(id=2, name="ART 100", current_score=96.0),
    ]
    assignments = [
        Assignment(
            id=1,
            course_id=2,
            name="Sketchbook Check",
            due_at=now + timedelta(days=5),
            points_possible=10.0,
        ),
        Assignment(
            id=2,
            course_id=1,
            name="Final Kernel Project",
            due_at=now + timedelta(hours=14),
            points_possible=100.0,
        ),
        Assignment(
            id=3,
            course_id=1,
            name="Already Submitted",
            due_at=now + timedelta(hours=2),
            points_possible=100.0,
            has_submitted=True,
        ),
    ]

    ranked = triage_assignments(assignments, courses, now=now)
    assert [r.assignment.id for r in ranked] == [2, 1]
    assert ranked[0].urgency_label == "CRITICAL (<24h)"


def test_scaffolder_is_idempotent_and_preserves_user_notes(tmp_path) -> None:
    now = datetime(2026, 11, 28, 12, 0, tzinfo=timezone.utc)
    course = Course(id=1, name="CS 301 Distributed Systems", current_score=82.0)
    assignment = Assignment(
        id=42,
        course_id=1,
        course_name=course.name,
        name="Lab 4: Python Raft",
        description_text="Build a Python heartbeat loop.",
        due_at=now + timedelta(hours=20),
        points_possible=100.0,
    )
    item = triage_assignments([assignment], [course], now=now)[0]

    folder = scaffold_assignment_workspace(tmp_path / "courses", item)
    assert (folder / "BRIEF.md").exists()
    assert (folder / "NOTES.md").exists()
    assert (folder / "main.py").exists()

    # Edit NOTES.md and re-scaffold: user edits must survive
    (folder / "NOTES.md").write_text("My custom office-hours notes", encoding="utf-8")
    scaffold_assignment_workspace(tmp_path / "courses", item)
    assert (folder / "NOTES.md").read_text(encoding="utf-8") == "My custom office-hours notes"
