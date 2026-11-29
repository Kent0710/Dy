# StudySprite — Personal Canvas LMS Agent on Fly.io Sprites

Built for **Fly.io Hacksgiving 2026** (Nov 23–29, 2026).

**StudySprite** is a chat-first personal academic agent that lives on a **Fly.io Sprite** (hardware-isolated Linux microVM), connects to **Canvas LMS** and **Google Gemini (`gemma-4-31b-it`)** exclusively through **Sprites Connectors** (`https://api.sprites.dev/v1/gateway/...`), persists conversations and course indexes in local **SQLite + FTS5**, and executes real actions on the Sprite's disk (triage, `/workspace/courses/.../BRIEF.md` scaffolding, and `NOTES.md` updates) — with **zero API keys stored inside the Sprite**.

---

## Highlights

- **Zero-Secret Gateway Architecture:** Both Canvas PAT and Google Gemini API keys live only in Fly.io organization-level **Sprites Connectors**. `studysprite doctor --strict-sprite` verifies zero raw secrets exist in the Sprite environment.
- **Chat-First Minimalist Web UI (`studysprite web`):**
  - Real-time SSE streaming with a live agent flow outline (*Searching local Canvas context → Reasoning → Running tools → Drafting response*).
  - Interactive **3D WebGL mascot** (vendored Three.js, renders on the browser GPU at \$0.00 Sprite CPU cost) + Dark/Light mode.
  - Cross-device **SQLite chat persistence** (`/workspace/studysprite.db`) via wake-on-request Sprite Service (`https://<sprite>-<org>.sprites.app`).
- **Gemini Function Calling Tools (`agent_tools.py`):** `sync_canvas`, `triage_upcoming`, `scaffold_workspace`, `read_workspace`, `append_note`, and `search_notes`.
- **CLI & MCP Server:** Full `studysprite` CLI (`doctor`, `sync`, `triage`, `ask`, `web`, `mcp`) plus a `mcp>=2` stdio server for Sprite coding agents.

---

## Quick Start (Local Offline Dry-Run — \$0.00)

```bash
uv sync
uv run pytest -v

# Seed sample courses and start the chat-first web UI
uv run studysprite demo-seed
uv run studysprite web
```

---

## Deploying to a Fly.io Sprite (Zero Secrets Inside the Sprite)

1. **Install & log in to `sprite` CLI:**
   ```bash
   curl -fsSL https://sprites.dev/install.sh | bash
   sprite login
   sprite create studysprite
   sprite use studysprite
   ```
2. **Add 2 Sprites Connectors** in your Fly.io Dashboard (**Sprites → Connectors**) and grant `studysprite` access:
   - **Custom API Connector** → Base URL: `https://<your-school>.instructure.com`, Header: `Authorization: Bearer <your_canvas_pat>`
   - **Google Gemini Connector** → Your Google Gemini API key
3. **Deploy with zero raw secrets:**
   ```bash
   chmod +x scripts/deploy-sprite.sh
   SPRITE_NAME=studysprite \
   CANVAS_GATEWAY_URL="https://api.sprites.dev/v1/gateway/custom/<canvas_conn_id>/api/v1" \
   GEMINI_GATEWAY_URL="https://api.sprites.dev/v1/gateway/gemini/<gemini_conn_id>/v1beta" \
   ./scripts/deploy-sprite.sh
   ```
4. **Open your wake-on-request Sprite URL** (`sprite url -s studysprite`) from any phone or laptop.

---

## License
MIT — see [LICENSE](./LICENSE).
