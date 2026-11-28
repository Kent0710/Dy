FROM python:3.12-slim

WORKDIR /app

# Install uv for fast, deterministic dependency installation
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

COPY pyproject.toml README.md ./
COPY src ./src

RUN uv pip install --system --no-cache .

ENV STUDYSPRITE_WORKSPACE_DIR=/workspace
RUN mkdir -p /workspace

CMD ["studysprite", "--help"]
