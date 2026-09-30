# Common Issues and Solutions

<cite>
**Referenced Files in This Document**
- [docker-compose.yml](file://docker-compose.yml)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/core/config.py](file://backend/app/core/config.py)
- [backend/app/core/database.py](file://backend/app/core/database.py)
- [backend/app/core/security.py](file://backend/app/core/security.py)
- [backend/app/api/dependencies.py](file://backend/app/api/dependencies.py)
- [backend/app/api/health.py](file://backend/app/api/health.py)
- [backend/app/api/v1/endpoints/encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [frontend/src/lib/auth.ts](file://frontend/src/lib/auth.ts)
- [frontend/src/stores/useAuthStore.ts](file://frontend/src/stores/useAuthStore.ts)
- [frontend/src/components/auth/ProtectedRoute.tsx](file://frontend/src/components/auth/ProtectedRoute.tsx)
- [frontend/src/components/realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [frontend/src/lib/hooks/useWebSocket.ts](file://frontend/src/lib/hooks/useWebSocket.ts)
- [frontend/src/lib/realtime/socket-client.ts](file://frontend/src/lib/realtime/socket-client.ts)
- [frontend/src/components/status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [frontend/src/app/api/backend/[...path]/route.ts](file://frontend/src/app/api/backend/[...path]/route.ts)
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

## Introduction
This document provides a practical troubleshooting guide for the AI-Powered Emergency Triage System. It focuses on common issues across database connectivity, JWT authentication, API endpoints, frontend rendering and state management, WebSocket real-time features, environment configuration, Docker networking, and service dependencies. Each issue includes likely symptoms, log or error indicators, step-by-step resolution steps, and verification commands to confirm fixes.

## Project Structure
The system consists of:
- Backend (FastAPI): REST API, JWT auth, PostgreSQL integration, health checks, CORS, exception handling.
- Frontend (Next.js): UI components, protected routes, local auth store, proxy to backend, real-time alerts via WebSocket.
- Infrastructure: Docker Compose orchestrates backend and frontend with environment variables and ports.

```mermaid
graph TB
subgraph "Frontend"
FE["Next.js App<br/>Proxy + UI"]
WS["WebSocket Client<br/>(socket.io)"]
end
subgraph "Backend"
API["FastAPI App<br/>Routes + Middleware"]
AUTH["JWT Auth<br/>(security.py)"]
DB["PostgreSQL<br/>Engine + Session"]
end
FE --> API
FE --> WS
WS --> API
API --> DB
```

**Diagram sources**
- [backend/app/main.py:17-26](file://backend/app/main.py#L17-L26)
- [backend/app/core/database.py:15-30](file://backend/app/core/database.py#L15-L30)
- [frontend/src/lib/realtime/socket-client.ts:37-51](file://frontend/src/lib/realtime/socket-client.ts#L37-L51)
- [frontend/src/app/api/backend/[...path]/route.ts:13-55](file://frontend/src/app/api/backend/[...path]/route.ts#L13-L55)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)

## Core Components
- Database connection layer: SQLAlchemy engine and session factory configured from environment settings; request-scoped sessions with rollback on errors.
- Authentication: Password hashing and JWT creation/verification; dependency that validates Bearer tokens and resolves current user.
- API routing and error handling: Health endpoints, global exception handlers mapping domain errors to HTTP status codes.
- Frontend auth and routing: Local auth store, protected route logic, role-based access, token cookie forwarding to backend.
- Real-time alerts: Shared WebSocket singleton with ref-counting, connection status hooks, toast notifications, and query invalidation.

**Section sources**
- [backend/app/core/database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [backend/app/core/security.py:18-84](file://backend/app/core/security.py#L18-L84)
- [backend/app/api/dependencies.py:21-64](file://backend/app/api/dependencies.py#L21-L64)
- [backend/app/api/health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)
- [frontend/src/stores/useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)
- [frontend/src/components/auth/ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)
- [frontend/src/lib/realtime/socket-client.ts:22-71](file://frontend/src/lib/realtime/socket-client.ts#L22-L71)
- [frontend/src/components/realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)

## Architecture Overview
End-to-end flows for login, protected API calls, and real-time updates:

```mermaid
sequenceDiagram
participant U as "User Browser"
participant FE as "Next.js Proxy"
participant BE as "FastAPI"
participant SEC as "JWT Security"
participant DB as "PostgreSQL"
U->>FE : Login form submit
FE->>BE : POST /api/v1/auth/login
BE->>SEC : Verify credentials & create token
SEC-->>BE : Token + expires_in
BE-->>FE : {access_token, user}
FE->>FE : Store token cookie
U->>FE : Navigate to protected page
FE->>BE : GET /api/v1/... (Authorization : Bearer)
BE->>SEC : Decode & validate token
SEC-->>BE : Claims
BE->>DB : Query data
DB-->>BE : Result
BE-->>FE : JSON response
FE-->>U : Render protected content
```

**Diagram sources**
- [frontend/src/app/api/backend/[...path]/route.ts:13-55](file://frontend/src/app/api/backend/[...path]/route.ts#L13-L55)
- [backend/app/core/security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [backend/app/api/dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [backend/app/core/database.py:33-41](file://backend/app/core/database.py#L33-L41)

## Detailed Component Analysis

### Database Connectivity (PostgreSQL)
Symptoms
- Health endpoint returns 503 with “Database connection is unavailable”.
- Global handler returns 503 “Database operation is temporarily unavailable” on queries.
- Engine fails to connect due to wrong host/port/schema/password.

Root causes
- Missing or incorrect POSTGRES_* env vars.
- Wrong schema name or unconfigured search path.
- Network/DNS issues between containers.

Resolution steps
1. Verify environment variables are set in .env and loaded by docker-compose.
2. Confirm container can reach PostgreSQL host and port.
3. Ensure schema matches expected value.
4. Check logs for connection errors and retry behavior.

Verification
- Call health check: GET /health/database
- Inspect returned fields: database, schema, postgres_version
- If schema mismatch, adjust POSTGRES_SCHEMA or connection options.

**Section sources**
- [backend/app/api/health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [backend/app/core/config.py:30-49](file://backend/app/core/config.py#L30-L49)
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)
- [backend/app/main.py:53-58](file://backend/app/main.py#L53-L58)
- [docker-compose.yml:10-17](file://docker-compose.yml#L10-L17)

### JWT Authentication Failures
Symptoms
- 401 Unauthorized with WWW-Authenticate: Bearer header.
- 503 Service Unavailable indicating JWT not configured.
- Expired or tampered tokens rejected.

Root causes
- Missing SECRET_KEY or misconfigured JWT algorithm.
- Invalid/expired token in Authorization header.
- Token claims missing required fields.

Resolution steps
1. Ensure SECRET_KEY is set and non-empty.
2. Confirm JWT_ALGORITHM matches server config.
3. Re-login to obtain a fresh token.
4. Validate token payload contains required claims.

Verification
- Use /api/v1/auth/me with valid token to confirm identity.
- Intentionally send expired/tampered token to verify rejection.

**Section sources**
- [backend/app/core/security.py:39-84](file://backend/app/core/security.py#L39-L84)
- [backend/app/api/dependencies.py:28-64](file://backend/app/api/dependencies.py#L28-L64)
- [backend/tests/test_authentication.py:63-180](file://backend/tests/test_authentication.py#L63-L180)

### API Endpoint Errors
Symptoms
- 404 Not Found for resources.
- 409 Conflict for duplicate or invalid state transitions.
- 503 Service Unavailable for transient DB errors.

Resolution steps
- For 404: Verify resource IDs and existence.
- For 409: Check business rules and idempotency keys if applicable.
- For 503: Retry after backoff; investigate DB connectivity.

Notes
- Encounters endpoints require specific roles; ensure correct Bearer token.

**Section sources**
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)
- [backend/app/api/v1/endpoints/encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)

### Frontend Rendering and State Management
Symptoms
- Protected pages redirect to login or unauthorized.
- Auth state not persisted across reloads.
- Role-based navigation not applied.

Resolution steps
1. Ensure token cookie is present after login.
2. Confirm auth store hydration completes before rendering protected routes.
3. Validate role mapping and allowed roles for each route.

Verification
- Open browser dev tools > Application > Cookies to inspect token.
- Check Zustand storage key for persisted auth state.
- Navigate to protected routes and confirm redirection logic.

**Section sources**
- [frontend/src/lib/auth.ts:76-87](file://frontend/src/lib/auth.ts#L76-L87)
- [frontend/src/stores/useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)
- [frontend/src/components/auth/ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)

### WebSocket Connection Failures
Symptoms
- Status pill shows “WS offline” or “connecting”.
- No real-time toasts or queue/bed updates.
- Frequent disconnects.

Resolution steps
1. Verify NEXT_PUBLIC_WS_URL or NEXT_PUBLIC_API_URL points to reachable backend.
2. Confirm socket path and transports are correct.
3. Check that at least one component acquires the socket; release when unmounted.
4. Observe reconnection behavior and delays.

Verification
- Use status indicator to see connection state.
- Trigger events and confirm toasts appear.
- Inspect network tab for WebSocket upgrade attempts.

**Section sources**
- [frontend/src/lib/realtime/socket-client.ts:5-51](file://frontend/src/lib/realtime/socket-client.ts#L5-L51)
- [frontend/src/lib/hooks/useWebSocket.ts:44-89](file://frontend/src/lib/hooks/useWebSocket.ts#L44-L89)
- [frontend/src/components/realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [frontend/src/components/status-indicators.tsx:15-57](file://frontend/src/components/status-indicators.tsx#L15-L57)

### Environment Configuration Issues
Symptoms
- Backend cannot start or connect to DB.
- Frontend cannot reach backend or WS.
- CORS errors in browser console.

Resolution steps
1. Set all required env vars in .env and ensure docker-compose loads them.
2. Confirm BACKEND_PORT and FRONTEND_PORT mappings.
3. Ensure NEXT_PUBLIC_API_URL and BACKEND_API_URL are correct for your environment.
4. Validate CORS origin allows the frontend URL.

Verification
- Access root endpoint to confirm API docs link.
- Load frontend and open network tab to verify proxied requests.

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:15-28](file://backend/app/core/config.py#L15-L28)
- [backend/app/main.py:17-23](file://backend/app/main.py#L17-L23)
- [frontend/src/app/api/backend/[...path]/route.ts:5-9](file://frontend/src/app/api/backend/[...path]/route.ts#L5-L9)

### Docker Container Networking Problems
Symptoms
- Backend cannot resolve POSTGRES_HOST.
- Frontend cannot fetch from backend.
- Services fail to start due to missing env vars.

Resolution steps
1. Ensure services are defined and depend_on relationships are correct.
2. Use host.docker.internal or service names consistently.
3. Map ports explicitly and avoid conflicts.
4. Mount volumes for hot reload during development.

Verification
- Run docker compose up and check logs for each service.
- Curl backend health endpoints from inside the container network.

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

### Service Dependency Failures
Symptoms
- Health endpoint reports DB unavailable.
- Protected endpoints return 503 intermittently.
- Frontend shows persistent loading or errors.

Resolution steps
1. Start dependencies first (database).
2. Verify health endpoints before proceeding.
3. Implement retries/backoff in client code where appropriate.
4. Monitor logs for transient failures and plan graceful degradation.

**Section sources**
- [backend/app/api/health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [backend/app/main.py:53-58](file://backend/app/main.py#L53-L58)

## Dependency Analysis
Key runtime dependencies and their interactions:

```mermaid
graph LR
A["Frontend Next.js"] --> |HTTP| B["FastAPI Routes"]
A --> |WebSocket| C["Socket.io Client"]
B --> D["JWT Security"]
B --> E["PostgreSQL Engine"]
D --> F["Settings (env)"]
E --> G["DB Schema & Tables"]
```

**Diagram sources**
- [frontend/src/app/api/backend/[...path]/route.ts:13-55](file://frontend/src/app/api/backend/[...path]/route.ts#L13-L55)
- [backend/app/core/security.py:39-84](file://backend/app/core/security.py#L39-L84)
- [backend/app/core/database.py:15-30](file://backend/app/core/database.py#L15-L30)
- [backend/app/core/config.py:15-49](file://backend/app/core/config.py#L15-L49)

**Section sources**
- [backend/app/api/dependencies.py:10-18](file://backend/app/api/dependencies.py#L10-L18)
- [backend/app/core/config.py:15-49](file://backend/app/core/config.py#L15-L49)

## Performance Considerations
- Use connection pooling and pool recycling to handle DB load spikes.
- Prefer request-scoped sessions to avoid long-lived connections.
- Debounce frequent UI updates and rely on TanStack Query invalidation for consistency.
- Keep WebSocket reconnection intervals reasonable to avoid thundering herds.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Database Connectivity
Likely symptoms
- 503 “Database connection is unavailable” from /health/database.
- 503 “Database operation is temporarily unavailable” on API calls.

Checklist
- Confirm POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD are set.
- Verify schema matches expected value.
- Ensure network connectivity between backend and database.

Commands
- curl http://localhost:8000/health/database
- docker compose logs backend

Resolution
- Fix env vars or network; restart backend if needed.

**Section sources**
- [backend/app/api/health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [backend/app/core/config.py:30-49](file://backend/app/core/config.py#L30-L49)
- [docker-compose.yml:10-17](file://docker-compose.yml#L10-L17)

### JWT Authentication
Likely symptoms
- 401 Unauthorized with WWW-Authenticate: Bearer.
- 503 “JWT authentication is not configured”.
- Token rejected as expired or tampered.

Checklist
- Ensure SECRET_KEY is set and non-empty.
- Confirm JWT_ALGORITHM matches server setting.
- Verify Authorization header format: Bearer <token>.
- Re-login to refresh token if expired.

Commands
- curl -X POST http://localhost:8000/api/v1/auth/login -H "Content-Type: application/json" -d '{"username":"...","password":"..."}'
- curl http://localhost:8000/api/v1/auth/me -H "Authorization: Bearer <token>"

Resolution
- Correct env configuration; re-authenticate; ensure claims include required fields.

**Section sources**
- [backend/app/core/security.py:39-84](file://backend/app/core/security.py#L39-L84)
- [backend/app/api/dependencies.py:28-64](file://backend/app/api/dependencies.py#L28-L64)
- [backend/tests/test_authentication.py:63-180](file://backend/tests/test_authentication.py#L63-L180)

### API Endpoints
Likely symptoms
- 404 Not Found for resources.
- 409 Conflict for invalid state or duplicates.
- 503 Service Unavailable for transient DB errors.

Checklist
- Validate resource IDs and existence.
- Check business rules for state transitions.
- Retry with backoff on 503.

Commands
- Test endpoints using Swagger /docs or curl.

Resolution
- Adjust inputs or workflow; address DB availability.

**Section sources**
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)
- [backend/app/api/v1/endpoints/encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)

### Frontend Rendering and State
Likely symptoms
- Redirect to login or unauthorized page.
- Auth state lost after reload.
- Role-based routes not enforced.

Checklist
- Confirm token cookie exists post-login.
- Ensure Zustand storage hydration completes.
- Validate role mapping and allowed roles per route.

Commands
- Open DevTools > Application > Cookies to inspect token.
- Check localStorage for auth store persistence.

Resolution
- Fix login flow to persist token; ensure protected route waits for hydration.

**Section sources**
- [frontend/src/lib/auth.ts:76-87](file://frontend/src/lib/auth.ts#L76-L87)
- [frontend/src/stores/useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)
- [frontend/src/components/auth/ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)

### WebSocket Real-Time
Likely symptoms
- Status pill shows “WS offline” or “connecting”.
- No toasts or live updates.
- Frequent disconnects.

Checklist
- Verify NEXT_PUBLIC_WS_URL or NEXT_PUBLIC_API_URL.
- Confirm socket path and transports.
- Ensure at least one component acquires the socket.

Commands
- Inspect network tab for WebSocket upgrade.
- Trigger events and observe toasts.

Resolution
- Correct URL/path; allow reconnection; ensure consumers acquire/release properly.

**Section sources**
- [frontend/src/lib/realtime/socket-client.ts:5-71](file://frontend/src/lib/realtime/socket-client.ts#L5-L71)
- [frontend/src/lib/hooks/useWebSocket.ts:44-89](file://frontend/src/lib/hooks/useWebSocket.ts#L44-L89)
- [frontend/src/components/realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [frontend/src/components/status-indicators.tsx:15-57](file://frontend/src/components/status-indicators.tsx#L15-L57)

### Environment and Docker
Likely symptoms
- Backend cannot start or connect to DB.
- Frontend cannot reach backend.
- CORS errors in browser.

Checklist
- Ensure all env vars are set and loaded by docker-compose.
- Confirm port mappings and service names.
- Validate CORS origin for frontend.

Commands
- docker compose up --build
- docker compose logs -f
- curl http://localhost:8000/

Resolution
- Fix env vars, ports, and CORS; restart services.

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/main.py:17-23](file://backend/app/main.py#L17-L23)
- [frontend/src/app/api/backend/[...path]/route.ts:5-9](file://frontend/src/app/api/backend/[...path]/route.ts#L5-L9)

## Conclusion
Most issues stem from environment configuration, network connectivity, and token lifecycle. Use the health endpoints to validate backend and database readiness, ensure JWT secrets and algorithms match, and verify frontend URLs and CORS settings. For real-time features, confirm WebSocket URLs and proper consumer lifecycle. The provided diagnostic commands and verification steps help quickly isolate and resolve problems.