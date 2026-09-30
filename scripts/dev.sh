#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> Ensuring PostgreSQL is available"
if ! docker info >/dev/null 2>&1 && ! command -v psql >/dev/null 2>&1; then
  echo "PostgreSQL not found. Run: ./scripts/setup_postgres.sh" >&2
  exit 1
fi

if docker info >/dev/null 2>&1; then
  if docker ps -a --format '{{.Names}}' | grep -qx ai-emergency-postgres; then
    docker start ai-emergency-postgres >/dev/null || true
  else
    echo "==> Postgres container missing — running setup_postgres.sh"
    ./scripts/setup_postgres.sh
  fi
fi

echo "==> Starting backend (uvicorn)"
# shellcheck disable=SC1091
source backend/.venv/bin/activate
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
