# Monitoring and Logging

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [health.py](file://backend/app/api/health.py)
- [config.py](file://backend/app/core/config.py)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [package.json](file://frontend/package.json)
- [requirements.txt](file://backend/requirements.txt)
- [SEQUENCE_DIAGRAM.md](file://docs/architecture/SEQUENCE_DIAGRAM.md)
- [PROJECT_SPEC_FOR_DATABASE.md](file://PROJECT_SPEC_FOR_DATABASE.md)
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
This document provides comprehensive monitoring and logging guidance for the AI-Powered Emergency Triage System. It covers health check endpoints, application metrics collection strategies, performance monitoring, structured logging across backend and frontend, log aggregation and analysis, alerting mechanisms, error tracking, user experience monitoring, dashboard setup, notifications, distributed tracing, security monitoring, audit logging for compliance, and performance profiling tools. The content is grounded in the existing codebase and design documents, with recommendations to extend observability as the system evolves.

## Project Structure
The system consists of:
- Backend API (FastAPI) exposing health probes and business endpoints.
- Frontend (Next.js) with real-time alerts and WebSocket event contracts.
- Database layer with planned audit logging capabilities.

```mermaid
graph TB
subgraph "Backend"
A["FastAPI App<br/>main.py"]
B["Health Endpoints<br/>api/health.py"]
C["Settings<br/>core/config.py"]
end
subgraph "Frontend"
D["Realtime Alerts UI<br/>components/realtime-alerts.tsx"]
E["Event Contract<br/>lib/realtime/events.ts"]
end
subgraph "Database"
F["PostgreSQL"]
end
A --> B
A --> C
D --> E
A --> F
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)

## Core Components
- Health checks:
  - Application readiness probe returning a simple status.
  - Database health probe validating connectivity, schema, and version.
- Realtime alerts:
  - Frontend component that listens to WebSocket events and renders toast notifications.
  - Event contract defining event names and payloads for cross-component consistency.
- Configuration:
  - Centralized settings loaded from environment variables, including database connection details.

Key responsibilities:
- Provide reliable liveness/readiness signals for orchestration platforms.
- Surface critical clinical alerts to users in near real time.
- Keep runtime configuration centralized and secure.

**Section sources**
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)

## Architecture Overview
The monitoring and logging architecture integrates health probes, real-time alerts, and future extensibility for metrics, logs, and tracing.

```mermaid
sequenceDiagram
participant Orchestrator as "Orchestrator / Load Balancer"
participant API as "FastAPI App<br/>main.py"
participant Health as "Health Router<br/>api/health.py"
participant DB as "PostgreSQL"
participant FE as "Frontend<br/>realtime-alerts.tsx"
participant Events as "Event Contract<br/>events.ts"
Orchestrator->>API : GET /health
API->>Health : route to health_check()
Health-->>Orchestrator : {"status" : "ok"}
Orchestrator->>API : GET /health/database
API->>Health : route to database_health()
Health->>DB : SELECT current_database(), ...
DB-->>Health : row
Health-->>Orchestrator : {"status" : "ok","database" : ...}
Note over FE,Events : Frontend subscribes to realtime events defined by events.ts
FE->>FE : listen to REALTIME_EVENTS.alertNew
FE->>FE : classifyAlert(payload) -> toast
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)

## Detailed Component Analysis

### Health Check Endpoints
- Liveness probe:
  - Endpoint returns a minimal status object indicating the process is alive.
- Readiness probe:
  - Endpoint validates database connectivity, expected schema, and reports Postgres version.
  - Returns service unavailable on errors or unexpected schema.

Operational usage:
- Configure orchestrators (e.g., Kubernetes) to poll these endpoints at appropriate intervals.
- Use response codes and bodies to drive rolling restarts or traffic draining.

```mermaid
flowchart TD
Start(["Request /health or /health/database"]) --> Route["Route to health router"]
Route --> Type{"Endpoint type?"}
Type --> |/health| ReturnOK["Return {status: ok}"]
Type --> |/health/database| ConnectDB["Execute DB query"]
ConnectDB --> Success{"Query success?"}
Success --> |Yes| ValidateSchema["Validate schema matches config"]
ValidateSchema --> SchemaOK{"Schema OK?"}
SchemaOK --> |Yes| ReturnDBOK["Return {status: ok, database, schema, postgres_version}"]
SchemaOK --> |No| Return503["Return 503 Service Unavailable"]
Success --> |No| Return503
```

**Diagram sources**
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [config.py:30-35](file://backend/app/core/config.py#L30-L35)

**Section sources**
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [config.py:30-35](file://backend/app/core/config.py#L30-L35)

### Realtime Alerts and User Experience Monitoring
- Event contract defines consistent event names and payload shapes for alerts, predictions, queue updates, and bed updates.
- Frontend component mounts once, maintains a single socket connection, and centralizes alert handling:
  - Critical alerts (ESI 1–2 or severity=critical) render prominent toasts.
  - Prediction-ready events render success toasts with concise descriptions.
  - Queue and bed updates invalidate relevant caches to keep UI fresh.

User experience monitoring recommendations:
- Track toast visibility and dismissal rates to measure alert effectiveness.
- Correlate alert frequency with wait times and triage outcomes.

```mermaid
sequenceDiagram
participant WS as "WebSocket Hub"
participant FE as "Frontend<br/>realtime-alerts.tsx"
participant EVT as "Event Contract<br/>events.ts"
participant UI as "Toast UI"
WS-->>FE : "alert : new" + payload
FE->>EVT : classifyAlert(payload)
EVT-->>FE : ClassifiedAlert
FE->>UI : toast.error/warning(id, title, description)
FE->>FE : invalidateQueries()
```

**Diagram sources**
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)

**Section sources**
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)

### Structured Logging Strategy
Current state:
- No explicit logging library is configured in the backend dependencies.
- Frontend uses toast notifications for immediate user feedback but does not include an analytics/logging SDK in dependencies.

Recommended implementation:
- Backend:
  - Integrate a structured logger (e.g., Python standard logging with JSON formatter or a dedicated library).
  - Emit per-request logs with correlation IDs, method, path, status, latency, user context (when available), and error stack traces.
  - Add middleware to capture request/response metadata and exceptions uniformly.
- Frontend:
  - Capture client-side errors, network failures, and slow requests using a lightweight telemetry library.
  - Include page name, component, operation, duration, and error context in logs.
  - Ensure PII is sanitized before sending logs.

Log aggregation and analysis:
- Ship backend logs to a centralized system (e.g., Elasticsearch/OpenSearch, Loki, or cloud-native logging).
- Aggregate frontend logs via a web beacon or SDK endpoint that forwards to the same backend.
- Define indexes and retention policies; set up dashboards for error rates, latency percentiles, and top failing endpoints.

**Section sources**
- [requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [package.json:20-38](file://frontend/package.json#L20-L38)

### Metrics Collection and Performance Monitoring
Current state:
- No built-in metrics endpoints are present.

Recommended approach:
- Expose Prometheus-compatible metrics:
  - Request rate, latency histogram, error rate, active connections, DB pool size, and queue lengths.
- Instrument key operations:
  - Health checks, triage prediction calls, database queries, and WebSocket event publishing.
- Collect OS-level metrics:
  - CPU, memory, disk I/O, and network throughput via node exporters or platform integrations.

Performance monitoring strategies:
- Set SLOs for triage prediction latency and queue processing time.
- Alert on p95/p99 latency breaches and error rate spikes.
- Profile hot paths during load tests to identify bottlenecks.

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)

### Alerting Mechanisms and Error Tracking
Current state:
- Frontend displays critical alerts based on realtime events.
- Backend returns HTTP 503 for database unavailability.

Recommended enhancements:
- Backend:
  - Emit structured error events with severity levels.
  - Integrate an error tracking service to capture exceptions, stack traces, and context.
- Frontend:
  - Report unhandled exceptions and failed network requests to the error tracker.
  - Track toast interactions to detect alert fatigue or missed critical alerts.

Alert routing:
- Route critical alerts to incident channels (e.g., PagerDuty, Opsgenie) with runbooks.
- Use progressive escalation for sustained outages or high error rates.

**Section sources**
- [health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [realtime-alerts.tsx:36-53](file://frontend/src/components/realtime-alerts.tsx#L36-L53)

### Distributed Tracing for Microservices Communication
Current state:
- No tracing instrumentation is visible in the codebase.

Recommended implementation:
- Adopt OpenTelemetry for end-to-end tracing:
  - Propagate trace context across HTTP and WebSocket boundaries.
  - Capture spans for API handlers, DB queries, and AI inference calls.
- Visualize traces in a tracing backend (e.g., Jaeger, Tempo) to diagnose latency and failures.

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)

### Security Monitoring and Audit Logging for Compliance
Planned capabilities:
- Audit logging for sensitive data changes and user actions.
- Capture actor identity, action type, affected records, old/new values, IP, user agent, and timestamp.

Implementation guidance:
- Enforce audit triggers or application-level hooks around write operations.
- Store audit logs in a tamper-evident store with strict access controls.
- Integrate SIEM for anomaly detection and compliance reporting.

**Section sources**
- [SEQUENCE_DIAGRAM.md:124-133](file://docs/architecture/SEQUENCE_DIAGRAM.md#L124-L133)
- [PROJECT_SPEC_FOR_DATABASE.md:321-337](file://PROJECT_SPEC_FOR_DATABASE.md#L321-L337)

### Performance Profiling Tools
Recommendations:
- Backend:
  - Use sampling profilers (e.g., cProfile, py-spy) to identify hotspots.
  - Enable async profiling for IO-bound tasks.
- Frontend:
  - Use browser DevTools Performance panel and React Profiler to analyze rendering costs.
  - Monitor bundle size and lazy-load heavy components.

Integration:
- Periodically run profiling under realistic loads and compare results across releases.
- Store profiles in a shared repository for trend analysis.

[No sources needed since this section provides general guidance]

## Dependency Analysis
The monitoring and logging features depend on core services and external libraries.

```mermaid
graph LR
Main["FastAPI App<br/>main.py"] --> Health["Health Router<br/>api/health.py"]
Main --> Config["Settings<br/>core/config.py"]
FE["Frontend<br/>realtime-alerts.tsx"] --> Events["Event Contract<br/>events.ts"]
FE --> Socket["socket.io-client"]
Main --> DB["PostgreSQL"]
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [package.json:32-33](file://frontend/package.json#L32-L33)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [package.json:32-33](file://frontend/package.json#L32-L33)

## Performance Considerations
- Health checks should be lightweight and fast to avoid false negatives.
- Avoid synchronous blocking in alert handlers; prefer asynchronous processing.
- Cache frequently accessed configuration and reduce DB round-trips where safe.
- Rate-limit alert emissions to prevent alert storms.
- Use pagination and selective field retrieval for large datasets.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Health endpoint returns 503:
  - Verify database credentials and schema match configuration.
  - Check network connectivity and firewall rules.
- Realtime alerts not appearing:
  - Confirm WebSocket connection is established.
  - Validate event names and payload structure against the event contract.
  - Ensure Toaster is mounted and not suppressed by global settings.
- High error rates:
  - Inspect structured logs for stack traces and context.
  - Correlate with metrics and traces to locate bottlenecks.

**Section sources**
- [health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [realtime-alerts.tsx:36-75](file://frontend/src/components/realtime-alerts.tsx#L36-L75)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)

## Conclusion
The system currently provides essential health probes and a robust frontend alerting mechanism aligned with a well-defined event contract. To achieve comprehensive observability, implement structured logging, metrics collection, distributed tracing, and audit logging as outlined. These additions will enable proactive monitoring, faster incident response, and compliance assurance for clinical workflows.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Dashboard Setup Guidance
- Create dashboards for:
  - Request rate, latency percentiles, error rates.
  - Health check success/failure trends.
  - Realtime alert volume and severity distribution.
  - Database connection pool utilization and query latency.
- Use panels to correlate alerts with performance regressions.

[No sources needed since this section provides general guidance]

### Notification Configuration
- Define alert rules based on SLO breaches and error thresholds.
- Route critical alerts to on-call systems with runbooks.
- Implement notification fatigue controls (deduplication, suppression windows).

[No sources needed since this section provides general guidance]