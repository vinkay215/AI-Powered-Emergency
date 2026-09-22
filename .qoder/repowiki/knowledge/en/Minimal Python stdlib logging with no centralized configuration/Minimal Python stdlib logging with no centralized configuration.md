---
kind: logging_system
name: Minimal Python stdlib logging with no centralized configuration
category: logging_system
scope:
    - '**'
source_files:
    - backend/app/services/encounter_service.py
    - backend/app/main.py
    - backend/app/core/config.py
---

## What system/approach is used

The repository uses a very minimal, ad-hoc logging setup built on the Python standard library `logging` module. There is no dedicated logging framework (e.g. structlog, loguru, python-json-logger), no centralized logger configuration in `main.py`, and no structured log fields or sinks beyond what `logging` provides by default.

## Key files and packages

- `backend/app/services/encounter_service.py` — the only file that imports and uses `logging`. It creates a per-module logger via `logger = logging.getLogger(__name__)` and emits error-level logs through `logger.exception(...)` inside `try/except SQLAlchemyError` blocks when encounter creation or update fails.
- `backend/app/main.py` — FastAPI application entry point. It registers exception handlers for domain errors (`ResourceNotFoundError`, `ConflictError`, `InvalidStateError`) and `SQLAlchemyError`, but none of them emit logs; they only return JSON responses.
- `backend/app/core/config.py` — Pydantic `BaseSettings` for app settings. No logging-related settings exist (no log level, formatter, handler, or output destination).
- Frontend code under `frontend/src/` — contains no console logging calls (`console.log`, `console.error`, etc.) found by grep, so there is no observable client-side logging either.

## Architecture and conventions

- **Per-module logger instance**: The single observed pattern is `logger = logging.getLogger(__name__)` at module top, which is the conventional way to get a hierarchical logger tied to the module name.
- **Error-only logging**: Logging is used exclusively for unexpected failures (database exceptions) via `logger.exception(...)`, which automatically includes the traceback. Normal business flow does not emit logs.
- **No global configuration**: The FastAPI app startup in `main.py` does not call `logging.basicConfig`, `logging.config.dictConfig`, or configure any handlers/formatters. This means log output depends entirely on the process's default logging configuration (which typically writes to stderr at `WARNING` level unless overridden externally).
- **No request/response logging middleware**: There is no ASGI/HTTP access log middleware, no request ID propagation, and no correlation IDs linking requests to their downstream logs.
- **Audit trail vs application logs**: Business events are recorded into the database via an `AuditLog` model (e.g. `encounter.created`, `encounter.updated`) rather than emitted as application logs. This is a deliberate design choice: operational audit data goes to the database, while runtime problems go to the Python logger.

## Conventions and constraints

Observed conventions (descriptive, not enforced by tooling):
- When a service method catches a `SQLAlchemyError`, it rolls back the transaction, logs the full exception via `logger.exception`, then re-raises an HTTP 500 response to the caller.
- Error messages returned to clients are localized Vietnamese strings (e.g. `"Không thể lưu ca tiếp nhận. Vui lòng thử lại."`), separate from the server-side log message.
- All other modules (API routes, health checks, config, security, repositories) perform operations without emitting logs — success paths are silent.

There are no documented rules or lint/build-time enforcement for logging in this repo. The absence of a central logger configuration means:
- Log levels are not explicitly set anywhere in code.
- Output destinations (file, stdout, external collector) are not configured in code and must be supplied by the deployment environment (e.g. Docker container stdout/stderr).
- Structured logging fields (request id, user id, visit id) are not attached to logs even though such context is available in the call stack.