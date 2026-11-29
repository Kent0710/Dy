"""Canvas LMS REST API client supporting Sprites Custom API Gateway."""

from __future__ import annotations

import html
import re
from datetime import datetime
from typing import Any

import httpx

from studysprite.config import Settings
from studysprite.models import Announcement, Assignment, Course, TodoItem

_TAG_RE = re.compile(r"<[^>]+>")
_WS_RE = re.compile(r"\s+")
_NEXT_LINK_RE = re.compile(r'<([^>]+)>;\s*rel="next"')


def strip_html(raw: str | None) -> str:
    """Convert Canvas HTML descriptions into clean, readable plain text."""
    if not raw:
        return ""
    unescaped = html.unescape(raw)
    # Preserve basic line breaks for block tags before stripping remaining tags
    with_breaks = re.sub(r"(?i)</?(p|div|br|li|h[1-6]|tr)[^>]*>", "\n", unescaped)
    no_tags = _TAG_RE.sub("", with_breaks)
    lines = [_WS_RE.sub(" ", line).strip() for line in no_tags.splitlines()]
    return "\n".join(line for line in lines if line)


def _parse_dt(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def _extract_next_link(link_header: str | None) -> str | None:
    if not link_header:
        return None
    match = _NEXT_LINK_RE.search(link_header)
    return match.group(1) if match else None


class CanvasClient:
    """Typed REST client for Canvas LMS `/api/v1/...` endpoints."""

    def __init__(
        self,
        settings: Settings,
        client: httpx.Client | None = None,
        timeout: float = 20.0,
    ) -> None:
        if not settings.canvas_base_url:
            raise ValueError(
                "STUDYSPRITE_CANVAS_BASE_URL is not configured. "
                "Set it to your Sprites Custom API Gateway URL or Canvas /api/v1 URL."
            )
        self.settings = settings
        headers: dict[str, str] = {"Accept": "application/json"}
        # Never attach a raw token when calling Fly.io's Sprites Gateway
        if not settings.canvas_uses_gateway and settings.canvas_dev_token:
            headers["Authorization"] = f"Bearer {settings.canvas_dev_token}"

        self._owns_client = client is None
        self._client = client or httpx.Client(
            base_url=settings.canvas_base_url,
            headers=headers,
            timeout=timeout,
            follow_redirects=True,
        )

    def close(self) -> None:
        if self._owns_client:
            self._client.close()

    def __enter__(self) -> "CanvasClient":
        return self

    def __exit__(self, *args: object) -> None:
        self.close()

    def _get_paginated(
        self,
        path: str,
        params: dict[str, Any] | list[tuple[str, Any]] | None = None,
        max_pages: int = 10,
    ) -> list[dict[str, Any]]:
        results: list[dict[str, Any]] = []
        next_url: str | None = path
        current_params = params
        pages = 0

        while next_url and pages < max_pages:
            resp = self._client.get(next_url, params=current_params)
            resp.raise_for_status()
            payload = resp.json()
            if isinstance(payload, list):
                results.extend(item for item in payload if isinstance(item, dict))
            elif isinstance(payload, dict):
                results.append(payload)
            next_url = _extract_next_link(resp.headers.get("Link"))
            current_params = None  # Subsequent Link URLs already include query params
            pages += 1

        return results

    def list_active_courses(self) -> list[Course]:
        raw_courses = self._get_paginated(
            "/courses",
            params=[
                ("enrollment_state", "active"),
                ("include[]", "total_scores"),
                ("per_page", "50"),
            ],
        )
        courses: list[Course] = []
        for item in raw_courses:
            if "id" not in item or "name" not in item:
                continue
            score: float | None = None
            for enr in item.get("enrollments") or []:
                if isinstance(enr, dict) and enr.get("computed_current_score") is not None:
                    try:
                        score = float(enr["computed_current_score"])
                        break
                    except (TypeError, ValueError):
                        pass
            courses.append(
                Course(
                    id=int(item["id"]),
                    name=str(item["name"]),
                    course_code=str(item.get("course_code") or ""),
                    current_score=score,
                )
            )
        return courses

    def get_user_todos(self) -> list[TodoItem]:
        raw_todos = self._get_paginated("/users/self/todo", params={"per_page": 50})
        todos: list[TodoItem] = []
        for item in raw_todos:
            assignment = item.get("assignment") or {}
            title = str(assignment.get("name") or item.get("context_name") or "Untitled Task")
            todos.append(
                TodoItem(
                    course_id=int(item["course_id"]) if item.get("course_id") else None,
                    assignment_id=int(assignment["id"]) if assignment.get("id") else None,
                    title=title,
                    type=str(item.get("type") or "submitting"),
                    due_at=_parse_dt(assignment.get("due_at")),
                    html_url=str(item.get("html_url") or assignment.get("html_url") or ""),
                )
            )
        return todos

    def list_course_assignments(
        self, course_id: int, course_name: str = ""
    ) -> list[Assignment]:
        raw_assignments = self._get_paginated(
            f"/courses/{course_id}/assignments",
            params=[("include[]", "submission"), ("per_page", "50")],
        )
        assignments: list[Assignment] = []
        for item in raw_assignments:
            if "id" not in item or "name" not in item:
                continue
            submission = item.get("submission") or {}
            workflow_state = str(submission.get("workflow_state") or "")
            # NOTE: Do NOT check `has_submitted_submissions` — in Canvas LMS that is a
            # course-wide flag (whether *any* student submitted), not the current user's status.
            has_submitted = bool(
                submission.get("submitted_at")
                or workflow_state in {"submitted", "graded", "pending_review"}
            )
            pts = item.get("points_possible")
            assignments.append(
                Assignment(
                    id=int(item["id"]),
                    course_id=course_id,
                    course_name=course_name,
                    name=str(item["name"]),
                    description_text=strip_html(item.get("description")),
                    due_at=_parse_dt(item.get("due_at")),
                    points_possible=float(pts) if pts is not None else None,
                    html_url=str(item.get("html_url") or ""),
                    submission_types=[str(t) for t in (item.get("submission_types") or [])],
                    has_submitted=has_submitted,
                )
            )
        return assignments

    def get_assignment(
        self, course_id: int, assignment_id: int, course_name: str = ""
    ) -> Assignment:
        resp = self._client.get(
            f"/courses/{course_id}/assignments/{assignment_id}",
            params=[("include[]", "submission")],
        )
        resp.raise_for_status()
        item = resp.json()
        submission = item.get("submission") or {}
        workflow_state = str(submission.get("workflow_state") or "")
        pts = item.get("points_possible")
        return Assignment(
            id=int(item["id"]),
            course_id=course_id,
            course_name=course_name,
            name=str(item["name"]),
            description_text=strip_html(item.get("description")),
            due_at=_parse_dt(item.get("due_at")),
            points_possible=float(pts) if pts is not None else None,
            html_url=str(item.get("html_url") or ""),
            submission_types=[str(t) for t in (item.get("submission_types") or [])],
            has_submitted=workflow_state in {"submitted", "graded", "pending_review"},
        )

    def list_announcements(self, course_ids: list[int]) -> list[Announcement]:
        if not course_ids:
            return []
        params: list[tuple[str, Any]] = [
            ("context_codes[]", f"course_{cid}") for cid in course_ids
        ]
        params.append(("per_page", "30"))
        raw = self._get_paginated("/announcements", params=params, max_pages=3)
        announcements: list[Announcement] = []
        for item in raw:
            if "id" not in item or "title" not in item:
                continue
            context_code = str(item.get("context_code") or "")
            cid = 0
            if context_code.startswith("course_"):
                try:
                    cid = int(context_code.removeprefix("course_"))
                except ValueError:
                    cid = 0
            announcements.append(
                Announcement(
                    id=int(item["id"]),
                    course_id=cid,
                    title=str(item["title"]),
                    message_text=strip_html(item.get("message")),
                    posted_at=_parse_dt(item.get("posted_at")),
                    html_url=str(item.get("html_url") or ""),
                )
            )
        return announcements

    def list_course_modules(self, course_id: int, course_name: str = "") -> list[dict[str, Any]]:
        """Fetch Canvas modules and lesson items for a course, returning [] if disabled."""
        try:
            raw_modules = self._get_paginated(
                f"/courses/{course_id}/modules",
                params={"include[]": "items", "per_page": 50},
                max_pages=4,
            )
        except Exception:
            return []

        results: list[dict[str, Any]] = []
        for mod in raw_modules:
            if "id" not in mod or "name" not in mod:
                continue
            mod_id = int(mod["id"])
            mod_name = str(mod["name"]).strip()
            items = mod.get("items") or []
            if not items:
                results.append(
                    {
                        "id": f"mod-{mod_id}",
                        "course_id": course_id,
                        "course_name": course_name,
                        "module_id": mod_id,
                        "module_name": mod_name,
                        "title": mod_name,
                        "item_type": "Module",
                        "html_url": "",
                        "page_url": "",
                        "content_text": "",
                    }
                )
                continue
            for it in items:
                it_id = it.get("id")
                title = str(it.get("title") or "").strip()
                if not it_id or not title:
                    continue
                results.append(
                    {
                        "id": f"item-{it_id}",
                        "course_id": course_id,
                        "course_name": course_name,
                        "module_id": mod_id,
                        "module_name": mod_name,
                        "title": title,
                        "item_type": str(it.get("type") or "Lesson"),
                        "html_url": str(it.get("html_url") or ""),
                        "page_url": str(it.get("page_url") or ""),
                        "content_text": "",
                    }
                )
        return results

    def get_page_body(self, course_id: int, page_url: str) -> str:
        """Fetch and strip HTML body of a Canvas wiki page lesson."""
        if not page_url:
            return ""
        try:
            resp = self._client.get(f"/courses/{course_id}/pages/{page_url}")
            if resp.status_code >= 400:
                return ""
            data = resp.json()
            if isinstance(data, dict):
                return strip_html(data.get("body"))
        except Exception:
            return ""
        return ""
