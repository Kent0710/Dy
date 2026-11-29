"""Gateway-first configuration for StudySprite.

On a Fly.io Sprite, StudySprite calls Sprites Connectors at
`https://api.sprites.dev/v1/gateway/...` with ZERO raw secrets stored in env.
Local dev tokens (`CANVAS_DEV_TOKEN`, `GEMINI_DEV_API_KEY`) are only used when
targeting non-gateway URLs during local development.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

GATEWAY_HOST_MARKER = "api.sprites.dev"
DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta"
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
FALLBACK_GEMINI_MODEL = "gemini-3.5-flash-lite"

FORBIDDEN_SPRITE_SECRET_VARS = (
    "CANVAS_TOKEN",
    "CANVAS_API_KEY",
    "CANVAS_DEV_TOKEN",
    "GEMINI_API_KEY",
    "GEMINI_DEV_API_KEY",
    "GOOGLE_API_KEY",
    "OLLAMA_API_KEY",
    "OPENAI_API_KEY",
)


@dataclass(frozen=True)
class Settings:
    canvas_base_url: str
    gemini_base_url: str
    gemini_model: str
    workspace_dir: Path
    canvas_dev_token: str | None = None
    gemini_dev_api_key: str | None = None

    @property
    def db_path(self) -> Path:
        return self.workspace_dir / "studysprite.db"

    @property
    def courses_dir(self) -> Path:
        return self.workspace_dir / "courses"

    @property
    def canvas_uses_gateway(self) -> bool:
        return GATEWAY_HOST_MARKER in self.canvas_base_url

    @property
    def gemini_uses_gateway(self) -> bool:
        return GATEWAY_HOST_MARKER in self.gemini_base_url

    @classmethod
    def from_env(cls, env: dict[str, str] | None = None) -> "Settings":
        source = os.environ if env is None else env
        canvas_url = source.get("STUDYSPRITE_CANVAS_BASE_URL", "").strip().rstrip("/")
        gemini_url = (
            source.get("STUDYSPRITE_GEMINI_BASE_URL", DEFAULT_GEMINI_BASE_URL)
            .strip()
            .rstrip("/")
        )
        gemini_model = (
            source.get("STUDYSPRITE_GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip()
            or DEFAULT_GEMINI_MODEL
        )
        workspace_raw = source.get("STUDYSPRITE_WORKSPACE_DIR", "./workspace").strip()
        workspace_dir = Path(workspace_raw or "./workspace")

        canvas_dev_token = source.get("CANVAS_DEV_TOKEN") or None
        gemini_dev_api_key = source.get("GEMINI_DEV_API_KEY") or None

        return cls(
            canvas_base_url=canvas_url,
            gemini_base_url=gemini_url,
            gemini_model=gemini_model,
            workspace_dir=workspace_dir,
            canvas_dev_token=canvas_dev_token,
            gemini_dev_api_key=gemini_dev_api_key,
        )


def find_exposed_secret_vars(env: dict[str, str] | None = None) -> list[str]:
    """Return any raw API secret env var names that are non-empty."""
    source = os.environ if env is None else env
    return [name for name in FORBIDDEN_SPRITE_SECRET_VARS if source.get(name, "").strip()]
