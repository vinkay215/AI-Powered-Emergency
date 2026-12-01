#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> Ensuring the existing database container is running"
docker start ai-emergency-postgres >/dev/null

echo "==> Starting backend (uvicorn)"
# shellcheck disable=SC1091
source backend/.venv/bin/activate
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
