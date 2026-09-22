# Troubleshooting and FAQ

<cite>
**Referenced Files in This Document**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/core/config.py](file://backend/app/core/config.py)
- [backend/app/core/database.py](file://backend/app/core/database.py)
- [backend/app/core/security.py](file://backend/app/core/security.py)
- [backend/app/api/routes.py](file://backend/app/api/routes.py)
- [backend/app/api/dependencies.py](file://backend/app/api/dependencies.py)
- [docker-compose.yml](file://docker-compose.yml)
- [frontend/src/services/api-client.ts](file://frontend/src/services/api-client.ts)
- [frontend/src/lib/auth.ts](file://frontend/src/lib/auth.ts)
- [frontend/src/app/api/auth/login/route.ts](file://frontend/src/app/api/auth/login/route.ts)
- [frontend/src/app/api/backend/[...path]/route.ts](file://frontend/src/app/api/backend/[...path]/route.ts)
- [frontend/src/components/layouts/ErrorState.tsx](file://frontend/src/components/layouts/ErrorState.tsx)
- [backend/tests/test_authentication.py](file://backend/tests/test_authentication.py)
- [backend/tests/test_health.py](file://backend/tests/test_health.py)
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
This document provides comprehensive troubleshooting guidance for the AI-Powered Emergency Triage System. It focuses on resolving database connection problems, authentication issues, API endpoint errors, deployment and container networking issues, environment configuration errors, performance optimization, memory leak detection, debugging techniques for frontend and backend, log analysis, monitoring approaches, and an FAQ covering limitations, known issues, workarounds, and best practices.

## Project Structure
The system consists of:
- Backend (FastAPI): REST API, authentication, database access, and exception handling.
- Frontend (Next.js): UI, client-side auth helpers, and a reverse proxy to the backend.
- Docker Compose: Orchestrates backend and frontend services with environment variables and volumes.
- Database: PostgreSQL schema and migrations under database/.

```mermaid
graph TB
subgraph "Frontend"
FE["Next.js App"]
Proxy["/api/backend proxy"]
end
subgraph "Backend"
API["FastAPI /api/v1/*"]
Auth["JWT Auth"]
DB["PostgreSQL"]
end
FE --> Proxy --> API
API --> Auth
API --> DB
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)
- [frontend/src/app/api/backend/[...path]/route.ts:13-55](file://frontend/src/app/api/backend/[...path]/route.ts#L13-L55)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)

## Core Components
- FastAPI application with CORS and global exception handlers for not found, conflict, invalid state, and database errors.
- Settings loaded from environment variables or .env files; includes database URL builder and JWT settings.
- SQLAlchemy engine and request-scoped sessions with pool tuning and search path configuration.
- Authentication utilities for password hashing, JWT creation and decoding, and token validation.
- API routes for authentication, patient management, triage assessments, queue, beds, alerts, notifications, and model versions.
- Next.js login route that calls backend, sets an httpOnly cookie, and maps roles.
- Client-side API fetch wrapper that clears auth on 401/403 and redirects to login.
- Docker Compose service definitions for backend and frontend with environment variables and ports.

**Section sources**
- [backend/app/main.py:11-64](file://backend/app/main.py#L11-L64)
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)
- [backend/app/core/database.py:15-42](file://backend/app/core/database.py#L15-L42)
- [backend/app/core/security.py:15-85](file://backend/app/core/security.py#L15-L85)
- [backend/app/api/routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [frontend/src/app/api/auth/login/route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

## Architecture Overview
End-to-end flow for protected API requests:
- Frontend proxies requests through /api/backend to the backend.
- Backend validates JWT via dependencies and returns data or error responses.
- Global exception handlers map internal errors to consistent HTTP status codes.

```mermaid
sequenceDiagram
participant U as "User Browser"
participant FE as "Next.js App"
participant BP as "Next.js /api/backend proxy"
participant BE as "FastAPI /api/v1/*"
participant AUTH as "Auth Dependency"
participant DB as "PostgreSQL"
U->>FE : "UI action"
FE->>BP : "fetch('/api/backend/...')"
BP->>BE : "forward with Authorization header"
BE->>AUTH : "decode_access_token()"
AUTH-->>BE : "claims or error"
BE->>DB : "query via SessionLocal"
DB-->>BE : "result or error"
BE-->>BP : "JSON response"
BP-->>FE : "proxied response"
FE-->>U : "render data or redirect on 401/403"
```

**Diagram sources**
- [frontend/src/app/api/backend/[...path]/route.ts:13-55](file://frontend/src/app/api/backend/[...path]/route.ts#L13-L55)
- [backend/app/api/dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [backend/app/core/database.py:25-42](file://backend/app/core/database.py#L25-L42)
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)

## Detailed Component Analysis

### Authentication Flow
- Login:
  - Frontend POSTs to /api/v1/auth/login, receives access_token and user info, sets httpOnly cookie.
  - Backend authenticates credentials, creates JWT, returns token and expiry.
- Protected endpoints:
  - Frontend proxy attaches Authorization Bearer from cookie.
  - Backend dependency decodes token, verifies claims, checks account existence and role consistency.

```mermaid
sequenceDiagram
participant FE as "Frontend Login Page"
participant FL as "Next.js /api/auth/login"
participant BE as "FastAPI /api/v1/auth/login"
participant SEC as "Security (JWT)"
participant COOK as "Browser Cookie Jar"
FE->>FL : "POST {identifier, email?, password}"
FL->>BE : "POST /api/v1/auth/login"
BE->>SEC : "create_access_token(...)"
SEC-->>BE : "{access_token, expires_in}"
BE-->>FL : "{access_token, expires_in, user}"
FL->>COOK : "Set httpOnly cookie 'triage_access_token'"
FL-->>FE : "{user}"
```

**Diagram sources**
- [frontend/src/app/api/auth/login/route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [backend/app/api/routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [backend/app/core/security.py:46-67](file://backend/app/core/security.py#L46-L67)

**Section sources**
- [frontend/src/app/api/auth/login/route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [backend/app/api/routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [backend/app/core/security.py:46-67](file://backend/app/core/security.py#L46-L67)

### Database Connectivity
- Engine is created with pool_pre_ping and pool_recycle to handle stale connections.
- Search path set to ai_emergency_research,public; application_name set for observability.
- Request-scoped session yields db and rolls back on exceptions, then closes.

```mermaid
flowchart TD
Start(["Request enters handler"]) --> GetDB["get_db() yields SessionLocal()"]
GetDB --> UseDB["Execute queries"]
UseDB --> Success{"Success?"}
Success --> |Yes| CloseDB["db.close()"]
Success --> |No| Rollback["db.rollback()"]
Rollback --> RaiseErr["Raise exception"]
CloseDB --> End(["Return response"])
RaiseErr --> End
```

**Diagram sources**
- [backend/app/core/database.py:25-42](file://backend/app/core/database.py#L25-L42)

**Section sources**
- [backend/app/core/database.py:15-42](file://backend/app/core/database.py#L15-L42)
- [backend/app/core/config.py:39-49](file://backend/app/core/config.py#L39-L49)

### API Error Handling
- Global handlers convert domain errors to consistent JSON responses:
  - ResourceNotFoundError -> 404
  - ConflictError -> 409
  - InvalidStateError -> 409
  - SQLAlchemyError -> 503 with generic message

```mermaid
flowchart TD
A["Exception raised"] --> B{"Type?"}
B --> |ResourceNotFound| C["404 Not Found"]
B --> |Conflict| D["409 Conflict"]
B --> |InvalidState| E["409 Conflict"]
B --> |SQLAlchemyError| F["503 Service Unavailable"]
C --> G["JSONResponse(detail)"]
D --> G
E --> G
F --> G
```

**Diagram sources**
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)

**Section sources**
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)

### Frontend Proxy and Auth Handling
- The Next.js proxy forwards requests to the backend, attaching Authorization from cookie when present.
- On 401/403, the client clears auth and redirects to login.
- ErrorState component provides a user-friendly error display with retry option.

```mermaid
sequenceDiagram
participant UI as "React Component"
participant AF as "apiFetch"
participant PROXY as "Next.js /api/backend"
participant BE as "FastAPI"
UI->>AF : "GET /patients"
AF->>PROXY : "fetch('/api/backend/patients')"
PROXY->>BE : "GET /api/v1/patients (with Bearer)"
BE-->>PROXY : "401 Unauthorized"
PROXY-->>AF : "401"
AF->>AF : "clearAuth(), redirect to /login"
```

**Diagram sources**
- [frontend/src/app/api/backend/[...path]/route.ts:13-55](file://frontend/src/app/api/backend/[...path]/route.ts#L13-L55)
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

**Section sources**
- [frontend/src/app/api/backend/[...path]/route.ts:13-55](file://frontend/src/app/api/backend/[...path]/route.ts#L13-L55)
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [frontend/src/components/layouts/ErrorState.tsx:20-49](file://frontend/src/components/layouts/ErrorState.tsx#L20-L49)

## Dependency Analysis
Key runtime dependencies and their interactions:
- Frontend depends on Next.js server to proxy to backend.
- Backend depends on FastAPI, SQLAlchemy, Pydantic settings, JWT library, Argon2.
- Docker Compose wires environment variables and ports between services.

```mermaid
graph LR
FE["Next.js Frontend"] --> PROXY["/api/backend proxy"]
PROXY --> BE["FastAPI Backend"]
BE --> CFG["Settings (.env)"]
BE --> DB["PostgreSQL"]
BE --> SEC["JWT & Password Hashing"]
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)
- [backend/app/core/security.py:15-85](file://backend/app/core/security.py#L15-L85)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)

## Performance Considerations
- Database pooling:
  - pool_pre_ping=True helps detect dead connections before use.
  - pool_recycle=1800 seconds prevents long-lived stale connections.
  - Ensure pool size matches expected concurrency; tune based on load tests.
- Connection search path:
  - Explicitly setting search_path avoids ambiguous table resolution overhead.
- JWT operations:
  - Keep token payload minimal; avoid heavy claims to reduce decode time.
- Frontend caching:
  - Avoid caching sensitive endpoints; ensure no-store where appropriate.
- Logging and metrics:
  - Add request logging and latency metrics at API layer to identify slow endpoints.
- Model inference:
  - If AI predictions are added later, consider async processing and result queues to keep API responsive.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Database Connection Problems
Symptoms:
- 503 Service Unavailable on any endpoint that reads/writes data.
- Health check fails or reports unexpected schema/version.

Resolution steps:
1. Verify environment variables:
   - Ensure POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD are set correctly in docker-compose or .env.
   - Confirm POSTGRES_SCHEMA is set to ai_emergency_research.
2. Check connectivity:
   - From the backend container, test pinging the database host/port.
   - Validate that the schema exists and the user has permissions.
3. Inspect engine configuration:
   - Confirm pool_pre_ping and pool_recycle are enabled.
   - Ensure search_path includes ai_emergency_research.
4. Review logs:
   - Backend logs will show SQLAlchemy errors mapped to 503.
   - Database logs may indicate authentication or permission failures.
5. Health endpoint:
   - Use the health endpoint to verify database connectivity and version.

**Section sources**
- [docker-compose.yml:10-17](file://docker-compose.yml#L10-L17)
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)
- [backend/app/core/config.py:39-49](file://backend/app/core/config.py#L39-L49)
- [backend/tests/test_health.py:21-31](file://backend/tests/test_health.py#L21-L31)

### Authentication Issues
Symptoms:
- 401 Unauthorized on protected endpoints.
- Login fails or returns invalid token.
- Token expired or tampered.

Resolution steps:
1. Verify SECRET_KEY:
   - Ensure secret_key is set; otherwise JWT creation/decoding raises configuration errors.
2. Check login flow:
   - Frontend must call /api/v1/auth/login and receive access_token and user.
   - Cookie triage_access_token should be set with httpOnly and secure flags in production.
3. Validate token in subsequent requests:
   - Next.js proxy must attach Authorization: Bearer <token> from cookie.
   - Backend dependency decodes token and verifies required claims.
4. Handle common errors:
   - Missing or wrong credentials -> 401.
   - Expired or tampered token -> 401.
   - Inactive or missing account -> 401.
5. Test with provided tests:
   - Use test cases to validate password verification, login acceptance, and token behavior.

**Section sources**
- [backend/app/core/security.py:39-85](file://backend/app/core/security.py#L39-L85)
- [backend/app/api/dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [frontend/src/app/api/auth/login/route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [frontend/src/app/api/backend/[...path]/route.ts:25-27](file://frontend/src/app/api/backend/[...path]/route.ts#L25-L27)
- [backend/tests/test_authentication.py:53-181](file://backend/tests/test_authentication.py#L53-L181)

### API Endpoint Errors
Symptoms:
- 404 Not Found for resources.
- 409 Conflict for duplicate or invalid state transitions.
- 503 Service Unavailable for database errors.

Resolution steps:
1. Identify error type:
   - 404 indicates resource not found; verify IDs and routes.
   - 409 indicates conflicts; check business logic constraints.
   - 503 indicates backend database issues; see database troubleshooting.
2. Inspect request payloads:
   - Ensure required fields are present and valid per schemas.
3. Check CORS:
   - Confirm allow_origins include frontend origin if running locally.
4. Review logs:
   - Backend logs will include details from exception handlers.

**Section sources**
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)
- [backend/app/api/routes.py:45-334](file://backend/app/api/routes.py#L45-L334)

### Deployment and Container Networking
Symptoms:
- Frontend cannot reach backend.
- Port conflicts or services not starting.
- Environment variables not applied.

Resolution steps:
1. Verify docker-compose services:
   - Backend listens on port 8000 inside container; mapped to BACKEND_PORT.
   - Frontend listens on port 3000 inside container; mapped to FRONTEND_PORT.
2. Check environment variables:
   - NEXT_PUBLIC_API_URL and BACKEND_API_URL must point to correct backend address.
   - POSTGRES_* variables must be set; password is required.
3. Network connectivity:
   - Ensure containers can resolve each other by service name (backend).
   - For local development, confirm host.docker.internal or equivalent DNS resolves.
4. Restart services:
   - Recreate containers after changing .env or compose file.

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

### Environment Configuration Errors
Symptoms:
- JWT configuration errors.
- Database connection failures due to misconfigured settings.
- Provisioning key errors.

Resolution steps:
1. Load order:
   - Settings loads from repository root .env and backend/.env.
2. Required keys:
   - secret_key must be set for JWT and provisioning.
   - ACCESS_TOKEN_EXPIRE_MINUTES controls token lifetime.
   - JWT_ALGORITHM must match implementation (HS256).
3. Validate:
   - Use health endpoint to confirm database connectivity.
   - Attempt login to verify JWT creation works.

**Section sources**
- [backend/app/core/config.py:15-28](file://backend/app/core/config.py#L15-L28)
- [backend/app/core/security.py:39-43](file://backend/app/core/security.py#L39-L43)
- [backend/app/api/dependencies.py:67-83](file://backend/app/api/dependencies.py#L67-L83)

### Memory Leak Detection
Indicators:
- Gradual increase in memory usage over time.
- Slower response times without increased load.

Techniques:
- Enable profiling in development; monitor memory snapshots.
- Inspect long-running tasks and ensure proper cleanup of resources.
- Review database session lifecycle; ensure sessions are closed (already handled by get_db).

[No sources needed since this section provides general guidance]

### Debugging Techniques
Backend:
- Use FastAPI docs at /docs to inspect endpoints and test requests.
- Add structured logging around critical paths (authentication, database queries).
- Leverage global exception handlers to standardize error responses.

Frontend:
- Check browser network tab for failed requests and headers.
- Verify cookies are set and sent for proxied requests.
- Use ErrorState component to surface actionable messages.

**Section sources**
- [backend/app/main.py:61-64](file://backend/app/main.py#L61-L64)
- [frontend/src/components/layouts/ErrorState.tsx:20-49](file://frontend/src/components/layouts/ErrorState.tsx#L20-L49)

### Log Analysis Techniques
- Backend logs:
  - Look for SQLAlchemyError occurrences indicating database issues.
  - Check for SecurityConfigurationError during JWT operations.
- Frontend logs:
  - Inspect console errors and network failures.
  - Confirm redirection to /login on 401/403.

**Section sources**
- [backend/app/main.py:53-58](file://backend/app/main.py#L53-L58)
- [backend/app/core/security.py:39-43](file://backend/app/core/security.py#L39-L43)
- [frontend/src/services/api-client.ts:9-14](file://frontend/src/services/api-client.ts#L9-L14)

### Monitoring Approaches
- Health checks:
  - Implement periodic checks against /health/database to monitor DB connectivity.
- Metrics:
  - Track request latency, error rates, and token validation failures.
- Alerts:
  - Alert on repeated 503 responses or high 401 rates indicating auth misconfiguration.

**Section sources**
- [backend/tests/test_health.py:21-31](file://backend/tests/test_health.py#L21-L31)

## Conclusion
This guide covers the most common issues and resolutions for the AI-Powered Emergency Triage System. By following the step-by-step procedures, leveraging diagnostic tools, and applying performance and monitoring best practices, teams can quickly identify and resolve problems while maintaining system reliability.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### FAQ

Q: Why do I get 401 Unauthorized on protected endpoints?
A: Ensure you have a valid Bearer token attached via the Next.js proxy and that secret_key is configured. Check token expiry and claims.

Q: How do I fix database connection failures?
A: Verify POSTGRES_* environment variables, schema permissions, and that the backend can reach the database host. Use the health endpoint to diagnose.

Q: What causes 503 Service Unavailable?
A: Typically database errors or missing JWT configuration. Check backend logs and ensure secret_key and database settings are correct.

Q: How do I debug CORS issues?
A: Confirm allow_origins includes your frontend origin and that credentials are allowed. Test direct backend access from the browser.

Q: Where are environment variables loaded from?
A: Settings loads from repository root .env and backend/.env. Ensure required keys like secret_key and POSTGRES_* are set.

Q: How do I verify my login flow?
A: Call /api/v1/auth/login, ensure access_token and user are returned, and that triage_access_token cookie is set. Subsequent requests should include Authorization header via proxy.

Q: What should I do if the frontend cannot reach the backend?
A: Check docker-compose environment variables NEXT_PUBLIC_API_URL and BACKEND_API_URL. Ensure ports are mapped and services are up.

Q: How do I optimize performance?
A: Tune database pool settings, minimize token payload, add request logging/metrics, and consider async processing for heavy operations like AI inference.

[No sources needed since this section provides general guidance]