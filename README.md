# StudySprite — Personal Canvas LMS Agent on Fly.io Sprites

Built for **Fly.io Hacksgiving 2026** (Nov 23–29, 2026).

**StudySprite** is a personal academic agent that lives on a **Fly.io Sprite** (hardware-isolated Linux microVM), connects to **Canvas LMS** and **Google Gemini** exclusively through **Sprites Connectors** (`https://api.sprites.dev/v1/gateway/...`), indexes your courses in local **SQLite FTS5**, prioritizes upcoming assignments, and scaffolds idempotent `/workspace/courses/<course>/<assignment>/BRIEF.md` folders directly on disk—with **zero API keys stored inside the Sprite**.

---

## Architecture

```text
You / Pre-installed Sprite Agent (Claude Code, Gemini CLI, Codex, Antigravity)
        │
        ▼
┌──────────────────────────────────────────────────────────┐
│  Fly.io Sprite: studysprite (Auto-sleeps when idle = $0) │
│                                                          │
│  • studysprite CLI (doctor / sync / triage / ask / mcp)  │
│  • Local FastMCP Server (5 Canvas tools over stdio)      │
│  • SQLite + FTS5 local course index (/workspace)         │
│  • Idempotent scaffolder (/workspace/courses/.../BRIEF)  │
└──────────────┬───────────────────────────┬───────────────┘
               │ (zero secrets in env)     │ (zero secrets in env)
               ▼                           ▼
   Sprites Custom API Gateway     Sprites Gemini Gateway
   (injects Canvas PAT)           (injects Gemini API key)
               │                           │
               ▼                           ▼
      Canvas LMS REST API          Google Gemini API
```

---

## Quick Start (Local Offline Dry-Run — \$0.00)

```bash
uv sync
uv run pytest -v

# Seed a sample offline dataset and run full triage + workspace scaffolding:
uv run studysprite demo-seed
uv run studysprite triage --scaffold --no-llm
uv run studysprite ask "late policy" --no-llm
```

---

## Local Live Testing (Ephemeral Shell Vars Only)

Never commit real tokens. Pass them ephemerally in your shell to test directly against your Canvas account and Gemini before deploying to Fly.io:

```bash
export STUDYSPRITE_CANVAS_BASE_URL="https://<your-school>.instructure.com/api/v1"
export STUDYSPRITE_GEMINI_BASE_URL="https://generativelanguage.googleapis.com/v1beta"
export STUDYSPRITE_GEMINI_MODEL="gemini-3.8-flash"
export CANVAS_DEV_TOKEN="<your_canvas_personal_access_token>"
export GEMINI_DEV_API_KEY="<your_google_gemini_api_key>"

uv run studysprite sync
uv run studysprite triage --scaffold
uv run studysprite ask "What is due soonest?"
```

---

## Deploying to a Fly.io Sprite (Zero Secrets Inside the Sprite)

1. **Create 1 Sprite** on Fly.io:
   ```bash
   sprite create studysprite
   sprite use studysprite
   ```
2. **Add 2 Sprites Connectors** in your Fly.io Dashboard and grant `studysprite` access:
   - **Custom API Connector** → Base URL: `https://<your-school>.instructure.com`, Header: `Authorization: Bearer <your_canvas_pat>`
   - **Google Gemini Connector** → Your Google Gemini API key
3. **Deploy with zero raw secrets**:
   ```bash
   chmod +x scripts/deploy-sprite.sh
   SPRITE_NAME=studysprite \
   CANVAS_GATEWAY_URL="https://api.sprites.dev/v1/gateway/custom/<canvas_conn_id>/api/v1" \
   GEMINI_GATEWAY_URL="https://api.sprites.dev/v1/gateway/gemini/<gemini_conn_id>/v1beta" \
   ./scripts/deploy-sprite.sh
   ```
4. **Run live on the Sprite**:
   ```bash
   sprite exec -s studysprite -- sh -c 'source /app/sprite-env.sh && studysprite doctor --strict-sprite'
   sprite exec -s studysprite -- sh -c 'source /app/sprite-env.sh && studysprite sync && studysprite triage --scaffold'
   sprite checkpoint -s studysprite -c "v1 working end-to-end"
   ```

---

## MCP Server (For Pre-Installed Sprite Agents)

Start the stdio MCP server inside the Sprite so Claude Code, Gemini CLI, Codex, or Antigravity can query Canvas directly:
```bash
studysprite mcp
```
Exposed tools: `canvas_list_courses`, `canvas_get_todos`, `canvas_triage_upcoming`, `canvas_scaffold_assignment`, `canvas_search_local_notes`.

---

## \$0.00 Fly.io Cost Hygiene
- Keep **1 Sprite** (`studysprite`); never run 24/7 busy-wait loops so Fly.io auto-sleeps it when idle.
- After judging (Dec 1, 2026), clean up with `sprite destroy -s studysprite`.
