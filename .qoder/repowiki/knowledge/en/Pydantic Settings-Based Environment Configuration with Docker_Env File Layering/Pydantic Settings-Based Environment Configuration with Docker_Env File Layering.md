---
kind: configuration_system
name: Pydantic Settings-Based Environment Configuration with Docker/Env File Layering
category: configuration_system
scope:
    - '**'
source_files:
    - backend/app/core/config.py
    - backend/app/core/database.py
    - backend/app/core/security.py
    - .env.example
    - docker-compose.yml
    - scripts/setup.sh
    - scripts/dev.sh
    - frontend/next.config.ts
---

## What system/approach is used

The project uses **pydantic-settings** (`BaseSettings`) as the single source of truth for backend configuration. A `Settings` class in `backend/app/core/config.py` declares every runtime setting with type hints, defaults, and optional `validation_alias` mappings to environment variable names. The settings object is instantiated once at import time via an `@lru_cache`-wrapped `get_settings()` function and exposed as a module-level `settings` singleton consumed by database, security, and other core modules.

Configuration sources are layered (in precedence order, lowest to highest):
1. Hard-coded defaults inside the `Settings` model (e.g. `app_name`, `postgres_host`, `postgres_port`, `postgres_db`, `ai_model_path`).
2. `.env` files loaded automatically by pydantic-settings from two locations: the repository root `.env` and `backend/.env` (configured via `env_file=(REPOSITORY_ROOT / ".env", REPOSITORY_ROOT / "backend" / ".env")`).
3. Process environment variables injected by Docker Compose or the host shell.

There is no separate config file format (YAML/TOML/JSON) — all application configuration flows through environment variables.

## Key files and packages

- `backend/app/core/config.py` — defines `Settings(BaseSettings)` with all fields, the `sqlalchemy_database_url` property that builds a SQLAlchemy URL safely using `URL.create`, and the cached `get_settings()` accessor.
- `backend/app/core/database.py` — consumes `settings.sqlalchemy_database_url` and `settings.postgres_schema` to create the SQLAlchemy engine and request-scoped session factory; sets `search_path` to the configured schema and passes `application_name`.
- `backend/app/core/security.py` — reads `settings.secret_key`, `settings.access_token_expire_minutes`, and `settings.jwt_algorithm` to sign/verify JWTs; raises `SecurityConfigurationError` when `SECRET_KEY` is empty.
- `.env.example` — canonical template of every supported environment variable, including frontend (`NEXT_PUBLIC_API_URL`, `FRONTEND_PORT`), backend (`BACKEND_HOST`, `BACKEND_PORT`, `WATCHFILES_FORCE_POLLING`), database (`POSTGRES_*`), and AI (`AI_MODEL_PATH`) keys.
- `docker-compose.yml` — injects `POSTGRES_*` variables into the backend container, forces `POSTGRES_PASSWORD` to be set via `${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}`, maps `BACKEND_PORT` and `FRONTEND_PORT`, and passes `NEXT_PUBLIC_API_URL` / `BACKEND_API_URL` to the frontend.
- `scripts/setup.sh` — copies `.env.example` → `.env` if missing, creates the Python venv, installs `requirements.txt`, and instructs the user to set `POSTGRES_PASSWORD` before running dev.
- `scripts/dev.sh` — starts the PostgreSQL container (`docker start ai-emergency-postgres`) and runs uvicorn with reload enabled.
- `frontend/next.config.ts` — contains Next.js build-time redirects; runtime URLs come from `NEXT_PUBLIC_API_URL` passed via Docker Compose.

## Architecture and conventions

- **Single settings object**: All modules import `from app.core.config import settings`; there is no per-module config loading. This centralizes validation and makes secrets uniformly typed as `SecretStr`.
- **Environment variable naming**: The codebase mixes two naming styles. Pydantic aliases map `APP_DEBUG`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `JWT_ALGORITHM` to `debug`, `access_token_expire_minutes`, `jwt_algorithm`. Database-related fields use plain `POSTGRES_*` env vars (no alias). New settings should follow this pattern: prefer descriptive field names on the model and add `validation_alias` only when the env var name must differ.
- **Secrets handling**: Sensitive values (`secret_key`, `postgres_password`) are declared as `SecretStr` so they are never logged accidentally. Security code explicitly checks for empty `SECRET_KEY` and raises a domain error rather than proceeding with a blank token.
- **Database URL construction**: Instead of string interpolation, `sqlalchemy_database_url` uses SQLAlchemy's `URL.create` to avoid leaking passwords in logs and to produce a properly escaped URL.
- **Schema isolation**: The default `postgres_schema` is locked to the literal `ai_emergency_research`; the engine connects with `-csearch_path={schema},public` so queries resolve against that schema first.
- **Docker-first deployment**: Production-like configuration is expressed in `docker-compose.yml` using `${VAR:-default}` substitution. The compose file enforces required secrets (e.g. `?` modifier on `POSTGRES_PASSWORD`) and forwards only the subset of env vars each service needs.
- **Frontend configuration**: The Next.js app reads `NEXT_PUBLIC_API_URL` (exposed to the browser) and `BACKEND_API_URL` (server-side proxy target); both are supplied via Compose environment mapping.
- **Dev vs prod separation**: Defaults assume `development` (`app_env`, `debug=False`, `localhost` DB). Production overrides come exclusively from environment variables — no config file switching logic exists.

## Conventions and constraints

- **All runtime configuration must be provided as environment variables**; there is no fallback to a YAML/JSON config file beyond the `.env` loader already wired into pydantic-settings.
- **New settings must be added to `Settings`** in `config.py` with a type and sensible default; consuming code must read from `settings.<field>` rather than calling `os.environ` directly.
- **Sensitive values must be typed `SecretStr`** so they cannot be accidentally printed or logged.
- **Database credentials are not embedded in code** — `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_HOST`, `POSTGRES_PORT`, and `POSTGRES_SCHEMA` must be supplied at runtime (enforced by Compose's `${POSTGRES_PASSWORD:?...}` expansion).
- **JWT algorithm is restricted** to the literal `HS256` via a `Literal` type; changing it requires modifying the model.
- **Frontend-only env vars** (e.g. `NEXT_PUBLIC_API_URL`, `FRONTEND_PORT`) are documented in `.env.example` but are not consumed by the Python backend; they are forwarded to the frontend container by Compose.
- **Development workflow**: `./scripts/setup.sh` bootstraps `.env` and the Python venv; `./scripts/dev.sh` expects a pre-existing `ai-emergency-postgres` Docker container and runs uvicorn with hot reload. There is no automatic migration runner — the database module intentionally contains no DDL/migration logic.