"""Idempotent workspace scaffolder for the Sprite's persistent Linux filesystem."""

from __future__ import annotations

import re
from pathlib import Path

from studysprite.models import TriageItem

_SLUG_RE = re.compile(r"[^a-z0-9]+")
_CODE_KEYWORDS = ("python", "code", "lab", "script", "program", "github", "algorithm", "api")


def slugify(text: str) -> str:
    slug = _SLUG_RE.sub("-", text.lower()).strip("-")
    return slug[:64] or "untitled"


def _looks_like_coding_assignment(item: TriageItem) -> bool:
    haystack = f"{item.assignment.name} {item.assignment.description_text}".lower()
    return any(kw in haystack for kw in _CODE_KEYWORDS)


def scaffold_assignment_workspace(courses_dir: Path, item: TriageItem) -> Path:
    """Create `<courses_dir>/<course-slug>/<assignment-slug>/` with BRIEF.md + NOTES.md.

    - `BRIEF.md` is regenerated cleanly with the latest Canvas metadata & study plan.
    - `NOTES.md` and starter files are NEVER overwritten if they already exist.
    """
    course_slug = slugify(item.assignment.course_name or f"course-{item.assignment.course_id}")
    assignment_slug = slugify(item.assignment.name)
    target_dir = courses_dir / course_slug / assignment_slug
    target_dir.mkdir(parents=True, exist_ok=True)

    due_str = item.assignment.due_at.isoformat() if item.assignment.due_at else "No due date"
    pts_str = (
        f"{item.assignment.points_possible:g}"
        if item.assignment.points_possible is not None
        else "Unspecified"
    )
    study_plan_block = (
        item.study_plan
        if item.study_plan
        else "- [ ] Review assignment prompt and rubric\n- [ ] Outline deliverables\n- [ ] Complete draft and verify requirements"
    )

    brief_content = (
        f"# {item.assignment.name}\n\n"
        f"- **Course:** {item.assignment.course_name or item.assignment.course_id}\n"
        f"- **Priority:** `{item.urgency_label}` (Score: `{item.priority_score}`)\n"
        f"- **Due:** `{due_str}`\n"
        f"- **Points:** `{pts_str}`\n"
        f"- **Canvas URL:** {item.assignment.html_url or 'N/A'}\n\n"
        f"---\n\n"
        f"## Canvas Prompt\n\n"
        f"{item.assignment.description_text or '*(No description provided on Canvas.)*'}\n\n"
        f"---\n\n"
        f"## StudySprite Action Plan\n\n"
        f"{study_plan_block}\n"
    )
    (target_dir / "BRIEF.md").write_text(brief_content, encoding="utf-8")

    notes_path = target_dir / "NOTES.md"
    if not notes_path.exists():
        notes_path.write_text(
            f"# Working Notes — {item.assignment.name}\n\n"
            "Capture your ideas, questions for office hours, and progress here.\n",
            encoding="utf-8",
        )

    if _looks_like_coding_assignment(item):
        starter = target_dir / "main.py"
        if not starter.exists():
            starter.write_text(
                f'"""Starter workspace for {item.assignment.name}."""\n\n\n'
                "def main() -> None:\n"
                f'    print("Working on: {item.assignment.name}")\n\n\n'
                'if __name__ == "__main__":\n'
                "    main()\n",
                encoding="utf-8",
            )
    else:
        draft = target_dir / "draft.md"
        if not draft.exists():
            draft.write_text(
                f"# Draft — {item.assignment.name}\n\n## Outline\n\n1. Introduction\n2. Main Points\n3. Conclusion\n",
                encoding="utf-8",
            )

    return target_dir
