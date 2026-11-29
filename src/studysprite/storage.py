"""Local SQLite + FTS5 storage on the Sprite's persistent filesystem."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from studysprite.models import Announcement, Assignment, Course

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    course_code TEXT NOT NULL DEFAULT '',
    current_score REAL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY,
    course_id INTEGER NOT NULL,
    course_name TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    description_text TEXT NOT NULL DEFAULT '',
    due_at TEXT,
    points_possible REAL,
    html_url TEXT NOT NULL DEFAULT '',
    submission_types TEXT NOT NULL DEFAULT '[]',
    has_submitted INTEGER NOT NULL DEFAULT 0,
    task_status TEXT NOT NULL DEFAULT 'pending',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY,
    course_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    message_text TEXT NOT NULL DEFAULT '',
    posted_at TEXT,
    html_url TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
);

CREATE VIRTUAL TABLE IF NOT EXISTS course_fts USING fts5(
    kind,
    item_id UNINDEXED,
    course_name,
    title,
    body
);

CREATE TABLE IF NOT EXISTS chats (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_id TEXT NOT NULL,
    role TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY(chat_id) REFERENCES chats(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS module_items (
    id TEXT PRIMARY KEY,
    course_id INTEGER NOT NULL,
    course_name TEXT NOT NULL,
    module_id INTEGER NOT NULL,
    module_name TEXT NOT NULL,
    title TEXT NOT NULL,
    item_type TEXT NOT NULL,
    html_url TEXT NOT NULL,
    page_url TEXT NOT NULL,
    content_text TEXT NOT NULL
);
"""


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _parse_iso(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value)
    except ValueError:
        return None


