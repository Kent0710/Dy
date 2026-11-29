# Dy

Dy is a personal Canvas LMS assistant built for Fly.io Hacksgiving 2026. The agent runs on a Fly.io Sprite and stores zero secret keys inside the server. It connects to Canvas LMS and Google Gemini through Fly.io Sprites Connectors.

## How It Works

The application runs inside one Fly.io Sprite that sleeps automatically when idle. All requests to Canvas LMS and Gemini pass through the Fly.io Sprites gateway. The gateway attaches access tokens outside the server so no raw keys stay on disk.

Dy indexes courses, announcements, and assignments in a local SQLite database for fast search. Users can view courses, sort tasks by due date, drag items across status columns, or chat with the agent. The agent also creates structured workspace folders and briefing notes for each assignment.

## Quick Start

Install dependencies and run the test suite locally.

```bash
uv sync
uv run pytest -v
```

Seed sample offline data or start the local web server.

```bash
uv run studysprite demo-seed
uv run studysprite web --port 8089
```

## Live Canvas Testing

Set temporary environment variables in the shell before running live commands. Never commit real tokens to the repository.

```bash
export STUDYSPRITE_CANVAS_BASE_URL="https://<your-school>.instructure.com/api/v1"
export STUDYSPRITE_GEMINI_BASE_URL="https://generativelanguage.googleapis.com/v1beta"
export CANVAS_DEV_TOKEN="<your_canvas_token>"
export GEMINI_DEV_API_KEY="<your_gemini_api_key>"

uv run studysprite sync
uv run studysprite web --port 8089
```

## Deploy to a Fly.io Sprite

Create one Sprite and configure two Sprites Connectors in the Fly.io dashboard: one Custom API Connector for Canvas LMS and one Google Gemini Connector. Deploy the application without storing raw secrets inside the Sprite.

```bash
sprite create studysprite
sprite use studysprite

chmod +x scripts/deploy-sprite.sh
SPRITE_NAME=studysprite \
CANVAS_GATEWAY_URL="https://api.sprites.dev/v1/gateway/custom/<canvas_conn_id>/api/v1" \
GEMINI_GATEWAY_URL="https://api.sprites.dev/v1/gateway/gemini/<gemini_conn_id>/v1beta" \
./scripts/deploy-sprite.sh
```

Run live verification on the Sprite.

```bash
sprite exec -s studysprite -- sh -c 'source /app/sprite-env.sh && studysprite doctor --strict-sprite'
sprite exec -s studysprite -- sh -c 'source /app/sprite-env.sh && studysprite sync && studysprite triage --scaffold'
sprite checkpoint -s studysprite -c "v1 working end-to-end"
```

Destroy temporary Sprites after judging to keep hosting costs at zero.

```bash
sprite destroy -s studysprite
```
