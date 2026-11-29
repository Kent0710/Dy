"""Typed Pydantic domain models for StudySprite."""

from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, Field


class Course(BaseModel):
    id: int
    name: str
    course_code: str = ""
    current_score: float | None = None


class Assignment(BaseModel):
    id: int
    course_id: int
    course_name: str = ""
    name: str
    description_text: str = ""
    due_at: datetime | None = None
    points_possible: float | None = None
    html_url: str = ""
    submission_types: list[str] = Field(default_factory=list)
    has_submitted: bool = False
    task_status: str = "pending"


class TodoItem(BaseModel):
    course_id: int | None = None
    assignment_id: int | None = None
    title: str
    type: str = "submitting"
    due_at: datetime | None = None
    html_url: str = ""


class Announcement(BaseModel):
    id: int
    course_id: int
    title: str
    message_text: str = ""
    posted_at: datetime | None = None
    html_url: str = ""


class TriageItem(BaseModel):
    assignment: Assignment
    course_score: float | None = None
    priority_score: float
    urgency_label: str
    hours_until_due: float | None = None
    study_plan: str | None = None
