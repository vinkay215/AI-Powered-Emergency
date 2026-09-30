#!/usr/bin/env bash
# Provision local PostgreSQL 16 for AI-Emergency (Homebrew or Docker).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

POSTGRES_USER="${POSTGRES_USER:-ai_admin}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-ai_emergency_dev}"
POSTGRES_DB="${POSTGRES_DB:-ai_emergency}"
POSTGRES_PORT="${POSTGRES_PORT:-5432}"
CONTAINER_NAME="ai-emergency-postgres"

# Ensure .env exists and has a password
if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "==> Created .env from .env.example"
fi

# Fill empty POSTGRES_PASSWORD
if grep -q '^POSTGRES_PASSWORD=$' .env || ! grep -q '^POSTGRES_PASSWORD=' .env; then
  if grep -q '^POSTGRES_PASSWORD=' .env; then
    sed -i.bak "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=${POSTGRES_PASSWORD}|" .env
  else
    echo "POSTGRES_PASSWORD=${POSTGRES_PASSWORD}" >> .env
  fi
  rm -f .env.bak
  echo "==> Set POSTGRES_PASSWORD in .env"
fi

# Export for child processes
set -a
# shellcheck disable=SC1091
source .env
set +a
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-ai_emergency_dev}"

docker_available() {
  docker info >/dev/null 2>&1
}

start_with_docker() {
  echo "==> Using Docker for PostgreSQL"
  if docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
    echo "==> Starting existing container $CONTAINER_NAME"
    docker start "$CONTAINER_NAME" >/dev/null
  else
    echo "==> Creating container $CONTAINER_NAME (postgres:16)"
    docker run -d \
      --name "$CONTAINER_NAME" \
      -e POSTGRES_USER="$POSTGRES_USER" \
      -e POSTGRES_PASSWORD="$POSTGRES_PASSWORD" \
      -e POSTGRES_DB="$POSTGRES_DB" \
      -p "${POSTGRES_PORT}:5432" \
      -v ai_emergency_pgdata:/var/lib/postgresql/data \
      postgres:16
  fi

  echo "==> Waiting for Postgres to accept connections…"
  for _ in $(seq 1 30); do
    if docker exec "$CONTAINER_NAME" pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; then
      echo "==> Postgres is ready"
      return 0
    fi
    sleep 1
  done
  echo "ERROR: Postgres did not become ready in time" >&2
  return 1
}

start_with_homebrew() {
  echo "==> Using Homebrew PostgreSQL"
  if ! brew list postgresql@16 >/dev/null 2>&1; then
    echo "==> Installing postgresql@16 (may take a few minutes)…"
    brew install postgresql@16
  fi

  export PATH="$(brew --prefix postgresql@16)/bin:$PATH"
  brew services start postgresql@16 >/dev/null 2>&1 || true
  sleep 2

  # Create role + database if missing
  if ! psql -d postgres -tAc "SELECT 1 FROM pg_roles WHERE rolname='${POSTGRES_USER}'" | grep -q 1; then
    echo "==> Creating role ${POSTGRES_USER}"
    createuser -s "$POSTGRES_USER" 2>/dev/null || true
    psql -d postgres -c "ALTER USER ${POSTGRES_USER} WITH PASSWORD '${POSTGRES_PASSWORD}';"
  else
    psql -d postgres -c "ALTER USER ${POSTGRES_USER} WITH PASSWORD '${POSTGRES_PASSWORD}';" >/dev/null
  fi

  if ! psql -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${POSTGRES_DB}'" | grep -q 1; then
    echo "==> Creating database ${POSTGRES_DB}"
    createdb -O "$POSTGRES_USER" "$POSTGRES_DB"
  fi

  echo "==> Homebrew Postgres ready on port ${POSTGRES_PORT}"
}

echo "==> Provisioning local PostgreSQL for AI-Emergency"

if docker_available; then
  start_with_docker
else
  echo "==> Docker daemon not available — falling back to Homebrew"
  if ! command -v brew >/dev/null 2>&1; then
    echo "ERROR: Neither Docker nor Homebrew is available." >&2
    echo "Install Docker Desktop / OrbStack, or Homebrew, then re-run." >&2
    exit 1
  fi
  start_with_homebrew
fi

echo "==> Bootstrapping schema + demo accounts"
if [[ -x backend/.venv/bin/python ]]; then
  backend/.venv/bin/python scripts/bootstrap_postgres.py
else
  python3 scripts/bootstrap_postgres.py
fi

echo ""
echo "Done. Demo logins:"
echo "  admin@hospital.local  / admin1234"
echo "  nurse@hospital.local  / nurse1234"
echo "  doctor@hospital.local / doctor1234"
echo "  manager@hospital.local / manager1234"
echo ""
echo "Next: start backend with ./scripts/dev.sh (or uvicorn), then open the frontend."
