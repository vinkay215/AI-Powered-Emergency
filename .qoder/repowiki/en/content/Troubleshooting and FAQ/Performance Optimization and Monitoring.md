# Performance Optimization and Monitoring

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [database.py](file://backend/app/core/database.py)
- [config.py](file://backend/app/core/config.py)
- [health.py](file://backend/app/api/health.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [next.config.ts](file://frontend/next.config.ts)
- [package.json](file://frontend/package.json)
- [query-provider.tsx](file://frontend/src/components/query-provider.tsx)
- [api-client.ts](file://frontend/src/services/api-client.ts)
- [useWebSocket.ts](file://frontend/src/lib/hooks/useWebSocket.ts)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [test_health.py](file://backend/tests/test_health.py)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)
10. [Appendices](#appendices)

## Introduction
This document provides performance optimization and monitoring guidance for the AI-Powered Emergency Triage System. It focuses on database query optimization, connection pooling configuration, indexing strategies, memory leak detection, garbage collection tuning, resource cleanup best practices, frontend rendering optimization, bundle size reduction, client-side caching, monitoring setup, load testing approaches, bottleneck identification, and scalability considerations tailored to high-traffic emergency department scenarios.

## Project Structure
The system consists of:
- Backend (FastAPI + SQLAlchemy): REST API, health checks, repository layer, and database engine/session management.
- Database (PostgreSQL): Schema with indexes and a dashboard view optimized for ED operations.
- Frontend (Next.js + React): Client-side state via TanStack Query, shared WebSocket hooks, and routing redirects.

```mermaid
graph TB
subgraph "Frontend"
Next["Next.js App"]
RQ["TanStack Query Cache"]
WS["WebSocket Hooks"]
end
subgraph "Backend"
FastAPI["FastAPI App"]
Health["Health Endpoints"]
Repo["Repository Layer"]
DBEngine["SQLAlchemy Engine"]
end
subgraph "Database"
PG["PostgreSQL"]
end
Next --> |HTTP /api/backend/*| FastAPI
Next --> |REST via api-client| FastAPI
Next --> |Realtime events| WS
FastAPI --> Health
FastAPI --> Repo
Repo --> DBEngine
DBEngine --> PG
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [emergency.py:66-429](file://backend/app/repositories/emergency.py#L66-L429)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [query-provider.tsx:14-29](file://frontend/src/components/query-provider.tsx#L14-L29)
- [useWebSocket.ts:25-89](file://frontend/src/lib/hooks/useWebSocket.ts#L25-L89)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [next.config.ts:3-27](file://frontend/next.config.ts#L3-L27)
- [package.json:20-37](file://frontend/package.json#L20-L37)

## Core Components
- FastAPI application with CORS and exception handlers for domain errors and database errors.
- SQLAlchemy engine configured with pool pre-ping and recycle settings; request-scoped sessions with rollback on error and explicit close.
- Health endpoints exposing application status and database connectivity with schema validation.
- Repository layer encapsulating transactional data access, integrity handling, and audit logging.
- Frontend uses TanStack Query for server-state caching and refetch policies, plus a shared WebSocket hook for real-time updates.

**Section sources**
- [main.py:17-58](file://backend/app/main.py#L17-L58)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [emergency.py:70-105](file://backend/app/repositories/emergency.py#L70-L105)
- [query-provider.tsx:14-29](file://frontend/src/components/query-provider.tsx#L14-L29)
- [useWebSocket.ts:25-89](file://frontend/src/lib/hooks/useWebSocket.ts#L25-L89)

## Architecture Overview
The runtime flow spans from the browser to PostgreSQL:
- The Next.js app performs HTTP requests through a centralized fetch wrapper and caches responses using TanStack Query.
- Real-time updates are handled by a shared socket.io-client instance managed via React hooks with acquire/release lifecycle.
- FastAPI routes delegate to repositories that execute parameterized queries via SQLAlchemy ORM.
- The database engine is tuned for connection reuse and staleness detection; health endpoints validate connectivity and schema.

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant Next as "Next.js App"
participant API as "FastAPI"
participant Repo as "EmergencyRepository"
participant DB as "PostgreSQL"
Browser->>Next : UI action
Next->>Next : TanStack Query cache check
alt Cache miss or stale
Next->>API : HTTP GET/POST /api/backend/...
API->>Repo : Call repository method
Repo->>DB : Execute SQL (ORM)
DB-->>Repo : Rows
Repo-->>API : Domain objects
API-->>Next : JSON response
Next->>Next : Update cache
else Cache hit
Next-->>Browser : Render cached data
end
```

**Diagram sources**
- [api-client.ts:5-16](file://frontend/src/services/api-client.ts#L5-L16)
- [query-provider.tsx:14-29](file://frontend/src/components/query-provider.tsx#L14-L29)
- [emergency.py:179-232](file://backend/app/repositories/emergency.py#L179-L232)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)

## Detailed Component Analysis

### Database Query Optimization and Indexing Strategy
- Existing indexes support frequent queries:
  - Users: role_id, email
  - Visits: patient_id, status, arrival_at
  - Predictions: visit_id
  - Queue entries: composite index on (status, priority_score ASC)
- A dashboard view aggregates visits with latest predictions, decisions, bed assignments, and queue position for efficient reads.
- Recommendations:
  - Add composite indexes for common filter/sort combinations (e.g., status + arrival_at).
  - Use covering indexes where feasible to avoid table lookups.
  - Ensure JSONB fields used in filtering have appropriate GIN indexes if queried frequently.
  - Validate query plans with EXPLAIN ANALYZE after adding indexes.

```mermaid
flowchart TD
Start(["Query Execution"]) --> IdentifyFilters["Identify WHERE/ORDER BY columns"]
IdentifyFilters --> CheckExisting{"Existing index covers?"}
CheckExisting --> |Yes| UseIndex["Use existing index"]
CheckExisting --> |No| DesignIndex["Design composite/indexed column set"]
DesignIndex --> ValidatePlan["EXPLAIN ANALYZE plan"]
ValidatePlan --> ApplyIndex["Apply migration"]
ApplyIndex --> Monitor["Monitor slow queries"]
UseIndex --> Monitor
```

**Diagram sources**
- [001_initial_ed_schema.sql:63-122](file://database/migrations/001_initial_ed_schema.sql#L63-L122)
- [001_initial_ed_schema.sql:175-210](file://database/migrations/001_initial_ed_schema.sql#L175-L210)

**Section sources**
- [001_initial_ed_schema.sql:63-122](file://database/migrations/001_initial_ed_schema.sql#L63-L122)
- [001_initial_ed_schema.sql:175-210](file://database/migrations/001_initial_ed_schema.sql#L175-L210)

### Connection Pooling Configuration
- Engine uses pool_pre_ping to detect stale connections and pool_recycle to rotate connections periodically.
- Request-scoped sessions ensure proper resource cleanup with rollback on exceptions and explicit close in finally block.
- Recommendations:
  - Tune pool_size and max_overflow based on expected concurrency and database capacity.
  - Set connect_timeout and statement_timeout at the driver level to prevent hanging connections.
  - Monitor pool utilization metrics and adjust recycling intervals under heavy load.

```mermaid
classDiagram
class Engine {
+create_engine(...)
+pool_pre_ping
+pool_recycle
}
class SessionLocal {
+bind
+autoflush
+expire_on_commit
}
class get_db {
+yield session
+rollback on error
+close in finally
}
Engine <.. SessionLocal : "bind"
SessionLocal <.. get_db : "creates"
```

**Diagram sources**
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)

**Section sources**
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [config.py:39-49](file://backend/app/core/config.py#L39-L49)

### Memory Leak Detection and Resource Cleanup
- Backend:
  - Sessions are closed in finally blocks; exceptions trigger rollback to avoid partial transactions.
  - Audit logging writes within transactions; ensure large payloads do not bloat memory.
- Frontend:
  - Shared WebSocket instance uses acquire/release pattern to prevent leaks across components.
  - Event listeners are attached and removed in effect cleanup to avoid dangling references.
- Recommendations:
  - Profile Python processes with memory profilers during load tests to identify leaks.
  - In Node/React, use heap snapshots to detect retained references in long-lived stores.
  - Avoid storing large datasets in global stores; prefer streaming or pagination.

**Section sources**
- [emergency.py:70-105](file://backend/app/repositories/emergency.py#L70-L105)
- [useWebSocket.ts:44-89](file://frontend/src/lib/hooks/useWebSocket.ts#L44-L89)

### Garbage Collection Tuning
- Python:
  - Adjust GC thresholds if long-running tasks accumulate many short-lived objects.
  - Use object tracking to identify cycles causing delayed reclamation.
- Node.js:
  - Tune --max-old-space-size for production builds; monitor heap growth under load.
  - Prefer immutable patterns and minimize closures capturing large scopes.

[No sources needed since this section provides general guidance]

### Frontend Rendering Optimization
- Server-state caching via TanStack Query reduces redundant network calls and improves perceived performance.
- StaleTime and refetchOnWindowFocus provide sensible defaults for dashboards; tune per endpoint based on update frequency.
- WebSocket hooks centralize connection lifecycle and event subscriptions to minimize re-renders.

```mermaid
flowchart TD
UI["Component Render"] --> CheckCache["TanStack Query cache"]
CheckCache --> |Hit| RenderCached["Render cached data"]
CheckCache --> |Miss/Stale| FetchData["Fetch via api-client"]
FetchData --> UpdateCache["Update cache & invalidate stale"]
UpdateCache --> ReRender["Re-render with fresh data"]
```

**Diagram sources**
- [query-provider.tsx:14-29](file://frontend/src/components/query-provider.tsx#L14-L29)
- [api-client.ts:5-16](file://frontend/src/services/api-client.ts#L5-L16)

**Section sources**
- [query-provider.tsx:14-29](file://frontend/src/components/query-provider.tsx#L14-L29)
- [useWebSocket.ts:25-89](file://frontend/src/lib/hooks/useWebSocket.ts#L25-L89)

### Bundle Size Reduction
- Dependencies include React, Next.js, Tailwind, and UI libraries; review tree-shaking and unused imports.
- Use Next.js build analysis to identify large modules and consider code splitting or lazy loading.
- Pin versions and remove dev dependencies from production bundles.

**Section sources**
- [package.json:20-37](file://frontend/package.json#L20-L37)

### Client-Side Caching Strategies
- TanStack Query handles deduplication, background refetches, and retries; configure per-query options for critical paths like queue and beds.
- For real-time data, combine WebSocket events with cache invalidation to keep UI consistent without polling.

**Section sources**
- [query-provider.tsx:14-29](file://frontend/src/components/query-provider.tsx#L14-L29)
- [useWebSocket.ts:68-89](file://frontend/src/lib/hooks/useWebSocket.ts#L68-L89)

### Monitoring Setup
- Application health:
  - /health returns service status.
  - /health/database validates database connectivity and schema alignment.
- Recommendations:
  - Expose Prometheus metrics for request latency, error rates, and DB pool usage.
  - Integrate structured logging with correlation IDs for tracing requests across services.
  - Configure uptime probes and alerting on degraded health checks.

```mermaid
sequenceDiagram
participant Probe as "Probe"
participant API as "FastAPI"
participant DB as "PostgreSQL"
Probe->>API : GET /health
API-->>Probe : {"status" : "ok"}
Probe->>API : GET /health/database
API->>DB : SELECT current_database(), current_schema(), ...
DB-->>API : Row
API-->>Probe : {"status" : "ok","database" : ...,"schema" : ...,"postgres_version" : ...}
```

**Diagram sources**
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)

**Section sources**
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [test_health.py:21-31](file://backend/tests/test_health.py#L21-L31)

### Load Testing Approaches and Bottleneck Identification
- Simulate high-concurrency triage workflows:
  - Create visits, assessments, predictions, queue entries, and bed assignments.
  - Measure p50/p95 latencies and error rates under sustained load.
- Identify bottlenecks:
  - Database: slow queries, lock contention, pool exhaustion.
  - Backend: CPU-bound processing, excessive logging, inefficient ORM queries.
  - Frontend: large payloads, excessive re-renders, unoptimized WebSocket handlers.
- Tools:
  - Use load testing tools to generate realistic traffic patterns.
  - Collect profiling data (APM, DB slow logs, Node heap snapshots).

[No sources needed since this section provides general guidance]

### Scalability Considerations
- Horizontal scaling:
  - Stateless API servers behind a load balancer; share no in-memory state except caches.
  - Database read replicas for dashboard views and reporting; write to primary.
- Data partitioning:
  - Consider time-based partitioning for audit logs and vital signs to improve maintenance and query performance.
- Resilience:
  - Circuit breakers for external services; retry with backoff for transient failures.
  - Graceful degradation when database is unavailable; return meaningful health status.

[No sources needed since this section provides general guidance]

## Dependency Analysis
Key runtime dependencies and their roles:
- FastAPI and Uvicorn serve HTTP requests efficiently.
- SQLAlchemy manages ORM interactions with PostgreSQL.
- Pydantic validates configurations and schemas.
- Frontend relies on Next.js, React, TanStack Query, and WebSocket client for real-time updates.

```mermaid
graph LR
FastAPI["FastAPI"] --> SQLAlchemy["SQLAlchemy"]
FastAPI --> Pydantic["Pydantic"]
NextJS["Next.js"] --> React["React"]
NextJS --> TanStack["TanStack Query"]
NextJS --> SocketIO["socket.io-client"]
SQLAlchemy --> Postgres["PostgreSQL"]
```

**Diagram sources**
- [requirements.txt:1-12](file://backend/requirements.txt#L1-L12)
- [package.json:20-37](file://frontend/package.json#L20-L37)

**Section sources**
- [requirements.txt:1-12](file://backend/requirements.txt#L1-L12)
- [package.json:20-37](file://frontend/package.json#L20-L37)

## Performance Considerations
- Database:
  - Prioritize indexed queries; avoid full table scans on large tables.
  - Use pagination and limit clauses for list endpoints.
  - Optimize dashboard view queries; add materialized views if necessary.
- Backend:
  - Keep sessions short; avoid holding locks longer than required.
  - Batch writes where possible; reduce round-trips.
  - Tune connection pool parameters based on observed concurrency.
- Frontend:
  - Leverage TanStack Query caching and refetch policies.
  - Minimize re-renders by memoizing expensive computations and stabilizing keys.
  - Debounce user inputs and coalesce WebSocket updates.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Health checks:
  - If /health/database fails, verify database credentials, schema, and connectivity.
  - Tests assert expected schema and version; use them to validate environment parity.
- Common issues:
  - 503 Service Unavailable indicates database operation failure; inspect pool exhaustion and timeouts.
  - 404/409/InvalidState errors map to domain constraints; review repository logic and input validation.
- Debugging steps:
  - Enable slow query logs in PostgreSQL.
  - Capture request traces with correlation IDs.
  - Inspect frontend cache invalidation and WebSocket event flows.

**Section sources**
- [health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [test_health.py:21-31](file://backend/tests/test_health.py#L21-L31)
- [main.py:29-58](file://backend/app/main.py#L29-L58)

## Conclusion
By optimizing database queries and indexing, configuring robust connection pooling, implementing effective frontend caching and real-time updates, and establishing comprehensive monitoring and load testing practices, the AI-Powered Emergency Triage System can sustain high-traffic emergency department workloads with predictable performance and reliability. Continuous profiling and iterative tuning are essential to maintain optimal performance as usage patterns evolve.

## Appendices

### Key Endpoints and Status Codes
- GET /health: Returns application status.
- GET /health/database: Validates database connectivity and schema; returns 503 on failure.
- Repository methods enforce integrity and state transitions; errors map to 404/409/503 as handled by the FastAPI exception handlers.

**Section sources**
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [main.py:29-58](file://backend/app/main.py#L29-L58)

### Frontend Routing Redirects
- Root shortcuts redirect to role-specific dashboards for improved UX.

**Section sources**
- [next.config.ts:3-27](file://frontend/next.config.ts#L3-L27)

### Wait Time Evaluation Logic
- ESI-based wait targets determine immediate/at-risk/breached statuses to guide prioritization.

**Section sources**
- [queue-targets.ts:40-78](file://frontend/src/lib/queue-targets.ts#L40-L78)