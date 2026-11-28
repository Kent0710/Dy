"""MCP stdio server exposing StudySprite Canvas tools to Sprite coding agents."""

from __future__ import annotations

try:
    from mcp.server.mcpserver import MCPServer as _MCPServer
except ImportError:  # pragma: no cover - fallback for mcp<2
    from mcp.server.fastmcp import FastMCP as _MCPServer  # type: ignore[no-redef]

from studysprite.canvas_client import CanvasClient
from studysprite.config import Settings
from studysprite.gemini_client import GeminiClient
from studysprite.scaffolder import scaffold_assignment_workspace
from studysprite.storage import StudyStorage
from studysprite.triage import enrich_with_gemini_plans, triage_assignments

mcp = _MCPServer("studysprite-canvas")


def _settings() -> Settings:
    return Settings.from_env()


@mcp.tool()
def canvas_list_courses() -> list[dict[str, object]]:
    """List active Canvas LMS courses and current scores via Sprites Gateway."""
    settings = _settings()
    with CanvasClient(settings) as client:
        courses = client.list_active_courses()
    return [c.model_dump() for c in courses]


@mcp.tool()
def canvas_get_todos() -> list[dict[str, object]]:
    """Fetch the user's Canvas LMS global To-Do stream."""
    settings = _settings()
    with CanvasClient(settings) as client:
        todos = client.get_user_todos()
    return [t.model_dump(mode="json") for t in todos]


@mcp.tool()
def canvas_triage_upcoming(limit: int = 5, use_gemini: bool = True) -> list[dict[str, object]]:
    """Sync active Canvas courses/assignments and return ranked upcoming priorities."""
    settings = _settings()
    storage = StudyStorage(settings.db_path)

    with CanvasClient(settings) as canvas:
        courses = canvas.list_active_courses()
        assignments = []
        for c in courses:
            assignments.extend(canvas.list_course_assignments(c.id, course_name=c.name))
        announcements = canvas.list_announcements([c.id for c in courses])

    storage.save_sync_snapshot(courses, assignments, announcements)
    ranked = triage_assignments(assignments, courses, limit=limit)

    if use_gemini:
        with GeminiClient(settings) as gemini:
            if gemini.is_configured():
                ranked = enrich_with_gemini_plans(ranked, gemini, top_n=min(3, limit))

    return [item.model_dump(mode="json") for item in ranked]


@mcp.tool()
def canvas_scaffold_assignment(assignment_id: int) -> str:
    """Scaffold a local /workspace/courses/... folder with BRIEF.md for an assignment."""
    settings = _settings()
    storage = StudyStorage(settings.db_path)
    courses = storage.get_courses()
    assignments = storage.get_assignments(include_submitted=True)
    ranked = triage_assignments(assignments, courses, limit=100)
    for item in ranked:
        if item.assignment.id == assignment_id:
            folder = scaffold_assignment_workspace(settings.courses_dir, item)
            return f"Scaffolded workspace at {folder}"
    return f"Assignment {assignment_id} not found in local sync cache. Run sync/triage first."


@mcp.tool()
def canvas_search_local_notes(query: str, limit: int = 5) -> list[dict[str, str]]:
    """Search synced Canvas assignments and announcements via local SQLite FTS5."""
    settings = _settings()
    storage = StudyStorage(settings.db_path)
    return storage.search_notes(query=query, limit=limit)


def run_mcp_server() -> None:
    mcp.run(transport="stdio")
