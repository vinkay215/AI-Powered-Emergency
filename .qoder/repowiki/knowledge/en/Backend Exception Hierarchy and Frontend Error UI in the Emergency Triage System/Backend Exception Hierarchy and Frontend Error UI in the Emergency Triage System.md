---
kind: error_handling
name: Backend Exception Hierarchy and Frontend Error UI in the Emergency Triage System
category: error_handling
scope:
    - '**'
source_files:
    - backend/app/main.py
    - backend/app/repositories/emergency.py
    - backend/app/core/security.py
    - backend/app/api/dependencies.py
    - backend/app/api/routes.py
    - backend/app/api/health.py
    - backend/app/services/encounter_service.py
    - frontend/src/components/layouts/ErrorState.tsx
    - frontend/src/components/ui/ErrorState.tsx
    - frontend/src/app/login/page.tsx
---

## Overview

The repository uses a layered error-handling strategy: domain-level custom exceptions are raised deep in the data layer, mapped to HTTP status codes at the FastAPI application boundary, while the Next.js frontend surfaces errors through shared `ErrorState` components and toast notifications.

## Backend (FastAPI)

### Custom exception hierarchy
- `app/repositories/emergency.py` defines a small exception tree rooted at `RepositoryError`, with three domain-specific subclasses:
  - `ResourceNotFoundError` — entity not found
  - `ConflictError` — integrity conflict (e.g. duplicate bed assignment)
  - `InvalidStateError` — state machine violation (e.g. invalid bed transition, missing vital-sign snapshot before AI inference)
- `app/core/security.py` defines two security-related exceptions:
  - `AuthenticationTokenError` — malformed/missing/expired JWT claims
  - `SecurityConfigurationError` — missing `SECRET_KEY` or other auth configuration

These exceptions are raised inside repositories and services (`EmergencyRepository`, `EncounterService`) rather than as `HTTPException`s, keeping business logic free of HTTP concerns.

### Centralized mapping to HTTP responses
- `backend/app/main.py` registers four `@app.exception_handler` handlers that convert backend exceptions into JSON responses:
  - `ResourceNotFoundError` → 404 Not Found
  - `ConflictError` → 409 Conflict
  - `InvalidStateError` → 409 Conflict
  - `SQLAlchemyError` → 503 Service Unavailable (with a generic message, never leaking DB internals)
- This is the single place where domain exceptions become HTTP responses; endpoints themselves should raise domain exceptions, not `HTTPException` directly.

### Authentication & authorization errors
- `app/api/dependencies.py` provides `_unauthorized()`, which returns a 401 `HTTPException` with `WWW-Authenticate: Bearer`. It is used by `get_current_user` for missing tokens, invalid/expired tokens, inactive accounts, and token/account mismatch.
- `require_provisioning_key` returns 503 when the provisioning key is unconfigured and 403 when it is wrong.
- Login endpoint (`app/api/routes.py`) raises 401 for bad credentials and 503 when JWT is misconfigured.
- Health probe (`app/api/health.py`) catches `SQLAlchemyError` on `/health/database` and returns 503 with a user-facing message.

### Transactional error handling
- `EmergencyRepository._commit()` and `_flush()` catch `IntegrityError`, rollback the session, and re-raise as `ConflictError`, ensuring database constraint violations surface as consistent 409s.
- `EncounterService.create_encounter_by_id` / `update_encounter` wrap their DB calls in try/except around `SQLAlchemyError`, log via `logger.exception`, rollback, and raise 500 `HTTPException` with Vietnamese user-facing messages.

### No global middleware error handler
- There is no catch-all `exception_handler` for unexpected exceptions; only the four registered ones handle known failure modes. Unexpected Python exceptions will fall through to FastAPI's default 500 handler.

## Frontend (Next.js)

### Shared error UI components
- `frontend/src/components/layouts/ErrorState.tsx` — full-page centered error display with optional retry button, accessible via `role="alert"`.
- `frontend/src/components/ui/ErrorState.tsx` — inline compact error banner with an alert icon and optional retry button.

Both components accept a `message` prop and an optional `onRetry` callback; they do not perform network calls themselves.

### Page-level error presentation
- `frontend/src/app/login/page.tsx` maintains local `error` state, clears it on input changes, displays it in a `role="alert"` banner, and also reads `?error=access_denied` from the URL to show an authorization-denied message.
- Other pages use `sonner`'s `toast.success` / `toast.error` for transient feedback after mutations (e.g. saving queue config, confirming ESI).

### API route error shaping
- Next.js API routes under `src/app/api/auth/*` and `src/app/api/backend/[...path]/route.ts` catch fetch/network failures and return `{ error: "..." }` objects so client code can render them uniformly.

## Conventions observed

1. **Raise domain exceptions below the API layer** — repositories and services throw `ResourceNotFoundError`, `ConflictError`, `InvalidStateError`; endpoints translate these to HTTP via the central exception handlers.
2. **Authentication failures always produce 401 with `WWW-Authenticate: Bearer`** — enforced by the `_unauthorized` helper in `dependencies.py`.
3. **Database connectivity problems map to 503** — both the health endpoint and the global `SQLAlchemyError` handler return 503, signaling temporary infrastructure issues rather than application bugs.
4. **Integrity constraint violations map to 409** — `IntegrityError` is caught in `_commit`/`_flush` and re-raised as `ConflictError`, so clients see a consistent conflict response regardless of the underlying constraint.
5. **Frontend errors are user-visible, not logged** — `ErrorState` components and `toast` calls present localized (Vietnamese) messages to users; there is no centralized client-side error logger in the scanned files.
6. **No panics or process crashes** — the Python codebase avoids `sys.exit`/`os.abort`; the JS side uses standard try/catch and Promise rejection paths.