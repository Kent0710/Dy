"""Typer + Rich CLI for StudySprite."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import typer
from rich.console import Console
from rich.table import Table

from studysprite.canvas_client import CanvasClient
from studysprite.config import Settings, find_exposed_secret_vars
from studysprite.gemini_client import GeminiClient
from studysprite.models import Announcement, Assignment, Course
from studysprite.scaffolder import scaffold_assignment_workspace
from studysprite.storage import StudyStorage
from studysprite.triage import enrich_with_gemini_plans, triage_assignments

app = typer.Typer(
    name="studysprite",
    help="Personal Canvas LMS Agent for Fly.io Sprites & Sprites Connectors.",
    no_args_is_help=True,
)
console = Console()


@app.command()
def doctor(
    strict_sprite: bool = typer.Option(
        False,
        "--strict-sprite",
        help="Fail if raw secret env vars exist or if URLs do not point to Sprites Gateway.",
    ),
) -> None:
    """Verify gateway URLs and assert zero raw API secrets live inside the Sprite."""
    settings = Settings.from_env()
    exposed = find_exposed_secret_vars()

    table = Table(title="StudySprite Doctor")
    table.add_column("Check", style="bold")
    table.add_column("Status")
    table.add_column("Details")

    canvas_ok = bool(settings.canvas_base_url)
    table.add_row(
        "Canvas Base URL",
        "[green]OK[/green]" if canvas_ok else "[red]MISSING[/red]",
        settings.canvas_base_url or "Set STUDYSPRITE_CANVAS_BASE_URL",
    )
    table.add_row(
        "Canvas Gateway Mode",
        "[green]GATEWAY[/green]" if settings.canvas_uses_gateway else "[yellow]DIRECT[/yellow]",
        "Secrets injected by Fly.io" if settings.canvas_uses_gateway else "Local dev mode",
    )
    table.add_row(
        "Gemini Base URL",
        "[green]OK[/green]",
        f"{settings.gemini_base_url} (model: {settings.gemini_model})",
    )
    table.add_row(
        "Gemini Gateway Mode",
        "[green]GATEWAY[/green]" if settings.gemini_uses_gateway else "[yellow]DIRECT[/yellow]",
        "Secrets injected by Fly.io" if settings.gemini_uses_gateway else "Local dev mode",
    )
    table.add_row(
        "Raw Secret Env Vars",
        "[green]CLEAN (0 found)[/green]" if not exposed else "[red]EXPOSED[/red]",
        "None" if not exposed else ", ".join(exposed),
    )
    table.add_row("Workspace Path", "[green]OK[/green]", str(settings.workspace_dir))
    console.print(table)

    # Hard fail if raw secrets exist alongside Sprites Gateway URLs or under --strict-sprite
    if exposed and (strict_sprite or settings.canvas_uses_gateway or settings.gemini_uses_gateway):
        console.print(
            "[red]FAIL:[/red] Raw secret environment variables detected in Sprite/gateway mode!"
        )
        raise typer.Exit(code=1)
    if strict_sprite and not (settings.canvas_uses_gateway and settings.gemini_uses_gateway):
        console.print(
            "[red]FAIL:[/red] --strict-sprite requires both Canvas and Gemini URLs to use api.sprites.dev."
        )
        raise typer.Exit(code=1)


@app.command()
def sync() -> None:
    """Sync active Canvas courses, assignments, and announcements into local SQLite."""
    settings = Settings.from_env()
    storage = StudyStorage(settings.db_path)

    with CanvasClient(settings) as canvas:
        courses = canvas.list_active_courses()
        assignments: list[Assignment] = []
        for course in courses:
            assignments.extend(canvas.list_course_assignments(course.id, course_name=course.name))
        announcements = canvas.list_announcements([c.id for c in courses])

    storage.save_sync_snapshot(courses, assignments, announcements)
    console.print(
        f"[green]Synced[/green] {len(courses)} courses, {len(assignments)} assignments, "
        f"{len(announcements)} announcements -> {settings.db_path}"
    )


@app.command()
def triage(
    scaffold: bool = typer.Option(
        False, "--scaffold", help="Scaffold /workspace/courses/... folders with BRIEF.md."
    ),
    no_llm: bool = typer.Option(
        False, "--no-llm", help="Skip Gemini study-plan generation (deterministic ranking only)."
    ),
    limit: int = typer.Option(5, "--limit", min=1, max=25, help="Max assignments to display."),
    top_plan: int = typer.Option(
        3, "--top-plan", min=0, max=10, help="Number of top items to enrich with Gemini plans."
    ),
) -> None:
    """Rank upcoming assignments by urgency/points/grade and optionally scaffold workspaces."""
    settings = Settings.from_env()
    storage = StudyStorage(settings.db_path)
    courses = storage.get_courses()
    assignments = storage.get_assignments(include_submitted=False)

    if not assignments:
        console.print(
            "[yellow]No unsubmitted assignments in local cache.[/yellow] "
            "Run `studysprite sync` (or `studysprite demo-seed` for offline testing) first."
        )
        raise typer.Exit(code=0)

    ranked = triage_assignments(assignments, courses, limit=limit)

    if not no_llm and top_plan > 0:
        with GeminiClient(settings) as gemini:
            if gemini.is_configured():
                ranked = enrich_with_gemini_plans(ranked, gemini, top_n=top_plan)
            else:
                console.print(
                    "[dim]Gemini not configured locally; running deterministic triage only.[/dim]"
                )

    table = Table(title="StudySprite Priority Triage")
    table.add_column("#", justify="right")
    table.add_column("Urgency", style="bold")
    table.add_column("Score", justify="right")
    table.add_column("Course")
    table.add_column("Assignment")
    table.add_column("Due In")
    table.add_column("Pts", justify="right")

    for idx, item in enumerate(ranked, start=1):
        due_str = (
            f"{item.hours_until_due:.1f}h" if item.hours_until_due is not None else "—"
        )
        pts_str = (
            f"{item.assignment.points_possible:g}"
            if item.assignment.points_possible is not None
            else "—"
        )
        table.add_row(
            str(idx),
            item.urgency_label,
            f"{item.priority_score:.1f}",
            item.assignment.course_name or str(item.assignment.course_id),
            item.assignment.name,
            due_str,
            pts_str,
        )
    console.print(table)

    if scaffold:
        for item in ranked:
            folder = scaffold_assignment_workspace(settings.courses_dir, item)
            console.print(f"[green]Scaffolded:[/green] {folder}")


@app.command()
def ask(
    question: str = typer.Argument(..., help="Question about your synced courses/assignments."),
    no_llm: bool = typer.Option(
        False, "--no-llm", help="Print local SQLite FTS5 matches without calling Gemini."
    ),
) -> None:
    """Search local SQLite FTS5 course notes and answer using the Gemini Connector."""
    settings = Settings.from_env()
    storage = StudyStorage(settings.db_path)
    matches = storage.search_notes(question, limit=5)

    if not matches:
        console.print("[yellow]No matching course notes found in local cache.[/yellow]")
        raise typer.Exit(code=0)

    context_lines = [
        f"- [{m['kind']}] ({m['course_name']}) {m['title']}: {m['excerpt']}"
        for m in matches
    ]
    context_text = "\n".join(context_lines)

    if no_llm:
        console.print("[bold]Local FTS5 Matches:[/bold]")
        console.print(context_text, markup=False)
        return

    with GeminiClient(settings) as gemini:
        if not gemini.is_configured():
            console.print("[yellow]Gemini not configured; showing local FTS5 matches:[/yellow]")
            console.print(context_text, markup=False)
            return
        answer = gemini.generate_text(
            prompt=f"Context from Canvas:\n{context_text}\n\nQuestion: {question}",
            system_instruction="Answer concisely using only the Canvas context provided.",
        )
        console.print(answer)


@app.command("demo-seed")
def demo_seed() -> None:
    """Populate local SQLite with sample Canvas data for offline dry-runs ($0.00)."""
    settings = Settings.from_env()
    storage = StudyStorage(settings.db_path)
    now = datetime.now(timezone.utc)

    courses = [
        Course(id=101, name="CS 301 Distributed Systems", course_code="CS301", current_score=81.5),
        Course(id=102, name="DATA 210 Applied Statistics", course_code="DATA210", current_score=92.0),
    ]
    assignments = [
        Assignment(
            id=1001,
            course_id=101,
            course_name="CS 301 Distributed Systems",
            name="Lab 4: Raft Leader Election",
            description_text="Implement heartbeat RPCs and randomized election timeouts in Python.",
            due_at=now + timedelta(hours=18),
            points_possible=100.0,
            html_url="https://canvas.example.edu/courses/101/assignments/1001",
            submission_types=["online_upload"],
        ),
        Assignment(
            id=1002,
            course_id=102,
            course_name="DATA 210 Applied Statistics",
            name="Bayesian Regression Essay",
            description_text="Write a 1500-word analysis comparing prior sensitivity on housing data.",
            due_at=now + timedelta(hours=60),
            points_possible=50.0,
            html_url="https://canvas.example.edu/courses/102/assignments/1002",
            submission_types=["online_text_entry"],
        ),
    ]
    announcements = [
        Announcement(
            id=501,
            course_id=101,
            title="Lab 4 Late Policy Reminder",
            message_text="Late submissions lose 10% per day; office hours are Friday 2-4 PM.",
            posted_at=now - timedelta(hours=6),
        )
    ]
    storage.save_sync_snapshot(courses, assignments, announcements)
    console.print(f"[green]Seeded offline demo dataset into[/green] {settings.db_path}")


@app.command()
def mcp() -> None:
    """Start the local Canvas MCP server over stdio."""
    from studysprite.mcp_server import run_mcp_server

    run_mcp_server()


@app.command()
def web(
    host: str = typer.Option("127.0.0.1", "--host", help="Bind address (0.0.0.0 on Sprite)."),
    port: int = typer.Option(8080, "--port", help="HTTP port (Fly.io Sprite default: 8080)."),
    reload: bool | None = typer.Option(
        None,
        "--reload/--no-reload",
        help="Auto-reload on Python changes (defaults to on for 127.0.0.1).",
    ),
) -> None:
    """Start the minimalist StudySprite web interface."""
    from pathlib import Path
    import uvicorn

    use_reload = (host == "127.0.0.1") if reload is None else reload
    console.print(f"StudySprite Web running at http://{host}:{port}")
    uvicorn.run(
        "studysprite.web_app:create_app",
        factory=True,
        host=host,
        port=port,
        reload=use_reload,
        reload_dirs=[str(Path(__file__).parent)] if use_reload else None,
        log_level="info",
    )


if __name__ == "__main__":
    app()
