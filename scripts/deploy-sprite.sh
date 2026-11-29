#!/usr/bin/env bash
# Helper script to deploy StudySprite to a Fly.io Sprite with ZERO secrets stored in the Sprite.
#
# Usage:
#   SPRITE_NAME=studysprite \
#   CANVAS_GATEWAY_URL="https://api.sprites.dev/v1/gateway/custom/<conn_id>/api/v1" \
#   GEMINI_GATEWAY_URL="https://api.sprites.dev/v1/gateway/gemini/<conn_id>/v1beta" \
#   ./scripts/deploy-sprite.sh

set -euo pipefail

SPRITE_NAME="${SPRITE_NAME:-studysprite}"
CANVAS_GATEWAY_URL="${CANVAS_GATEWAY_URL:?Set CANVAS_GATEWAY_URL to your Sprites Custom API Gateway URL}"
GEMINI_GATEWAY_URL="${GEMINI_GATEWAY_URL:?Set GEMINI_GATEWAY_URL to your Sprites Gemini Gateway URL}"
GEMINI_MODEL="${GEMINI_MODEL:-gemini-3.5-flash-lite}"

echo "==> Checking sprite CLI..."
command -v sprite >/dev/null 2>&1 || { echo "Install sprite CLI first."; exit 1; }

echo "==> Packaging code/ (excluding .git, .venv, workspace, .env)..."
tar -czf /tmp/studysprite-src.tar.gz \
  --exclude='.git' \
  --exclude='.venv' \
  --exclude='workspace' \
  --exclude='.env' \
  --exclude='__pycache__' \
  -C "$(dirname "$0")/.." .

echo "==> Copying archive into Sprite '${SPRITE_NAME}' and installing..."
sprite exec -s "${SPRITE_NAME}" -- mkdir -p /app /workspace
sprite exec -s "${SPRITE_NAME}" -- sh -c 'cat > /tmp/studysprite-src.tar.gz' < /tmp/studysprite-src.tar.gz
sprite exec -s "${SPRITE_NAME}" -- tar -xzf /tmp/studysprite-src.tar.gz -C /app
sprite exec -s "${SPRITE_NAME}" -- sh -c 'cd /app && (command -v uv >/dev/null 2>&1 && uv pip install --system . || pip install .)'
rm -f /tmp/studysprite-src.tar.gz

echo "==> Writing non-secret gateway config to /app/sprite-env.sh..."
sprite exec -s "${SPRITE_NAME}" -- sh -c "cat <<'EOF' > /app/sprite-env.sh
export PATH='/.sprite/languages/python/pyenv/shims:/.sprite/languages/python/pyenv/versions/3.13.17/bin:'\"\$PATH\"
export STUDYSPRITE_CANVAS_BASE_URL='${CANVAS_GATEWAY_URL}'
export STUDYSPRITE_GEMINI_BASE_URL='${GEMINI_GATEWAY_URL}'
export STUDYSPRITE_GEMINI_MODEL='${GEMINI_MODEL}'
export STUDYSPRITE_WORKSPACE_DIR='/workspace'
EOF"

echo "==> Running strict zero-secret doctor check inside Sprite..."
sprite exec -s "${SPRITE_NAME}" -- sh -c '. /app/sprite-env.sh && python3 -m studysprite.cli doctor --strict-sprite'

echo "==> Registering wake-on-request Sprite Service on port 8080..."
sprite exec -s "${SPRITE_NAME}" -- sh -c "cat <<'EOF' > /app/run-web.sh
#!/usr/bin/env sh
set -e
. /app/sprite-env.sh
exec python3 -m studysprite.cli web --host 0.0.0.0 --port 8080 --no-reload
EOF
chmod +x /app/run-web.sh"
sprite exec -s "${SPRITE_NAME}" -- sh -c "command -v sprite-env >/dev/null 2>&1 && sprite-env services create studysprite-web --cmd /app/run-web.sh --http-port 8080 || echo 'Note: register /app/run-web.sh via sprite-env services create if needed.'"

echo "==> Done! Your Sprite URL (wakes on request, sleeps when idle):"
sprite url -s "${SPRITE_NAME}" 2>/dev/null || sprite info -s "${SPRITE_NAME}" 2>/dev/null || true
echo "==> Or run CLI sync & triage:"
echo "    sprite exec -s ${SPRITE_NAME} -- sh -c 'source /app/sprite-env.sh && studysprite sync && studysprite triage --scaffold'"
