"""CLI and security-guardrail tests (doctor secret detection + offline demo workflow)."""

from __future__ import annotations

from typer.testing import CliRunner

from studysprite.cli import app

runner = CliRunner()


def test_doctor_fails_when_raw_secret_present_in_gateway_mode(monkeypatch, tmp_path) -> None:
    monkeypatch.setenv(
        "STUDYSPRITE_CANVAS_BASE_URL",
        "https://api.sprites.dev/v1/gateway/custom/conn-1/api/v1",
    )
    monkeypatch.setenv(
        "STUDYSPRITE_GEMINI_BASE_URL",
        "https://api.sprites.dev/v1/gateway/gemini/gem-1/v1beta",
    )
    monkeypatch.setenv("STUDYSPRITE_WORKSPACE_DIR", str(tmp_path))
    monkeypatch.setenv("CANVAS_TOKEN", "leaked-secret")

    result = runner.invoke(app, ["doctor"])
    assert result.exit_code == 1
    assert "FAIL" in result.output


def test_doctor_passes_strict_sprite_mode_with_zero_secrets(monkeypatch, tmp_path) -> None:
    for var in (
        "CANVAS_TOKEN",
        "CANVAS_API_KEY",
        "CANVAS_DEV_TOKEN",
        "GEMINI_API_KEY",
        "GEMINI_DEV_API_KEY",
        "GOOGLE_API_KEY",
        "OLLAMA_API_KEY",
        "OPENAI_API_KEY",
    ):
        monkeypatch.delenv(var, raising=False)

    monkeypatch.setenv(
        "STUDYSPRITE_CANVAS_BASE_URL",
        "https://api.sprites.dev/v1/gateway/custom/conn-1/api/v1",
    )
    monkeypatch.setenv(
        "STUDYSPRITE_GEMINI_BASE_URL",
        "https://api.sprites.dev/v1/gateway/gemini/gem-1/v1beta",
    )
    monkeypatch.setenv("STUDYSPRITE_WORKSPACE_DIR", str(tmp_path))

    result = runner.invoke(app, ["doctor", "--strict-sprite"])
    assert result.exit_code == 0
    assert "CLEAN" in result.output


def test_offline_demo_seed_triage_scaffold_and_ask(monkeypatch, tmp_path) -> None:
    monkeypatch.setenv("STUDYSPRITE_WORKSPACE_DIR", str(tmp_path))

    seed_res = runner.invoke(app, ["demo-seed"])
    assert seed_res.exit_code == 0

    triage_res = runner.invoke(app, ["triage", "--scaffold", "--no-llm"])
    assert triage_res.exit_code == 0
    assert "Raft" in triage_res.output
    brief_path = (
        tmp_path
        / "courses"
        / "cs-301-distributed-systems"
        / "lab-4-raft-leader-election"
        / "BRIEF.md"
    )
    assert brief_path.exists()
    assert "Lab 4: Raft Leader Election" in brief_path.read_text(encoding="utf-8")

    ask_res = runner.invoke(app, ["ask", "late policy", "--no-llm"])
    assert ask_res.exit_code == 0
    assert "10%" in ask_res.output
