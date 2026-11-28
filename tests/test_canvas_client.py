"""Unit tests for CanvasClient (pagination, HTML cleanup, gateway zero-secret headers)."""

from __future__ import annotations

import httpx
import respx

from studysprite.canvas_client import CanvasClient, strip_html
from studysprite.config import Settings


def test_strip_html_cleans_tags_and_entities() -> None:
    raw = "<p>Hello &amp; welcome!</p><ul><li>Item 1</li><li>Item 2</li></ul>"
    assert strip_html(raw) == "Hello & welcome!\nItem 1\nItem 2"


@respx.mock
def test_gateway_mode_sends_no_authorization_header(tmp_path) -> None:
    settings = Settings(
        canvas_base_url="https://api.sprites.dev/v1/gateway/custom/conn-123/api/v1",
        gemini_base_url="https://api.sprites.dev/v1/gateway/gemini/gem-123/v1beta",
        gemini_model="gemini-3.8-flash",
        workspace_dir=tmp_path,
        canvas_dev_token="should-never-be-sent-to-gateway",
    )
    route = respx.get(
        "https://api.sprites.dev/v1/gateway/custom/conn-123/api/v1/courses"
    ).mock(
        return_value=httpx.Response(
            200,
            json=[
                {
                    "id": 10,
                    "name": "CS 101",
                    "course_code": "CS101",
                    "enrollments": [{"computed_current_score": 88.5}],
                }
            ],
        )
    )

    with CanvasClient(settings) as client:
        courses = client.list_active_courses()

    assert len(courses) == 1
    assert courses[0].name == "CS 101"
    assert courses[0].current_score == 88.5
    assert "authorization" not in route.calls.last.request.headers


@respx.mock
def test_direct_dev_mode_sends_bearer_token_and_follows_pagination(tmp_path) -> None:
    settings = Settings(
        canvas_base_url="https://school.instructure.com/api/v1",
        gemini_base_url="https://generativelanguage.googleapis.com/v1beta",
        gemini_model="gemini-3.8-flash",
        workspace_dir=tmp_path,
        canvas_dev_token="dev-pat-xyz",
    )
    page1 = respx.get(
        "https://school.instructure.com/api/v1/courses/10/assignments",
        params={"include[]": "submission", "per_page": "50"},
    ).mock(
        return_value=httpx.Response(
            200,
            headers={
                "Link": '<https://school.instructure.com/api/v1/courses/10/assignments?page=2>; rel="next"'
            },
            json=[
                {
                    "id": 1,
                    "name": "HW 1",
                    "description": "<p>Solve problem 1</p>",
                    "points_possible": 20,
                    "due_at": "2026-11-30T23:59:00Z",
                    "submission": {"workflow_state": "unsubmitted"},
                }
            ],
        )
    )
    respx.get(
        "https://school.instructure.com/api/v1/courses/10/assignments",
        params={"page": "2"},
    ).mock(
        return_value=httpx.Response(
            200,
            json=[
                {
                    "id": 2,
                    "name": "HW 2",
                    "description": "<p>Already done</p>",
                    "points_possible": 30,
                    "submission": {"workflow_state": "submitted"},
                }
            ],
        )
    )

    with CanvasClient(settings) as client:
        assignments = client.list_course_assignments(10, course_name="CS 101")

    assert page1.calls.last.request.headers["authorization"] == "Bearer dev-pat-xyz"
    assert [a.id for a in assignments] == [1, 2]
    assert assignments[0].description_text == "Solve problem 1"
    assert assignments[0].has_submitted is False
    assert assignments[1].has_submitted is True
