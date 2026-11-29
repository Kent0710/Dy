"""Deterministic assignment triage engine + Gemini study planner."""

from __future__ import annotations

from datetime import datetime, timezone

from studysprite.gemini_client import GeminiClient
from studysprite.models import Assignment, Course, TriageItem


def score_assignment(
    assignment: Assignment,
    course_score: float | None = None,
    now: datetime | None = None,
) -> tuple[float, str, float | None]:
    """Compute a deterministic priority score (higher = more urgent)."""
    ref_now = now or datetime.now(timezone.utc)
    hours_until_due: float | None = None

    if assignment.due_at is not None:
        due = (
            assignment.due_at
            if assignment.due_at.tzinfo is not None
            else assignment.due_at.replace(tzinfo=timezone.utc)
        )
        hours_until_due = (due - ref_now).total_seconds() / 3600.0

    # 1. Time urgency component (0..70)
    if hours_until_due is None:
        time_score = 10.0
        urgency = "NO DUE DATE"
    elif hours_until_due < -2160:
        # >90 days overdue (e.g. old unclosed library/orientation courses)
        time_score = 5.0
        urgency = "STALE OVERDUE"
    elif hours_until_due < 0:
        time_score = 70.0
        urgency = "OVERDUE"
    elif hours_until_due <= 24:
        time_score = 62.0
        urgency = "CRITICAL (<24h)"
    elif hours_until_due <= 72:
        time_score = 48.0
        urgency = "HIGH (<3d)"
    elif hours_until_due <= 168:
        time_score = 32.0
        urgency = "MEDIUM (<7d)"
    else:
        time_score = 15.0
        urgency = "UPCOMING"

    # 2. Point weight component (0..20)
    pts = assignment.points_possible or 0.0
    points_score = min(20.0, pts / 5.0)

    # 3. Course grade boost (0..10): boost classes with lower current scores
    grade_boost = 0.0
    if course_score is not None and course_score < 85.0:
        grade_boost = min(10.0, (85.0 - course_score) * 0.4)

    total = round(time_score + points_score + grade_boost, 2)
    return total, urgency, round(hours_until_due, 1) if hours_until_due is not None else None


def triage_assignments(
    assignments: list[Assignment],
    courses: list[Course],
    now: datetime | None = None,
    limit: int = 10,
    include_submitted: bool = False,
) -> list[TriageItem]:
    """Rank assignments by priority score descending."""
    score_by_course = {c.id: c.current_score for c in courses}
    name_by_course = {c.id: c.name for c in courses}

    items: list[TriageItem] = []
    for assignment in assignments:
        if assignment.has_submitted and not include_submitted:
            continue
        if not assignment.course_name and assignment.course_id in name_by_course:
            assignment = assignment.model_copy(
                update={"course_name": name_by_course[assignment.course_id]}
            )
        c_score = score_by_course.get(assignment.course_id)
        priority, urgency, hours = score_assignment(assignment, c_score, now=now)
        if assignment.has_submitted:
            urgency = "SUBMITTED"
            priority = 0.0
        items.append(
            TriageItem(
                assignment=assignment,
                course_score=c_score,
                priority_score=priority,
                urgency_label=urgency,
                hours_until_due=hours,
            )
        )

    items.sort(key=lambda i: (-i.priority_score, i.hours_until_due or 1e9))
    return items[:limit]


def enrich_with_gemini_plans(
    items: list[TriageItem],
    gemini: GeminiClient,
    top_n: int = 3,
) -> list[TriageItem]:
    """Generate concise rubric & step-by-step study plans for the top N urgent items."""
    enriched: list[TriageItem] = []
    system_prompt = (
        "You are StudySprite, an academic executive assistant. "
        "Create concise, actionable Markdown study plans and deliverable checklists. "
        "Do not write full graded homework answers; focus on planning, structure, and milestones. "
        "Never use emojis."
    )

    for idx, item in enumerate(items):
        if idx >= top_n:
            enriched.append(item)
            continue

        prompt = (
            f"Course: {item.assignment.course_name or item.assignment.course_id}\n"
            f"Assignment: {item.assignment.name}\n"
            f"Due: {item.assignment.due_at.isoformat() if item.assignment.due_at else 'Unspecified'}\n"
            f"Points: {item.assignment.points_possible or 'Unspecified'}\n"
            f"Description:\n{item.assignment.description_text[:2500] or '(No description provided)'}\n\n"
            "Provide:\n"
            "1. Key Deliverables (bullet list)\n"
            "2. Suggested Action Checklist (3-5 checkboxes)\n"
            "3. Realistic Time Estimate"
        )
        try:
            plan = gemini.generate_text(prompt=prompt, system_instruction=system_prompt)
        except Exception as exc:  # pragma: no cover - defensive fallback
            plan = f"*(Gemini study plan unavailable: {exc})*"

        enriched.append(item.model_copy(update={"study_plan": plan or None}))
    return enriched
