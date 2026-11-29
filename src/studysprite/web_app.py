"""Minimalist Starlette web application & JSON API for StudySprite.

Designed to run locally (`studysprite web`) or as a wake-on-request Fly.io
Sprite Service on port 8080 (`https://<sprite>-<org>.sprites.app`).
"""

from __future__ import annotations

import json
import os
import time
from pathlib import Path
from typing import Any

import anyio
from starlette.applications import Starlette
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import HTMLResponse, JSONResponse, Response, StreamingResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from studysprite.agent_tools import TOOL_DECLARATIONS, execute_agent_tool
from studysprite.canvas_client import CanvasClient
from studysprite.config import Settings, find_exposed_secret_vars
from studysprite.gemini_client import GeminiClient
from studysprite.models import Assignment, TriageItem
from studysprite.scaffolder import scaffold_assignment_workspace, slugify
from studysprite.storage import StudyStorage
from studysprite.triage import enrich_with_gemini_plans, triage_assignments

STATIC_DIR = Path(__file__).parent / "static"


def _resolve_settings(override: Settings | None) -> Settings:
    return override if override is not None else Settings.from_env()


def _check_access_key(request: Request) -> JSONResponse | None:
    expected = os.environ.get("STUDYSPRITE_WEB_ACCESS_KEY", "").strip()
    if not expected:
        return None
    provided = (
        request.headers.get("x-studysprite-key", "").strip()
        or request.cookies.get("studysprite_key", "").strip()
    )
    if provided != expected:
        return JSONResponse({"error": "Unauthorized"}, status_code=401)
    return None


def _serialize_triage_item(item: TriageItem, courses_dir: Path) -> dict[str, Any]:
    course_slug = slugify(item.assignment.course_name or f"course-{item.assignment.course_id}")
    assignment_slug = slugify(item.assignment.name)
    folder = courses_dir / course_slug / assignment_slug
    return {
        "assignment": item.assignment.model_dump(mode="json"),
        "course_score": item.course_score,
        "priority_score": item.priority_score,
        "urgency_label": item.urgency_label,
        "hours_until_due": item.hours_until_due,
        "study_plan": item.study_plan,
        "course_slug": course_slug,
        "assignment_slug": assignment_slug,
        "has_workspace": (folder / "BRIEF.md").exists(),
    }


def _safe_workspace_dir(courses_dir: Path, course_slug: str, assignment_slug: str) -> Path | None:
    base = courses_dir.resolve()
    candidate = (base / course_slug / assignment_slug).resolve()
    try:
        candidate.relative_to(base)
    except ValueError:
        return None
    return candidate


