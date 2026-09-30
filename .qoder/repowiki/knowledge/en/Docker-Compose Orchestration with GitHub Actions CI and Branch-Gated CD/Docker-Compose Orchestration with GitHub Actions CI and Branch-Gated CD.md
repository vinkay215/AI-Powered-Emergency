---
kind: build_system
name: Docker-Compose Orchestration with GitHub Actions CI and Branch-Gated CD
category: build_system
scope:
    - '**'
source_files:
    - docker-compose.yml
    - backend/Dockerfile
    - frontend/Dockerfile
    - frontend/docker-entrypoint.sh
    - scripts/build.sh
    - scripts/dev.sh
    - scripts/setup.sh
    - .github/workflows/ci.yml
    - .github/workflows/cd.yml
    - .github/workflows/branch-flow.yml
    - backend/requirements.txt
    - frontend/package.json
---

## Build & Artifact Management Overview

The project is a multi-service application (FastAPI backend, Next.js frontend, PostgreSQL) orchestrated via Docker Compose. There is no Makefile; instead, small Bash scripts in `scripts/` wrap Docker Compose and local dev tooling, while GitHub Actions provide CI on every push/PR and a tag-triggered CD placeholder.

### Local Development & Packaging

- **Environment bootstrap** — `scripts/setup.sh` copies `.env.example` to `.env`, starts the existing `ai-emergency-postgres` container, creates a Python venv at `backend/.venv`, and installs `backend/requirements.txt`. It then instructs the user to set `POSTGRES_PASSWORD` and run `./scripts/dev.sh`.
- **Local dev server** — `scripts/dev.sh` reuses the running Postgres container, activates `backend/.venv`, and runs `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000` directly from the repo tree (no container for the backend during development).
- **Docker build** — `scripts/build.sh` runs `docker compose build` from the repo root, which builds both services defined in `docker-compose.yml`.
- **Runtime orchestration** — `docker-compose.yml` defines two services:
  - `backend`: built from `backend/Dockerfile`, exposes port 8000, mounts source volumes (`./backend:/app`, `./ai:/ai`), and runs `uvicorn app.main:app --reload --reload-dir /app/app`.
  - `frontend`: built from `frontend/Dockerfile`, exposes port 3000, mounts source plus persistent `node_modules` and `.next` caches, and depends on `backend`.
  - All runtime configuration comes from an `.env` file (required `POSTGRES_PASSWORD`; defaults provided for host/port/db/user/schema and `NEXT_PUBLIC_API_URL`).

### Container Images

- **Backend image** (`backend/Dockerfile`): based on `python:3.12.14-slim`, sets `PYTHONDONTWRITEBYTECODE=1` and `PYTHONUNBUFFERED=1`, installs pinned dependencies from `requirements.txt`, copies source, exposes 8000, and runs uvicorn as the CMD.
- **Frontend image** (`frontend/Dockerfile`): based on `node:20.20.2-alpine`, copies `package*.json` first and runs `npm ci --no-audit --no-fund`, then records a SHA-256 of `package-lock.json` into `node_modules/.package-lock.sha256`. An entrypoint script (`frontend/docker-entrypoint.sh`) compares the lock-file hash against the stamp on each container start; if they differ or `next` binary is missing, it re-runs `npm ci`, clears `.next`, and updates the stamp before exec-ing the container command.

### Dependency Pinning

- Backend uses a single `backend/requirements.txt` with exact versions (e.g. `fastapi==0.141.1`, `sqlalchemy==2.0.54`, `alembic==1.20.0`, `pytest==9.1.1`).
- Frontend pins Node/NPM engines in `package.json` (`node >=20 <23`, `npm >=10 <12`) and uses `packageManager: npm@10.8.2` plus a committed `package-lock.json`.
- CI mirrors these pinning choices: `actions/setup-python@v5` with `python-version: "3.12"` and `actions/setup-node@v4` with `node-version: "20"`.

### CI Pipeline (GitHub Actions)

- **CI** (`.github/workflows/ci.yml`):
  - Triggers on push/PR to `main`, `Developer`, and `Stagging`.
  - Two parallel jobs:
    - `backend`: checks out code, sets up Python 3.12, installs `requirements.txt`, performs an import check (`from app.main import app`), then runs a subset of pytest tests (`test_models_and_security.py`, `test_authentication.py`, `test_inference_readiness.py`).
    - `frontend`: checks out code, sets up Node 20, runs `npm ci || npm install`, then `npm run lint` (eslint). No unit test execution is configured here.
- **Branch flow enforcement** (`.github/workflows/branch-flow.yml`): blocks PRs that violate the intended merge path — only `Developer` → `Stagging` and `Stagging` (or `hotfix/*`) → `main` are allowed.
- **CD** (`.github/workflows/cd.yml`): triggered by workflow dispatch or push of tags matching `v*`; currently a placeholder that prints a message until deployment targets are configured.

### Versioning & Release Flow

- Releases are gated by Git tags matching `v*` (see CD workflow `on.push.tags: ["v*"]`). The repository does not yet contain a release automation step beyond the placeholder echo.
- The frontend declares its own version (`"version": "0.1.0"` in `package.json`), but there is no cross-component version synchronization between frontend, backend, and database migrations.

### Database Migrations

- Schema evolution lives under `database/migrations/` as raw SQL files (`001_initial_ed_schema.sql`, `002_patient_encounter_api.sql`, `db.sql`) and seed data under `database/seed/001_ed_seed.sql`. There is no migration runner (e.g. Alembic CLI) invoked from CI or docker-compose; migrations appear to be applied manually or outside this repo's build surface.

### Conventions Observed

- Each service has its own Dockerfile and is composed via a single top-level `docker-compose.yml`.
- Secrets and environment variables are externalized through `.env` and referenced via `${VAR:-default}` syntax in compose.
- Source directories are mounted as Docker volumes in compose so hot-reload works without rebuilding images during development.
- CI runs per-service in isolated working directories (`working-directory: backend` / `frontend`) rather than from the repo root.
- The branch model enforces a linear flow: feature branches → `Developer` → `Stagging` → `main` (with `hotfix/*` bypassing to `main`).