#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> Copying .env if missing"
if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "Created .env from .env.example"
fi

echo "==> Checking existing PostgreSQL container"
docker inspect -f '{{.State.Running}}' ai-emergency-postgres

echo "==> Backend virtualenv"
if [[ ! -d backend/.venv ]]; then
  python3 -m venv backend/.venv
fi
# shellcheck disable=SC1091
source backend/.venv/bin/activate
pip install -r backend/requirements.txt

echo "==> Setup complete"
echo "Next: set POSTGRES_PASSWORD in .env, then run ./scripts/dev.sh"