class StudyStorage:
    """Zero-cost local SQLite + FTS5 persistence for StudySprite."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.executescript(SCHEMA_SQL)
            cols = {
                row["name"]
                for row in conn.execute("PRAGMA table_info(assignments)").fetchall()
            }
            if "task_status" not in cols:
                conn.execute(
                    "ALTER TABLE assignments ADD COLUMN task_status TEXT NOT NULL DEFAULT 'pending'"
                )

    def save_sync_snapshot(
        self,
        courses: list[Course],
        assignments: list[Assignment],
        announcements: list[Announcement],
    ) -> None:
        now = _now_iso()
        course_names = {c.id: c.name for c in courses}

        with self._connect() as conn:
            for c in courses:
                conn.execute(
                    """
                    INSERT INTO courses (id, name, course_code, current_score, updated_at)
                    VALUES (?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET
                        name=excluded.name,
                        course_code=excluded.course_code,
                        current_score=excluded.current_score,
                        updated_at=excluded.updated_at
                    """,
                    (c.id, c.name, c.course_code, c.current_score, now),
                )

            for a in assignments:
                cname = a.course_name or course_names.get(a.course_id, "")
                conn.execute(
                    """
                    INSERT INTO assignments (
                        id, course_id, course_name, name, description_text,
                        due_at, points_possible, html_url, submission_types,
                        has_submitted, updated_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET
                        course_id=excluded.course_id,
                        course_name=excluded.course_name,
                        name=excluded.name,
                        description_text=excluded.description_text,
                        due_at=excluded.due_at,
                        points_possible=excluded.points_possible,
                        html_url=excluded.html_url,
                        submission_types=excluded.submission_types,
                        has_submitted=excluded.has_submitted,
                        updated_at=excluded.updated_at
                    """,
                    (
                        a.id,
                        a.course_id,
                        cname,
                        a.name,
                        a.description_text,
                        a.due_at.isoformat() if a.due_at else None,
                        a.points_possible,
                        a.html_url,
                        json.dumps(a.submission_types),
                        1 if a.has_submitted else 0,
                        now,
                    ),
                )

            for ann in announcements:
                conn.execute(
                    """
                    INSERT INTO announcements (
                        id, course_id, title, message_text, posted_at, html_url, updated_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET
                        course_id=excluded.course_id,
                        title=excluded.title,
                        message_text=excluded.message_text,
                        posted_at=excluded.posted_at,
                        html_url=excluded.html_url,
                        updated_at=excluded.updated_at
                    """,
                    (
                        ann.id,
                        ann.course_id,
                        ann.title,
                        ann.message_text,
                        ann.posted_at.isoformat() if ann.posted_at else None,
                        ann.html_url,
                        now,
                    ),
                )

            # Rebuild FTS5 index cleanly so updates never duplicate rows
            conn.execute("DELETE FROM course_fts")
            for a in assignments:
                cname = a.course_name or course_names.get(a.course_id, "")
                conn.execute(
                    "INSERT INTO course_fts (kind, item_id, course_name, title, body) VALUES (?, ?, ?, ?, ?)",
                    ("assignment", str(a.id), cname, a.name, a.description_text),
                )
            for ann in announcements:
                cname = course_names.get(ann.course_id, "")
                conn.execute(
                    "INSERT INTO course_fts (kind, item_id, course_name, title, body) VALUES (?, ?, ?, ?, ?)",
                    ("announcement", str(ann.id), cname, ann.title, ann.message_text),
                )

    def get_courses(self) -> list[Course]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM courses ORDER BY name").fetchall()
        return [
            Course(
                id=row["id"],
                name=row["name"],
                course_code=row["course_code"],
                current_score=row["current_score"],
            )
            for row in rows
        ]

    def save_module_items(self, items: list[dict[str, Any]]) -> None:
        with self._connect() as conn:
            conn.execute("DELETE FROM module_items")
            for it in items:
                conn.execute(
                    """
                    INSERT INTO module_items (
                        id, course_id, course_name, module_id, module_name,
                        title, item_type, html_url, page_url, content_text
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET
                        course_id=excluded.course_id,
                        course_name=excluded.course_name,
                        module_id=excluded.module_id,
                        module_name=excluded.module_name,
                        title=excluded.title,
                        item_type=excluded.item_type,
                        html_url=excluded.html_url,
                        page_url=excluded.page_url
                    """,
                    (
                        str(it["id"]),
                        int(it["course_id"]),
                        str(it.get("course_name") or ""),
                        int(it["module_id"]),
                        str(it.get("module_name") or ""),
                        str(it["title"]),
                        str(it.get("item_type") or "Lesson"),
                        str(it.get("html_url") or ""),
                        str(it.get("page_url") or ""),
                        str(it.get("content_text") or ""),
                    ),
                )

    def get_module_items(self, course_id: int | None = None) -> list[dict[str, Any]]:
        with self._connect() as conn:
            if course_id is not None:
                rows = conn.execute(
                    "SELECT * FROM module_items WHERE course_id = ? ORDER BY module_id, id",
                    (course_id,),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM module_items ORDER BY course_name, module_id, id"
                ).fetchall()
        return [dict(r) for r in rows]

    def update_module_item_content(self, item_id: str, content_text: str) -> None:
        with self._connect() as conn:
            conn.execute(
                "UPDATE module_items SET content_text = ? WHERE id = ?",
                (content_text, item_id),
            )

    def get_assignments(self, include_submitted: bool = False) -> list[Assignment]:
        query = "SELECT * FROM assignments"
        if not include_submitted:
            query += " WHERE has_submitted = 0"
        query += " ORDER BY CASE WHEN due_at IS NULL THEN 1 ELSE 0 END, due_at ASC"
        with self._connect() as conn:
            rows = conn.execute(query).fetchall()
        return [
            Assignment(
                id=row["id"],
                course_id=row["course_id"],
                course_name=row["course_name"],
                name=row["name"],
                description_text=row["description_text"],
                due_at=_parse_iso(row["due_at"]),
                points_possible=row["points_possible"],
                html_url=row["html_url"],
                submission_types=json.loads(row["submission_types"] or "[]"),
                has_submitted=bool(row["has_submitted"]),
                task_status=str(row["task_status"] or ("done" if row["has_submitted"] else "pending")),
            )
            for row in rows
        ]

    def set_task_status(self, assignment_id: int, status: str) -> bool:
        allowed = {"pending", "in_progress", "done"}
        clean = status if status in allowed else "pending"
        with self._connect() as conn:
            cur = conn.execute(
                "UPDATE assignments SET task_status = ?, updated_at = ? WHERE id = ?",
                (clean, _now_iso(), assignment_id),
            )
        return cur.rowcount > 0

    def search_notes(self, query: str, limit: int = 5) -> list[dict[str, str]]:
        cleaned = " ".join(token for token in query.replace('"', "").split() if token)
        if not cleaned:
            return []
        fts_query = " OR ".join(f'"{tok}"' for tok in cleaned.split())
        try:
            with self._connect() as conn:
                rows = conn.execute(
                    """
                    SELECT kind, item_id, course_name, title,
                           snippet(course_fts, 4, '[', ']', '...', 24) AS excerpt
                    FROM course_fts
                    WHERE course_fts MATCH ?
                    ORDER BY rank
                    LIMIT ?
                    """,
                    (fts_query, limit),
                ).fetchall()
            return [dict(row) for row in rows]
        except sqlite3.OperationalError:
            return []

    def ensure_chat(self, chat_id: str, title: str) -> None:
        now = _now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO chats (id, title, created_at, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at
                """,
                (chat_id, title, now, now),
            )

    def append_chat_message(self, chat_id: str, role: str, text: str) -> None:
        now = _now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO chat_messages (chat_id, role, text, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (chat_id, role, text, now),
            )
            conn.execute(
                "UPDATE chats SET updated_at = ? WHERE id = ?",
                (now, chat_id),
            )

    def list_chats(self, limit: int = 30) -> list[dict[str, str]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, title, created_at, updated_at FROM chats ORDER BY updated_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [dict(row) for row in rows]

    def get_chat_messages(self, chat_id: str) -> list[dict[str, str]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT role, text, created_at FROM chat_messages WHERE chat_id = ? ORDER BY id ASC",
                (chat_id,),
            ).fetchall()
        return [dict(row) for row in rows]
