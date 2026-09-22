---
kind: dependency_management
name: Multi-Project Dependency Management (Python pip + npm with lockfiles and pinned versions)
category: dependency_management
scope:
    - '**'
source_files:
    - backend/requirements.txt
    - frontend/package.json
    - frontend/package-lock.json
    - frontend/.npmrc
    - .python-version
    - .nvmrc
    - .github/workflows/ci.yml
    - scripts/setup.sh
    - docker-compose.yml
---

## What system/approach is used

The repository manages dependencies for two separate projects — a Python FastAPI backend and a Next.js frontend — using their native package managers:

- **Backend**: `pip` with a flat `backend/requirements.txt` manifest. No virtual environment file is committed; the local dev script creates one at `backend/.venv`.
- **Frontend**: `npm` (version declared in `package.json` via `packageManager: "npm@10.8.2"`) with `package-lock.json` as the lockfile. The `.npmrc` enforces exact saves and lockfile generation.
- **Runtime language versions** are pinned at the repo root via `.python-version` (`3.12.14`) and `.nvmrc` (`20.20.2`).
- There is no vendoring of third-party code, no private PyPI registry configured, and no monorepo tool (no `pnpm`, `yarn`, `bun`, `poetry`, or `pip-tools`).

## Key files and packages

- `backend/requirements.txt` — single source of truth for all backend Python packages (FastAPI, Uvicorn, SQLAlchemy 2, psycopg[binary], Pydantic v2, Alembic, pytest, httpx, etc.). All entries use `==` pinning to an exact version.
- `frontend/package.json` — declares runtime dependencies (Next.js 16, React 19, TanStack Query, Zod, Socket.IO client, shadcn/ui, Zustand) and devDependencies (Vitest, ESLint, TypeScript, Tailwind CSS v4). Runtime deps mix exact pins (e.g. `next: 16.3.3`, `react: 19.2.8`, `socket.io-client: 4.8.3`, `sonner: 2.0.8`) with caret ranges (`^`).
- `frontend/package-lock.json` — generated lockfile (lockfileVersion 3) that pins every transitive dependency tree; CI uses it for deterministic installs.
- `frontend/.npmrc` — sets `save-exact=true`, `package-lock=true`, `fund=false`.
- `.python-version` — pins CPython to `3.12.14`.
- `.nvmrc` — pins Node.js to `20.20.2`.
- `.github/workflows/ci.yml` — installs backend via `pip install -r requirements.txt` and frontend via `npm ci || npm install`.
- `scripts/setup.sh` — bootstraps the Python env by creating `backend/.venv` and running `pip install -r backend/requirements.txt`.
- `docker-compose.yml` — mounts `./backend:/app` and `./frontend:/app` so development runs against the checked-out source; frontend `node_modules` is persisted in a named volume.

## Architecture and conventions

### Backend (Python)
- **Single flat manifest**: All dependencies live in `backend/requirements.txt`; there is no `pyproject.toml`, `Pipfile`, or per-package subdirectory manifests.
- **Exact pinning**: Every line uses `==` (e.g. `fastapi==0.141.1`, `sqlalchemy==2.0.54`, `pydantic==2.13.5`). This guarantees reproducible installs but requires manual updates when upgrading.
- **No lockfile**: Unlike the frontend, there is no `requirements.lock` / `pip freeze` output committed. Reproducibility relies on the exact pins in `requirements.txt` alone.
- **Virtualenv created locally only**: `scripts/setup.sh` creates `backend/.venv` if missing; the venv directory itself is not tracked by git (standard practice).
- **CI installs from manifest**: The GitHub Actions `backend` job runs `pip install -r requirements.txt` after setting up Python 3.12.

### Frontend (Node.js / npm)
- **Lockfile-driven installs**: `package-lock.json` is committed and CI prefers `npm ci` (which fails if the lockfile does not match `package.json`), falling back to `npm install` only when the lockfile is absent.
- **Engine constraints**: `package.json` declares `engines.node >=20 <23` and `engines.npm >=10 <12`; `.nvmrc` pins `20.20.2` for developer consistency.
- **Mixed pinning style**: Some runtime dependencies are pinned exactly (e.g. `next: 16.3.3`, `react: 19.2.8`, `socket.io-client: 4.8.3`, `sonner: 2.0.8`, `@tanstack/react-query: 5.103.1`), while others use caret ranges (`^`) such as `zod`, `tailwind-merge`, `class-variance-authority`, `clsx`, `lucide-react`, `shadcn`, `zustand`. DevDependencies follow the same mixed pattern.
- **NPM config**: `.npmrc` forces `save-exact=true` and `package-lock=true`, meaning new dependencies added via `npm install` will be saved with exact versions going forward.
- **Generated types**: A build script `generate:api` calls `openapi-typescript` against `http://localhost:8000/openapi.json` to generate `src/types/api-generated.ts`, tying frontend types to the backend API contract.

### Docker and CI integration
- **Backend Dockerfile** (in `backend/Dockerfile`) and **frontend Dockerfile** (in `frontend/Dockerfile`) are referenced by `docker-compose.yml`; the compose file mounts source directories so development uses the host's installed dependencies rather than a fully self-contained image.
- **CI workflow** (`.github/workflows/ci.yml`):
  - Backend: sets up Python 3.12, runs `pip install -r requirements.txt`, imports `app.main` to verify the app loads, then runs selected pytest suites.
  - Frontend: sets up Node 20, runs `npm ci || npm install`, then `npm run lint`.
- **Branch flow**: CI runs on pushes and pull requests to `main`, `Developer`, and `Stagging` branches.

## Conventions and constraints

- **Pin everything you can**: Backend uses strict `==` pins across the board; frontend `.npmrc` now forces exact saves for newly added packages. Existing caret-ranged frontend deps predate this convention.
- **Lockfiles for determinism**: The frontend lockfile (`package-lock.json`) is the source of truth for CI builds; the backend has no equivalent lockfile committed.
- **Language versions pinned at repo root**: `.python-version` and `.nvmrc` ensure developers and CI use compatible interpreters.
- **No vendoring or private registries**: All packages are pulled from the public PyPI and npm registries; no `PIP_INDEX_URL`, `PYPI_TOKEN`, `.npmrc` registry overrides, or vendored `vendor/` directories exist.
- **Dev vs prod separation**: Only `requirements.txt` exists (no `requirements-dev.txt`); test dependencies (`pytest`, `httpx`) are listed alongside runtime ones. Frontend separates concerns via `dependencies` vs `devDependencies` in `package.json`.
- **Docker volumes for node_modules**: `docker-compose.yml` persists `frontend_node_modules` in a named volume to speed up rebuilds during development.