def create_app(settings_override: Settings | None = None) -> Starlette:
    """Create the StudySprite Starlette ASGI application."""

    async def index(_request: Request) -> Response:
        latest_mtime = max(
            (int(p.stat().st_mtime_ns) for p in STATIC_DIR.rglob("*") if p.is_file()),
            default=1,
        )
        html = (STATIC_DIR / "index.html").read_text(encoding="utf-8")
        for asset in (
            "/static/css/tokens.css",
            "/static/css/animations.css",
            "/static/css/components.css",
            "/static/js/app.js",
        ):
            html = html.replace(f'"{asset}"', f'"{asset}?v={latest_mtime}"')
        return HTMLResponse(html)

    async def api_status(request: Request) -> JSONResponse:
        if denied := _check_access_key(request):
            return denied
        settings = _resolve_settings(settings_override)
        storage = StudyStorage(settings.db_path)
        courses = storage.get_courses()
        assignments = storage.get_assignments(include_submitted=True)
        unsubmitted = [a for a in assignments if not a.has_submitted]
        exposed = find_exposed_secret_vars()

        return JSONResponse(
            {
                "canvas_base_url": settings.canvas_base_url,
                "canvas_gateway_mode": settings.canvas_uses_gateway,
                "gemini_base_url": settings.gemini_base_url,
                "gemini_gateway_mode": settings.gemini_uses_gateway,
                "gemini_model": settings.gemini_model,
                "workspace_dir": str(settings.workspace_dir),
                "exposed_secret_vars": exposed,
                "zero_secrets_clean": len(exposed) == 0,
                "counts": {
                    "courses": len(courses),
                    "assignments_total": len(assignments),
                    "assignments_pending": len(unsubmitted),
                },
            }
        )

    async def api_triage(request: Request) -> JSONResponse:
        if denied := _check_access_key(request):
            return denied
        settings = _resolve_settings(settings_override)
        storage = StudyStorage(settings.db_path)
        include_sub = request.query_params.get("include_submitted", "0") == "1"
        courses = storage.get_courses()
        assignments = storage.get_assignments(include_submitted=include_sub)
        ranked = triage_assignments(
            assignments, courses, limit=100, include_submitted=include_sub
        )
        return JSONResponse(
            {
                "courses": [c.model_dump() for c in courses],
                "items": [_serialize_triage_item(i, settings.courses_dir) for i in ranked],
            }
        )

    async def api_sync(request: Request) -> JSONResponse:
        if denied := _check_access_key(request):
            return denied
        settings = _resolve_settings(settings_override)
        storage = StudyStorage(settings.db_path)
        try:
            with CanvasClient(settings) as canvas:
                courses = canvas.list_active_courses()
                assignments: list[Assignment] = []
                module_items: list[dict[str, Any]] = []
                for course in courses:
                    assignments.extend(
                        canvas.list_course_assignments(course.id, course_name=course.name)
                    )
                    module_items.extend(
                        canvas.list_course_modules(course.id, course_name=course.name)
                    )
                announcements = canvas.list_announcements([c.id for c in courses])
            storage.save_sync_snapshot(courses, assignments, announcements)
            storage.save_module_items(module_items)
        except Exception as exc:
            return JSONResponse({"error": str(exc)}, status_code=502)

        return JSONResponse(
            {
                "synced": {
                    "courses": len(courses),
                    "assignments": len(assignments),
                    "announcements": len(announcements),
                    "modules": len(module_items),
                }
            }
        )

    async def api_scaffold(request: Request) -> JSONResponse:
        if denied := _check_access_key(request):
            return denied
        settings = _resolve_settings(settings_override)
        storage = StudyStorage(settings.db_path)
        assignment_id = int(request.path_params["assignment_id"])
        courses = storage.get_courses()
        assignments = storage.get_assignments(include_submitted=True)
        ranked = triage_assignments(assignments, courses, limit=200)

        target = next((i for i in ranked if i.assignment.id == assignment_id), None)
        if target is None:
            return JSONResponse({"error": "Assignment not found in local cache."}, status_code=404)

        use_llm = request.query_params.get("llm", "1") != "0"
        if use_llm:
            with GeminiClient(settings) as gemini:
                if gemini.is_configured():
                    target = enrich_with_gemini_plans([target], gemini, top_n=1)[0]

        folder = scaffold_assignment_workspace(settings.courses_dir, target)
        brief_md = (folder / "BRIEF.md").read_text(encoding="utf-8")
        notes_md = (folder / "NOTES.md").read_text(encoding="utf-8")
        serialized = _serialize_triage_item(target, settings.courses_dir)
        return JSONResponse(
            {
                "item": serialized,
                "brief_md": brief_md,
                "notes_md": notes_md,
            }
        )

    async def api_get_workspace(request: Request) -> JSONResponse:
        if denied := _check_access_key(request):
            return denied
        settings = _resolve_settings(settings_override)
        course_slug = request.path_params["course_slug"]
        assignment_slug = request.path_params["assignment_slug"]
        folder = _safe_workspace_dir(settings.courses_dir, course_slug, assignment_slug)
        if folder is None or not (folder / "BRIEF.md").exists():
            return JSONResponse({"error": "Workspace not found."}, status_code=404)

        brief_md = (folder / "BRIEF.md").read_text(encoding="utf-8")
        notes_path = folder / "NOTES.md"
        notes_md = notes_path.read_text(encoding="utf-8") if notes_path.exists() else ""
        return JSONResponse(
            {
                "course_slug": course_slug,
                "assignment_slug": assignment_slug,
                "brief_md": brief_md,
                "notes_md": notes_md,
            }
        )

    async def api_save_notes(request: Request) -> JSONResponse:
        if denied := _check_access_key(request):
            return denied
        settings = _resolve_settings(settings_override)
        course_slug = request.path_params["course_slug"]
        assignment_slug = request.path_params["assignment_slug"]
        folder = _safe_workspace_dir(settings.courses_dir, course_slug, assignment_slug)
        if folder is None or not folder.exists():
            return JSONResponse({"error": "Workspace not found."}, status_code=404)

        payload = await request.json()
        notes_md = str(payload.get("notes_md", ""))
        (folder / "NOTES.md").write_text(notes_md, encoding="utf-8")
        return JSONResponse({"saved": True, "bytes": len(notes_md.encode("utf-8"))})

    def _build_chat_prompt(
        settings: Settings, message: str, raw_history: Any
    ) -> tuple[str, list[dict[str, str]]]:
        storage = StudyStorage(settings.db_path)
        matches = storage.search_notes(message, limit=5)
        courses = storage.get_courses()
        upcoming = triage_assignments(
            storage.get_assignments(include_submitted=False), courses, limit=5
        )

        history_lines: list[str] = []
        if isinstance(raw_history, list):
            for turn in raw_history[-8:]:
                if isinstance(turn, dict) and turn.get("text"):
                    role_label = "User" if turn.get("role") == "user" else "StudySprite"
                    history_lines.append(f"{role_label}: {str(turn['text'])[:800]}")
        history_block = "\n".join(history_lines)

        context_parts: list[str] = []
        if courses:
            context_parts.append(
                "Courses: " + ", ".join(f"{c.name} (score: {c.current_score})" for c in courses)
            )
        if upcoming:
            context_parts.append(
                "Top pending assignments:\n"
                + "\n".join(
                    f"- {u.assignment.name} ({u.assignment.course_name}, {u.urgency_label}, "
                    f"pts={u.assignment.points_possible}, due={u.assignment.due_at})"
                    for u in upcoming
                )
            )
        if matches:
            context_parts.append(
                "Relevant Canvas notes:\n"
                + "\n".join(
                    f"- [{m['kind']}] ({m['course_name']}) {m['title']}: {m['excerpt']}"
                    for m in matches
                )
            )

        msg_lower = message.lower()
        want_all_context = "/context" in msg_lower
        has_mention = "@" in message
        if want_all_context or has_mention:
            mod_items = storage.get_module_items()
            if want_all_context and mod_items:
                context_parts.append(
                    "Synced Lessons & Modules (/context):\n"
                    + "\n".join(
                        f"- ({it['course_name']} / {it['module_name']}) {it['title']} [{it['item_type']}]"
                        for it in mod_items[:40]
                    )
                )
            if has_mention and mod_items:
                matched_mods = [
                    it for it in mod_items if f"@{it['title'].lower()}" in msg_lower
                ]
                if matched_mods:
                    with CanvasClient(settings) as canvas:
                        mod_lines: list[str] = []
                        for it in matched_mods[:6]:
                            body = it.get("content_text") or ""
                            if not body and it.get("page_url"):
                                body = canvas.get_page_body(int(it["course_id"]), str(it["page_url"]))
                                if body:
                                    storage.update_module_item_content(str(it["id"]), body[:4000])
                            snippet = f": {body[:1200]}" if body else ""
                            mod_lines.append(
                                f"- ({it['course_name']} / {it['module_name']}) {it['title']} [{it['item_type']}]{snippet}"
                            )
                    context_parts.append("Mentioned Lessons & Modules:\n" + "\n".join(mod_lines))

        context_text = "\n\n".join(context_parts) or "No Canvas data synced yet."
        convo_section = f"Recent Conversation:\n{history_block}\n\n" if history_block else ""
        full_prompt = (
            f"Canvas Context:\n{context_text}\n\n"
            f"{convo_section}"
            f"User Question:\n{message}"
        )
        return full_prompt, matches

    _CHAT_SYSTEM = (
        "You are StudySprite, an active, collaborative Canvas Personal Agent. "
        "You have real tools to sync Canvas, triage assignments, manage local study workspaces, "
        "read course context, save notes, and search local FTS5 notes. "
        "Behavior rules: "
        "1) Never expose internal filesystem paths (like /workspace/courses/... or BRIEF.md/draft.md/NOTES.md) "
        "unless the user explicitly asks for file paths. "
        "2) Be agentic-first and collaborative: never tell the user to go figure things out manually. "
        "Summarize what you found from Canvas, propose a concrete plan, and invite them to paste "
        "questions, readings, drafts, or rubrics right here so you can work through them together step by step. "
        "3) Write in clear, concise Markdown. Never use emojis."
    )

    async def api_set_task_status(request: Request) -> JSONResponse:
        if denied := _check_access_key(request):
            return denied
        settings = _resolve_settings(settings_override)
        storage = StudyStorage(settings.db_path)
        assignment_id = int(request.path_params["assignment_id"])
        payload = await request.json()
        status_val = str(payload.get("status", "pending"))
        ok = storage.set_task_status(assignment_id, status_val)
        if not ok:
            return JSONResponse({"error": "Assignment not found."}, status_code=404)
        return JSONResponse({"updated": True, "assignment_id": assignment_id, "status": status_val})

    async def api_modules(request: Request) -> JSONResponse:
        if denied := _check_access_key(request):
            return denied
        settings = _resolve_settings(settings_override)
        storage = StudyStorage(settings.db_path)
        return JSONResponse({"items": storage.get_module_items()})

    async def api_list_chats(request: Request) -> JSONResponse:
        if denied := _check_access_key(request):
            return denied
        settings = _resolve_settings(settings_override)
        storage = StudyStorage(settings.db_path)
        return JSONResponse({"chats": storage.list_chats()})

    async def api_get_chat(request: Request) -> JSONResponse:
        if denied := _check_access_key(request):
            return denied
        settings = _resolve_settings(settings_override)
        storage = StudyStorage(settings.db_path)
        chat_id = request.path_params["chat_id"]
        return JSONResponse({"chat_id": chat_id, "messages": storage.get_chat_messages(chat_id)})

    def _run_agent_with_tools(
        settings: Settings,
        full_prompt: str,
        on_step: Any = None,
    ) -> tuple[str, list[str]]:
        with GeminiClient(settings) as gemini:
            if not gemini.is_configured():
                return (
                    "Gemini is not configured in this environment.\n\n" + full_prompt,
                    [],
                )
            return gemini.generate_with_tools(
                prompt=full_prompt,
                tool_declarations=TOOL_DECLARATIONS,
                tool_executor=lambda name, args: execute_agent_tool(settings, name, args),
                system_instruction=_CHAT_SYSTEM,
                on_step=on_step,
            )

    async def api_chat(request: Request) -> JSONResponse:
        if denied := _check_access_key(request):
            return denied
        settings = _resolve_settings(settings_override)
        storage = StudyStorage(settings.db_path)
        payload = await request.json()
        message = str(payload.get("message", "")).strip()
        raw_history = payload.get("history") or []
        chat_id = str(payload.get("chat_id") or f"chat-{int(time.time() * 1000)}")
        if not message:
            return JSONResponse({"error": "Message cannot be empty."}, status_code=400)

        title = message[:36] + ("..." if len(message) > 36 else "")
        storage.ensure_chat(chat_id, title)
        storage.append_chat_message(chat_id, "user", message)

        full_prompt, matches = _build_chat_prompt(settings, message, raw_history)
        try:
            reply, tools_used = await anyio.to_thread.run_sync(
                _run_agent_with_tools, settings, full_prompt
            )
        except Exception as exc:
            return JSONResponse({"error": f"Gemini request failed: {exc}"}, status_code=502)

        storage.append_chat_message(chat_id, "assistant", reply)
        return JSONResponse(
            {"chat_id": chat_id, "title": title, "reply": reply, "tools_used": tools_used, "sources": matches}
        )

    async def api_chat_stream(request: Request) -> Response:
        if denied := _check_access_key(request):
            return denied
        settings = _resolve_settings(settings_override)
        storage = StudyStorage(settings.db_path)
        payload = await request.json()
        message = str(payload.get("message", "")).strip()
        raw_history = payload.get("history") or []
        chat_id = str(payload.get("chat_id") or f"chat-{int(time.time() * 1000)}")
        if not message:
            return JSONResponse({"error": "Message cannot be empty."}, status_code=400)

        title = message[:36] + ("..." if len(message) > 36 else "")
        storage.ensure_chat(chat_id, title)
        storage.append_chat_message(chat_id, "user", message)

        async def _async_event_stream():
            yield f"data: {json.dumps({'chat_id': chat_id, 'title': title})}\n\n"
            yield f"data: {json.dumps({'step': 'Checking your Canvas context'})}\n\n"

            full_prompt, _ = _build_chat_prompt(settings, message, raw_history)
            send_stream, receive_stream = anyio.create_memory_object_stream[dict[str, Any]](32)

            async def _worker() -> None:
                def _sync_emit(step_text: str) -> None:
                    anyio.from_thread.run(send_stream.send, {"step": step_text})

                try:
                    reply, tools_used = await anyio.to_thread.run_sync(
                        _run_agent_with_tools, settings, full_prompt, _sync_emit
                    )
                    await send_stream.send({"result": reply, "tools_used": tools_used})
                except Exception as exc:
                    await send_stream.send({"error": str(exc)})
                finally:
                    await send_stream.aclose()

            async with anyio.create_task_group() as tg:
                tg.start_soon(_worker)
                async with receive_stream:
                    async for item in receive_stream:
                        if "step" in item:
                            yield f"data: {json.dumps({'step': item['step']})}\n\n"
                        elif "error" in item:
                            yield f"data: {json.dumps({'error': item['error']})}\n\n"
                        elif "result" in item:
                            reply = item["result"]
                            tools_used = item["tools_used"]
                            if tools_used:
                                yield f"data: {json.dumps({'tools_used': tools_used})}\n\n"
                            storage.append_chat_message(chat_id, "assistant", reply)
                            words = reply.split(" ")
                            step = 4
                            for idx in range(0, len(words), step):
                                piece = " ".join(words[idx : idx + step])
                                if idx + step < len(words):
                                    piece += " "
                                yield f"data: {json.dumps({'chunk': piece})}\n\n"
                                await anyio.sleep(0.025)
                            yield f"data: {json.dumps({'done': True})}\n\n"

        return StreamingResponse(
            _async_event_stream(),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    routes = [
        Route("/", index, methods=["GET"]),
        Route("/api/status", api_status, methods=["GET"]),
        Route("/api/triage", api_triage, methods=["GET"]),
        Route("/api/modules", api_modules, methods=["GET"]),
        Route("/api/sync", api_sync, methods=["POST"]),
        Route("/api/scaffold/{assignment_id:int}", api_scaffold, methods=["POST"]),
        Route("/api/workspace/{course_slug}/{assignment_slug}", api_get_workspace, methods=["GET"]),
        Route(
            "/api/workspace/{course_slug}/{assignment_slug}/notes",
            api_save_notes,
            methods=["PUT"],
        ),
        Route("/api/chats", api_list_chats, methods=["GET"]),
        Route("/api/tasks/{assignment_id:int}/status", api_set_task_status, methods=["PUT"]),
        Route("/api/chats/{chat_id}", api_get_chat, methods=["GET"]),
        Route("/api/chat", api_chat, methods=["POST"]),
        Route("/api/chat/stream", api_chat_stream, methods=["POST"]),
        Mount("/static", app=StaticFiles(directory=str(STATIC_DIR)), name="static"),
    ]
    class NoCacheStaticMiddleware(BaseHTTPMiddleware):
        async def dispatch(self, request: Request, call_next):  # type: ignore[no-untyped-def]
            response = await call_next(request)
            if request.url.path == "/" or request.url.path.startswith("/static/"):
                response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
                response.headers["Pragma"] = "no-cache"
            return response

    app = Starlette(routes=routes)
    app.add_middleware(NoCacheStaticMiddleware)
    return app
