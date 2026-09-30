# Diagnostic Tools and Debugging Techniques

<cite>
**Referenced Files in This Document**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/api/health.py](file://backend/app/api/health.py)
- [backend/app/core/config.py](file://backend/app/core/config.py)
- [backend/app/core/database.py](file://backend/app/core/database.py)
- [backend/app/api/routes.py](file://backend/app/api/routes.py)
- [backend/app/api/dependencies.py](file://backend/app/api/dependencies.py)
- [backend/tests/test_health.py](file://backend/tests/test_health.py)
- [backend/tests/conftest.py](file://backend/tests/conftest.py)
- [backend/tests/test_encounter_api.py](file://backend/tests/test_encounter_api.py)
- [frontend/src/lib/mock-data.ts](file://frontend/src/lib/mock-data.ts)
- [frontend/src/services/api-client.ts](file://frontend/src/services/api-client.ts)
- [frontend/src/app/api/backend/[...path]/route.ts](file://frontend/src/app/api/backend/[...path]/route.ts)
- [frontend/vitest.config.ts](file://frontend/vitest.config.ts)
- [frontend/tests/setup.ts](file://frontend/tests/setup.ts)
- [frontend/package.json](file://frontend/package.json)
- [database/README.md](file://database/README.md)
- [scripts/dev.sh](file://scripts/dev.sh)
</cite>

## Table of Contents
1. Introduction
2. Project Structure
3. Core Components
4. Architecture Overview
5. Detailed Component Analysis
6. Dependency Analysis
7. Performance Considerations
8. Troubleshooting Guide
9. Conclusion
10. Appendices

## Introduction
This document explains how to diagnose, debug, and monitor the AI-Powered Emergency Triage System across frontend and backend components. It covers built-in health endpoints, configuration-driven behavior, testing strategies with mocks and integration tests, logging and error handling patterns, and practical guidance for capturing diagnostics during development and issue reporting.

## Project Structure
The system is composed of:
- Backend API (FastAPI) providing REST endpoints, authentication, database access, and health probes.
- Frontend (Next.js) with a proxy to the backend, client-side API helpers, mock data, and unit/integration tests via Vitest.
- Database layer using PostgreSQL with SQLAlchemy; schema and migrations are managed externally to this codebase.
- Scripts to start services locally.

```mermaid
graph TB
subgraph "Frontend"
FE_API["Next.js Proxy<br/>/api/backend/*"]
FE_CLIENT["Client API Helper<br/>apiFetch()"]
FE_TESTS["Vitest Tests"]
end
subgraph "Backend"
APP["FastAPI App<br/>main.py"]
ROUTES["REST Routes<br/>routes.py"]
DEPS["Auth & Repo Deps<br/>dependencies.py"]
HEALTH["Health Endpoints<br/>health.py"]
DB["SQLAlchemy Engine<br/>database.py"]
end
subgraph "Database"
PG["PostgreSQL<br/>ai_emergency / ai_emergency_research"]
end
FE_API --> APP
FE_CLIENT --> FE_API
FE_TESTS --> FE_API
APP --> ROUTES
ROUTES --> DEPS
ROUTES --> HEALTH
DEPS --> DB
DB --> PG
```

**Diagram sources**
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)
- [backend/app/api/routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [backend/app/api/health.py:15-21](file://backend/app/api/health.py#L15-L21)
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)
- [frontend/src/app/api/backend/[...path]/route.ts:48-62](file://frontend/src/app/api/backend/[...path]/route.ts#L48-L62)
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

**Section sources**
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)
- [frontend/src/app/api/backend/[...path]/route.ts:48-62](file://frontend/src/app/api/backend/[...path]/route.ts#L48-L62)
- [database/README.md:1-18](file://database/README.md#L1-L18)

## Core Components
- Health checks: Application-level and database-level probes for liveness/readiness.
- Configuration: Environment-driven settings including database connection and schema selection.
- Authentication and authorization: Bearer token validation and protected routes.
- Data access: Request-scoped SQLAlchemy sessions with safe connection parameters.
- Frontend proxy and client: Next.js route handler proxies requests to backend; apiFetch centralizes error handling and redirects on auth failures.
- Testing: Pytest fixtures and overrides for backend; Vitest setup and mocks for frontend.

**Section sources**
- [backend/app/api/health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [backend/app/core/config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [backend/app/api/dependencies.py:24-64](file://backend/app/api/dependencies.py#L24-L64)
- [backend/app/core/database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [frontend/vitest.config.ts:5-11](file://frontend/vitest.config.ts#L5-L11)

## Architecture Overview
The request flow from the browser to the backend and back includes:
- The Next.js proxy forwards API calls to the FastAPI app.
- FastAPI applies CORS middleware, mounts routers, and handles exceptions globally.
- Protected routes enforce JWT-based authentication before delegating to repositories.
- Health endpoints validate application and database connectivity.

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant NextProxy as "Next.js Proxy"
participant FastAPI as "FastAPI App"
participant Auth as "Auth Dependency"
participant Repo as "Repository"
participant DB as "PostgreSQL"
Browser->>NextProxy : GET /api/backend/...
NextProxy->>FastAPI : Forwarded request
FastAPI->>FastAPI : CORS + routing
alt Protected route
FastAPI->>Auth : Validate Bearer token
Auth-->>FastAPI : User or 401/503
end
FastAPI->>Repo : Business logic
Repo->>DB : Query/Update
DB-->>Repo : Result
Repo-->>FastAPI : Domain object
FastAPI-->>NextProxy : JSON response
NextProxy-->>Browser : Response
```

**Diagram sources**
- [backend/app/main.py:17-26](file://backend/app/main.py#L17-L26)
- [backend/app/api/dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [backend/app/api/routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [frontend/src/app/api/backend/[...path]/route.ts:48-62](file://frontend/src/app/api/backend/[...path]/route.ts#L48-L62)

## Detailed Component Analysis

### Health Check Endpoints
- /health returns a simple status indicator for application liveness.
- /health/database executes a minimal query against PostgreSQL and validates the active schema matches configured expectations. On errors, it returns service unavailable.

```mermaid
flowchart TD
Start(["Request to /health/database"]) --> Exec["Execute SELECT current_database(), current_schema(), server_version"]
Exec --> Success{"Query succeeded?"}
Success --> |No| Err503["Return 503 Service Unavailable"]
Success --> |Yes| CheckSchema{"Schema matches expected?"}
CheckSchema --> |No| Err503
CheckSchema --> |Yes| Ok["Return {status:'ok', database, schema, postgres_version}"]
```

**Diagram sources**
- [backend/app/api/health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [backend/app/core/config.py:30-35](file://backend/app/core/config.py#L30-L35)

**Section sources**
- [backend/app/api/health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [backend/app/core/config.py:30-35](file://backend/app/core/config.py#L30-L35)

### Logging and Error Handling
- Global exception handlers convert domain and database errors into consistent JSON responses with appropriate HTTP status codes.
- Authentication dependency raises standardized unauthorized or service unavailable responses when tokens are invalid or JWT is misconfigured.
- No explicit structured logging framework is present; use your runtime logs (e.g., Uvicorn) and attach correlation IDs if needed.

```mermaid
classDiagram
class FastAPI_App {
+exception_handler(ResourceNotFoundError)
+exception_handler(ConflictError)
+exception_handler(InvalidStateError)
+exception_handler(SQLAlchemyError)
}
class Dependencies {
+get_current_user()
}
class Health {
+/health
+/health/database
}
FastAPI_App --> Dependencies : "uses"
FastAPI_App --> Health : "mounts"
```

**Diagram sources**
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)
- [backend/app/api/dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [backend/app/api/health.py:15-46](file://backend/app/api/health.py#L15-L46)

**Section sources**
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)
- [backend/app/api/dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)

### Authentication Flow and Protected Routes
- Login issues credentials to repository and returns a JWT with user claims.
- Protected routes require a valid Bearer token; missing or invalid tokens result in 401; misconfiguration results in 503.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "Routes (/auth/login)"
participant Repo as "Repository"
participant Sec as "Security"
Client->>Routes : POST /api/v1/auth/login
Routes->>Repo : authenticate(identifier, password)
Repo-->>Routes : user_data or None
alt Valid user
Routes->>Sec : create_access_token(user)
Sec-->>Routes : token, expires_in
Routes-->>Client : {access_token, expires_in, user}
else Invalid user
Routes-->>Client : 401 Unauthorized
end
```

**Diagram sources**
- [backend/app/api/routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [backend/app/api/dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)

**Section sources**
- [backend/app/api/routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [backend/app/api/dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)

### Database Connectivity and Schema Validation
- Engine is created with pool pre-ping and recycle settings; search path is set to the configured schema plus public fallback.
- Health endpoint verifies the connected schema matches the configured value.

```mermaid
flowchart TD
A["Create Engine"] --> B["Set connect_args:<br/>search_path, application_name"]
B --> C["SessionLocal with autoflush=False"]
C --> D["get_db(): yield Session per request"]
D --> E["Health /health/database:<br/>validate schema"]
```

**Diagram sources**
- [backend/app/core/database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [backend/app/api/health.py:20-46](file://backend/app/api/health.py#L20-L46)

**Section sources**
- [backend/app/core/database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [database/README.md:1-18](file://database/README.md#L1-L18)

### Frontend Proxy and Client Diagnostics
- Next.js proxy forwards all /api/backend/* requests to the backend, preserving method and headers.
- apiFetch sets content type, handles 401/403 by clearing auth state and redirecting to login, and throws on non-ok responses.

```mermaid
sequenceDiagram
participant UI as "React UI"
participant Fetch as "apiFetch()"
participant Proxy as "Next.js Proxy"
participant API as "FastAPI"
UI->>Fetch : apiFetch("/patients")
Fetch->>Proxy : fetch("/api/backend/patients")
Proxy->>API : Forward request
API-->>Proxy : Response
Proxy-->>Fetch : Response
alt 401/403
Fetch->>UI : Clear auth and redirect to /login
else Not ok
Fetch-->>UI : Throw error
else OK
Fetch-->>UI : Parsed JSON
end
```

**Diagram sources**
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [frontend/src/app/api/backend/[...path]/route.ts:48-62](file://frontend/src/app/api/backend/[...path]/route.ts#L48-L62)

**Section sources**
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [frontend/src/app/api/backend/[...path]/route.ts:48-62](file://frontend/src/app/api/backend/[...path]/route.ts#L48-L62)

### Mock Data and Frontend Testing
- Mock data provides realistic patient and bed records for UI development and tests.
- Vitest is configured with jsdom environment, a setup file that cleans up after each test, and an alias for @ imports.

```mermaid
flowchart TD
M["Mock Data Module"] --> UI["Components under Test"]
UI --> V["Vitest Runner"]
V --> S["Setup File<br/>cleanup DOM"]
```

**Diagram sources**
- [frontend/src/lib/mock-data.ts:12-87](file://frontend/src/lib/mock-data.ts#L12-L87)
- [frontend/vitest.config.ts:5-11](file://frontend/vitest.config.ts#L5-L11)
- [frontend/tests/setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)

**Section sources**
- [frontend/src/lib/mock-data.ts:12-87](file://frontend/src/lib/mock-data.ts#L12-L87)
- [frontend/vitest.config.ts:5-11](file://frontend/vitest.config.ts#L5-L11)
- [frontend/tests/setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)

### Backend Testing Strategies
- Conftest clears dependency overrides around each test to avoid cross-test pollution.
- Health endpoint tests override get_db with a fake session to assert schema validation without a live database.
- Encounter API tests override repository dependencies to verify business logic such as inference readiness derivation.

```mermaid
sequenceDiagram
participant PyTest as "Pytest"
participant App as "FastAPI App"
participant Test as "test_health.py"
PyTest->>App : Load app
Test->>App : Override get_db()
Test->>App : GET /health/database
App-->>Test : 200 with db info
Test-->>PyTest : Assert status and payload
```

**Diagram sources**
- [backend/tests/conftest.py:6-11](file://backend/tests/conftest.py#L6-L11)
- [backend/tests/test_health.py:21-32](file://backend/tests/test_health.py#L21-L32)

**Section sources**
- [backend/tests/conftest.py:6-11](file://backend/tests/conftest.py#L6-L11)
- [backend/tests/test_health.py:21-32](file://backend/tests/test_health.py#L21-L32)
- [backend/tests/test_encounter_api.py:54-95](file://backend/tests/test_encounter_api.py#L54-L95)

## Dependency Analysis
Key runtime dependencies include FastAPI, SQLAlchemy, Pydantic, PyJWT, and Uvicorn. The frontend uses Next.js, React, and Vitest for testing.

```mermaid
graph LR
A["FastAPI"] --> B["SQLAlchemy"]
A --> C["Pydantic"]
A --> D["PyJWT"]
A --> E["Uvicorn"]
F["Next.js"] --> G["React"]
F --> H["Vitest"]
```

**Diagram sources**
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:20-55](file://frontend/package.json#L20-L55)

**Section sources**
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:20-55](file://frontend/package.json#L20-L55)

## Performance Considerations
- Use /health and /health/database in load balancers or orchestrators to detect unhealthy instances quickly.
- Prefer paginated queries for list endpoints (limit/offset already exposed) to avoid large payloads.
- Keep database connections healthy with pool_pre_ping and pool_recycle as configured.
- For frontend, leverage the proxy to avoid CORS issues during development and reduce network hops.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Enabling Verbose Behavior and Capturing Logs
- Backend:
  - Run with Uvicorn’s reload mode for rapid iteration; capture console output for request logs and errors.
  - Inspect global exception handlers to understand mapped status codes for common failures.
  - Verify database schema and connection via /health/database.
- Frontend:
  - Use browser Developer Tools Network tab to inspect proxied requests to /api/backend/* and responses.
  - Use Console for thrown errors from apiFetch and any redirects triggered by 401/403.
  - In tests, ensure Vitest runs with jsdom and cleanup occurs between tests.

**Section sources**
- [scripts/dev.sh:7-15](file://scripts/dev.sh#L7-L15)
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)
- [backend/app/api/health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [frontend/vitest.config.ts:5-11](file://frontend/vitest.config.ts#L5-L11)
- [frontend/tests/setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)

### Debugging Authentication Issues
- Confirm Bearer token presence and validity; invalid or expired tokens return 401.
- Misconfigured JWT yields 503; check secret key and algorithm settings.
- Frontend clears auth state and redirects to login on 401/403.

**Section sources**
- [backend/app/api/dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [backend/app/api/routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

### Database Connectivity Problems
- Use /health/database to confirm connectivity and schema match.
- Ensure the configured schema exists and is accessible; engine sets search_path accordingly.
- Review connection arguments and credentials in configuration.

**Section sources**
- [backend/app/api/health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)
- [backend/app/core/config.py:30-49](file://backend/app/core/config.py#L30-L49)
- [database/README.md:1-18](file://database/README.md#L1-L18)

### Running and Interpreting Tests
- Backend:
  - Use pytest to run tests; conftest ensures clean dependency overrides per test.
  - Health tests assert correct schema reporting without a live DB.
  - Encounter tests verify business logic through mocked repositories.
- Frontend:
  - Use npm scripts to run tests; Vitest uses jsdom and cleans up DOM after each test.

**Section sources**
- [backend/tests/conftest.py:6-11](file://backend/tests/conftest.py#L6-L11)
- [backend/tests/test_health.py:21-32](file://backend/tests/test_health.py#L21-L32)
- [backend/tests/test_encounter_api.py:54-95](file://backend/tests/test_encounter_api.py#L54-L95)
- [frontend/package.json:10-18](file://frontend/package.json#L10-L18)
- [frontend/vitest.config.ts:5-11](file://frontend/vitest.config.ts#L5-L11)
- [frontend/tests/setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)

### Monitoring Dashboards and Realtime Signals
- Health endpoints can be polled by external monitoring systems to track availability and database reachability.
- WebSocket event contracts are defined for future realtime features; ensure frontend listeners handle optional payloads gracefully.

**Section sources**
- [backend/app/api/health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [frontend/src/lib/realtime/events.ts:1-47](file://frontend/src/lib/realtime/events.ts#L1-L47)

## Conclusion
The system provides clear diagnostic surfaces: health endpoints for liveness and database checks, robust error mapping, and a well-structured testing harness for both backend and frontend. Use the provided scripts and tools to run services locally, enable verbose outputs via your runtime, and capture logs and network traces for effective troubleshooting.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Quick Reference: Endpoints and Status Codes
- GET /health -> 200 with status indicator
- GET /health/database -> 200 with database metadata or 503 on failure
- POST /api/v1/auth/login -> 200 with token or 401/503 on error
- Protected endpoints -> 401 for invalid/missing token, 503 for configuration errors

**Section sources**
- [backend/app/api/health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [backend/app/api/routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [backend/app/api/dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)