"""Agent tools executed inside the Fly.io Sprite via Gemini function calling."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from studysprite.canvas_client import CanvasClient
from studysprite.config import Settings
from studysprite.models import Assignment
from studysprite.scaffolder import scaffold_assignment_workspace, slugify
from studysprite.storage import StudyStorage
from studysprite.triage import triage_assignments

TOOL_DECLARATIONS: list[dict[str, Any]] = [
    {
        "name": "sync_canvas",
        "description": (
            "Fetch the latest active courses, assignments, and announcements from Canvas LMS "
            "through the Sprites Custom API Gateway and update local SQLite storage."
        ),
        "parameters": {"type": "OBJECT", "properties": {}},
    },
    {
        "name": "triage_upcoming",
        "description": (
            "Rank pending unsubmitted Canvas assignments by urgency, due date, points, and course score."
        ),
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "limit": {
                    "type": "INTEGER",
                    "description": "Maximum number of ranked assignments to return (default 5).",
                }
            },
        },
    },
    {
        "name": "scaffold_workspace",
        "description": (
            "Create a persistent study workspace folder on the Sprite's disk "
            "(/workspace/courses/<course>/<assignment>/) with BRIEF.md, NOTES.md, and starter file."
        ),
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "assignment_id": {
                    "type": "INTEGER",
                    "description": "Numeric Canvas assignment ID from triage_upcoming.",
                }
            },
            "required": ["assignment_id"],
        },
    },
    {
        "name": "read_workspace",
        "description": "Read BRIEF.md and NOTES.md from an existing scaffolded assignment workspace.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "course_slug": {"type": "STRING", "description": "Course folder slug."},
                "assignment_slug": {"type": "STRING", "description": "Assignment folder slug."},
            },
            "required": ["course_slug", "assignment_slug"],
        },
    },
    {
        "name": "append_note",
        "description": "Append a timestamped study note to NOTES.md inside an assignment workspace.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "course_slug": {"type": "STRING", "description": "Course folder slug."},
                "assignment_slug": {"type": "STRING", "description": "Assignment folder slug."},
                "note_text": {"type": "STRING", "description": "Markdown note text to append."},
            },
            "required": ["course_slug", "assignment_slug", "note_text"],
        },
    },
    {
        "name": "search_notes",
        "description": "Search synced Canvas assignments and announcements using local SQLite FTS5.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "query": {"type": "STRING", "description": "Keywords to search for."},
            },
            "required": ["query"],
        },
    },
]


def _safe_folder(settings: Settings, course_slug: str, assignment_slug: str):
    base = settings.courses_dir.resolve()
    candidate = (base / course_slug / assignment_slug).resolve()
    try:
        candidate.relative_to(base)
    except ValueError:
        return None
    return candidate


def execute_agent_tool(
    settings: Settings,
    name: str,
    args: dict[str, Any],
) -> dict[str, Any]:
    """Execute a named StudySprite tool safely against the Sprite's local disk & gateway."""
    storage = StudyStorage(settings.db_path)

    if name == "sync_canvas":
        with CanvasClient(settings) as canvas:
            courses = canvas.list_active_courses()
            assignments: list[Assignment] = []
            for course in courses:
                assignments.extend(
                    canvas.list_course_assignments(course.id, course_name=course.name)
                )
            announcements = canvas.list_announcements([c.id for c in courses])
        storage.save_sync_snapshot(courses, assignments, announcements)
        return {
            "courses_synced": len(courses),
            "assignments_synced": len(assignments),
            "announcements_synced": len(announcements),
        }

    if name == "triage_upcoming":
        limit = int(args.get("limit") or 5)
        courses = storage.get_courses()
        assignments = storage.get_assignments(include_submitted=False)
        ranked = triage_assignments(assignments, courses, limit=max(1, min(limit, 15)))
        return {
            "items": [
                {
                    "assignment_id": i.assignment.id,
                    "name": i.assignment.name,
                    "course": i.assignment.course_name,
                    "urgency": i.urgency_label,
                    "priority_score": i.priority_score,
                    "hours_until_due": i.hours_until_due,
                    "points_possible": i.assignment.points_possible,
                    "course_slug": slugify(
                        i.assignment.course_name or f"course-{i.assignment.course_id}"
                    ),
                    "assignment_slug": slugify(i.assignment.name),
                }
                for i in ranked
            ]
        }

    if name == "scaffold_workspace":
        assignment_id = int(args["assignment_id"])
        courses = storage.get_courses()
        assignments = storage.get_assignments(include_submitted=True)
        ranked = triage_assignments(assignments, courses, limit=200)
        target = next((i for i in ranked if i.assignment.id == assignment_id), None)
        if target is None:
            return {"error": f"Assignment {assignment_id} not found. Run sync_canvas first."}
        folder = scaffold_assignment_workspace(settings.courses_dir, target)
        return {
            "scaffolded": True,
            "path": str(folder),
            "course_slug": folder.parent.name,
            "assignment_slug": folder.name,
            "files": sorted(p.name for p in folder.iterdir() if p.is_file()),
        }

    if name == "read_workspace":
        folder = _safe_folder(
            settings, str(args.get("course_slug", "")), str(args.get("assignment_slug", ""))
        )
        if folder is None or not folder.exists():
            return {"error": "Workspace folder not found."}
        brief = (folder / "BRIEF.md").read_text(encoding="utf-8") if (folder / "BRIEF.md").exists() else ""
        notes = (folder / "NOTES.md").read_text(encoding="utf-8") if (folder / "NOTES.md").exists() else ""
        return {"brief_md": brief[:3000], "notes_md": notes[:3000]}

    if name == "append_note":
        folder = _safe_folder(
            settings, str(args.get("course_slug", "")), str(args.get("assignment_slug", ""))
        )
        if folder is None or not folder.exists():
            return {"error": "Workspace folder not found. Scaffold it first."}
        notes_path = folder / "NOTES.md"
        stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        existing = notes_path.read_text(encoding="utf-8") if notes_path.exists() else ""
        addition = f"\n\n## Note ({stamp})\n{str(args.get('note_text', '')).strip()}\n"
        notes_path.write_text(existing.rstrip() + addition, encoding="utf-8")
        return {"appended": True, "path": str(notes_path)}

    if name == "search_notes":
        hits = storage.search_notes(str(args.get("query", "")), limit=5)
        return {"matches": hits}

    return {"error": f"Unknown tool: {name}"}
