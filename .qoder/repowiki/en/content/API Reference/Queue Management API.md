# Queue Management API

<cite>
**Referenced Files in This Document**
- [routes.py](file://backend/app/api/routes.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [entities.py](file://backend/app/models/entities.py)
- [emergency_schemas.py](file://backend/app/schemas/emergency.py)
- [health.py](file://backend/app/api/health.py)
- [api.ts](file://frontend/src/services/api.ts)
- [useWebSocket.ts](file://frontend/src/lib/hooks/useWebSocket.ts)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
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
This document provides detailed API documentation for queue management endpoints that support patient prioritization, wait time optimization, and resource allocation in an emergency department context. It covers HTTP methods, URL patterns, request/response schemas, queue position updates, priority adjustments based on ESI levels, real-time queue status monitoring, bed assignment, resource availability checks, capacity management, and integration patterns with patient flow and resource scheduling systems. It also documents the real-time WebSocket event contract used by the frontend to receive live queue updates, critical alerts, and multi-user collaboration signals.

## Project Structure
The queue management functionality is implemented as a set of FastAPI routes under a protected router, backed by a repository layer that persists data to PostgreSQL via SQLAlchemy models. The frontend consumes REST endpoints and subscribes to WebSocket events to keep UI state synchronized.

```mermaid
graph TB
FE["Frontend (React + TanStack Query)"] --> |REST /api/v1/*| API["FastAPI Routes"]
API --> Repo["EmergencyRepository"]
Repo --> DB["PostgreSQL (ai_emergency_research schema)"]
FE --> |WebSocket events| WS["Realtime Events Contract"]
WS -.->|"alert:new, queue:updated, bed:updated"| FE
```

**Diagram sources**
- [routes.py:254-333](file://backend/app/api/routes.py#L254-L333)
- [emergency.py:375-591](file://backend/app/repositories/emergency.py#L375-L591)
- [entities.py:180-274](file://backend/app/models/entities.py#L180-L274)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)

**Section sources**
- [routes.py:1-334](file://backend/app/api/routes.py#L1-L334)
- [emergency.py:1-591](file://backend/app/repositories/emergency.py#L1-L591)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [events.ts:1-47](file://frontend/src/lib/realtime/events.ts#L1-L47)

## Core Components
- Queue Entry lifecycle: create, list, update (status transitions and waiting_seconds).
- Bed Management: list beds, assign beds, transition assignments.
- Alerts and Notifications: create alerts and notifications to drive real-time UX.
- Health and readiness: health probes for service and database.

Key responsibilities:
- Priority scoring uses ESI and waiting time weighted by an active queue policy.
- Queue ordering ranks higher priority scores first; ties broken by entry time.
- Bed assignments enforce state machine transitions and concurrency-safe updates.

**Section sources**
- [routes.py:254-333](file://backend/app/api/routes.py#L254-L333)
- [emergency.py:375-591](file://backend/app/repositories/emergency.py#L375-L591)
- [emergency_schemas.py:308-403](file://backend/app/schemas/emergency.py#L308-L403)
- [entities.py:180-274](file://backend/app/models/entities.py#L180-L274)

## Architecture Overview
The system exposes a REST API under /api/v1 for authenticated users. Each endpoint delegates to EmergencyRepository, which performs validation, persistence, and audit logging. Frontend components use TanStack Query for polling and WebSocket hooks for real-time updates.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "FastAPI /api/v1"
participant Repo as "EmergencyRepository"
participant DB as "PostgreSQL"
Client->>API : POST /visits/{visit_id}/queue
API->>Repo : create_queue_entry(visit_id, payload)
Repo->>DB : Insert QueueEntry, update visit.status
DB-->>Repo : persisted row
Repo-->>API : QueueEntryRead
API-->>Client : 201 Created + QueueEntryRead
Client->>API : GET /queue
API->>Repo : list_queue(limit)
Repo->>DB : Select ordered queue entries
DB-->>Repo : List<QueueEntry>
Repo-->>API : List<QueueEntryRead>
API-->>Client : 200 OK + Array
```

**Diagram sources**
- [routes.py:254-281](file://backend/app/api/routes.py#L254-L281)
- [emergency.py:375-453](file://backend/app/repositories/emergency.py#L375-L453)
- [entities.py:192-204](file://backend/app/models/entities.py#L192-L204)

## Detailed Component Analysis

### Queue Endpoints
- Create queue entry
  - Method: POST
  - Path: /api/v1/visits/{visit_id}/queue
  - Auth: Required (protected route)
  - Request body: QueueEntryCreate
  - Response: QueueEntryRead (201 Created)
  - Behavior: Resolves active queue policy, computes or accepts priority_score, sets status to waiting, updates visit status to queued.

- List queue
  - Method: GET
  - Path: /api/v1/queue
  - Query params: limit (default 100, range 1–500)
  - Response: Array of QueueEntryRead
  - Behavior: Returns entries with status in {waiting, called, exception}, ordered by priority_score desc (nulls last), then entered_at asc.

- Update queue entry
  - Method: PATCH
  - Path: /api/v1/queue/{queue_entry_id}
  - Request body: QueueEntryUpdate
  - Response: QueueEntryRead
  - Behavior: Updates status and optional waiting_seconds; sets closed_at when status becomes closed; audits changes.

Request/Response Schemas
- QueueEntryCreate fields:
  - policy_id: UUID | null
  - effective_esi: integer in [1..5]
  - waiting_seconds: integer >= 0
  - priority_score: decimal | null
  - reassessment_due_at: datetime | null
- QueueEntryUpdate fields:
  - status: one of {waiting, called, paused, in_treatment, closed, exception}
  - waiting_seconds: integer >= 0 | null
- QueueEntryRead fields:
  - queue_entry_id: UUID
  - visit_id: UUID
  - policy_id: UUID
  - effective_esi: integer | null
  - priority_score: decimal | null
  - waiting_seconds: integer
  - status: string
  - entered_at: datetime
  - closed_at: datetime | null
  - reassessment_due_at: datetime | null

Priority Calculation and Wait Time Optimization
- If priority_score is not provided, it is computed as:
  - (6 - effective_esi) * esi_weight + (waiting_seconds / 60) * waiting_time_weight
- Queue ordering favors higher priority_score; ties resolved by earlier entered_at.

Examples
- Enqueue a visit with ESI 3 and 120 seconds wait:
  - Body includes effective_esi=3, waiting_seconds=120; priority_score may be omitted to let server compute.
- Update queue entry to called:
  - Body includes status="called"; optionally adjust waiting_seconds if needed.

Real-time Queue Updates
- Event: queue:updated
- Purpose: Informs clients to refresh queue lists without polling.
- Frontend behavior: Invalidates cached queries for queue data.

**Section sources**
- [routes.py:254-281](file://backend/app/api/routes.py#L254-L281)
- [emergency.py:375-453](file://backend/app/repositories/emergency.py#L375-L453)
- [emergency_schemas.py:308-332](file://backend/app/schemas/emergency.py#L308-L332)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [realtime-alerts.tsx:67-73](file://frontend/src/components/realtime-alerts.tsx#L67-L73)

### Bed Assignment and Capacity Management
- List beds
  - Method: GET
  - Path: /api/v1/beds
  - Response: Array of EmergencyBedRead
  - Behavior: Returns active beds only.

- Assign bed
  - Method: POST
  - Path: /api/v1/beds/{bed_id}/assignments
  - Request body: BedAssignmentCreate
  - Response: BedAssignmentRead (201 Created)
  - Behavior: Validates bed availability and visit; prevents duplicate active assignments; updates bed status accordingly.

- Transition bed assignment
  - Method: PATCH
  - Path: /api/v1/bed-assignments/{assignment_id}
  - Request body: BedAssignmentTransition
  - Response: BedAssignmentRead
  - Behavior: Enforces allowed transitions (reserved -> occupied/released/cancelled; occupied -> released); updates timestamps and bed status; records actor and release notes.

Request/Response Schemas
- BedAssignmentCreate fields:
  - visit_id: UUID
  - assigned_by: UUID
  - status: one of {reserved, occupied}
- BedAssignmentTransition fields:
  - status: one of {occupied, released, cancelled}
  - actor_id: UUID
  - release_note: string | null
- EmergencyBedRead fields:
  - bed_id: UUID
  - bed_number: string
  - area: string | null
  - status: string
  - is_active: boolean
  - created_at: datetime
  - updated_at: datetime
- BedAssignmentRead fields:
  - assignment_id: UUID
  - bed_id: UUID
  - visit_id: UUID
  - status: string
  - assigned_at: datetime
  - patient_entered_at: datetime | null
  - patient_left_at: datetime | null
  - assigned_by: UUID
  - released_by: UUID | null
  - release_note: string | null

Concurrency and Integrity
- Uses row-level locking (SELECT ... FOR UPDATE) during assignment and transition to prevent race conditions.
- Audits all state changes with before/after snapshots.

Real-time Bed Updates
- Event: bed:updated
- Purpose: Notify clients to refresh bed grid and related queues.

**Section sources**
- [routes.py:284-310](file://backend/app/api/routes.py#L284-L310)
- [emergency.py:455-559](file://backend/app/repositories/emergency.py#L455-L559)
- [emergency_schemas.py:334-367](file://backend/app/schemas/emergency.py#L334-L367)
- [entities.py:206-229](file://backend/app/models/entities.py#L206-L229)
- [realtime-alerts.tsx:71-73](file://frontend/src/components/realtime-alerts.tsx#L71-L73)

### Alerts and Notifications
- Create alert
  - Method: POST
  - Path: /api/v1/alerts
  - Request body: AlertCreate
  - Response: AlertRead (201 Created)
  - Behavior: Creates alert linked to visit/prediction; severity drives real-time toast handling in frontend.

- Create notification
  - Method: POST
  - Path: /api/v1/notifications
  - Request body: NotificationCreate
  - Response: NotificationRead (201 Created)
  - Behavior: Persists notification with channel metadata; supports websocket/in_app/email/sms channels.

Request/Response Schemas
- AlertCreate fields:
  - visit_id: UUID
  - prediction_id: UUID | null
  - alert_key: string (min length 1, max 120)
  - alert_type: string (min length 1, max 60)
  - severity: one of {critical, high, warning, info}
  - esi_level: integer | null (1..5)
  - reason: string (min length 1)
- AlertRead fields:
  - alert_id: UUID
  - status: string
  - created_at: datetime
  - acknowledged_by: UUID | null
  - acknowledged_at: datetime | null
- NotificationCreate fields:
  - user_id: UUID
  - alert_id: UUID | null
  - visit_id: UUID | null
  - notification_type: string (min length 1, max 60)
  - title: string (min length 1, max 200)
  - message: string (min length 1)
  - channel: one of {websocket, in_app, email, sms}
- NotificationRead fields:
  - notification_id: UUID
  - status: string
  - created_at: datetime
  - delivered_at: datetime | null
  - read_at: datetime | null

Real-time Alert Handling
- Event: alert:new
- Frontend behavior: Shows toast with severity-based styling; invalidates queries.

**Section sources**
- [routes.py:313-330](file://backend/app/api/routes.py#L313-L330)
- [emergency.py:561-591](file://backend/app/repositories/emergency.py#L561-L591)
- [emergency_schemas.py:369-403](file://backend/app/schemas/emergency.py#L369-L403)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [realtime-alerts.tsx:36-53](file://frontend/src/components/realtime-alerts.tsx#L36-L53)

### Health and Readiness
- Health check
  - Method: GET
  - Path: /health
  - Response: { status: "ok" }

- Database health
  - Method: GET
  - Path: /health/database
  - Response: { status, database, schema, postgres_version }
  - Error: 503 if connection fails or schema mismatch.

**Section sources**
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)

## Architecture Overview
The queue management subsystem integrates with triage assessments, AI predictions, and clinical reviews to determine effective ESI and priority scores. Bed management ensures safe allocation and transitions. Real-time events synchronize UI across multiple users.

```mermaid
classDiagram
class QueuePolicy {
+UUID policy_id
+string name
+int version
+string formula_description
+Decimal esi_weight
+Decimal waiting_time_weight
+bool active
+datetime effective_from
}
class QueueEntry {
+UUID queue_entry_id
+UUID visit_id
+UUID policy_id
+int effective_esi
+Decimal priority_score
+int waiting_seconds
+string status
+datetime entered_at
+datetime closed_at
+datetime reassessment_due_at
}
class EmergencyBed {
+UUID bed_id
+string bed_number
+string area
+string status
+bool is_active
+datetime created_at
+datetime updated_at
}
class BedAssignment {
+UUID assignment_id
+UUID bed_id
+UUID visit_id
+string status
+datetime assigned_at
+datetime patient_entered_at
+datetime patient_left_at
+UUID assigned_by
+UUID released_by
+string release_note
}
QueueEntry --> QueuePolicy : "uses weights"
BedAssignment --> EmergencyBed : "references"
```

**Diagram sources**
- [entities.py:180-229](file://backend/app/models/entities.py#L180-L229)

## Detailed Component Analysis

### Queue Position Updates and Priority Adjustments
- Creating a queue entry establishes a position based on effective ESI and waiting time.
- Updating status to called or in_treatment reflects movement through the queue.
- Waiting seconds can be adjusted to reflect actual wait duration; this influences future priority calculations if re-evaluated.

```mermaid
flowchart TD
Start(["Create Queue Entry"]) --> ResolvePolicy["Resolve Active Queue Policy"]
ResolvePolicy --> ComputeScore{"priority_score provided?"}
ComputeScore --> |No| Calculate["Calculate score using ESI and waiting time weights"]
ComputeScore --> |Yes| UseProvided["Use provided priority_score"]
Calculate --> Persist["Persist QueueEntry with status=waiting"]
UseProvided --> Persist
Persist --> UpdateVisit["Set visit status to queued"]
UpdateVisit --> EmitEvent["Emit queue:updated"]
EmitEvent --> End(["Done"])
```

**Diagram sources**
- [emergency.py:375-419](file://backend/app/repositories/emergency.py#L375-L419)
- [routes.py:254-264](file://backend/app/api/routes.py#L254-L264)

**Section sources**
- [emergency.py:375-453](file://backend/app/repositories/emergency.py#L375-L453)
- [routes.py:254-281](file://backend/app/api/routes.py#L254-L281)

### Wait Time Targets and Status Evaluation
- Frontend defines target wait times per ESI level and evaluates current wait against thresholds to classify status as immediate, on_track, at_risk, or breached.
- ESI 1 implies immediate treatment; ESI 2 targets under 15 minutes; ESI 3–5 have increasing thresholds.

```mermaid
flowchart TD
Input(["ESI + waitMinutes"]) --> Target["Lookup targetMinutes by ESI"]
Target --> Immediate{"ESI == 1?"}
Immediate --> |Yes| ImmediateStatus["Return status=immediate"]
Immediate --> |No| Remaining["remaining = targetMinutes - waitMinutes"]
Remaining --> Breached{"remaining <= 0?"}
Breached --> |Yes| Breach["Return status=breached, overByMinutes"]
Breached --> |No| AtRisk{"waitMinutes >= 0.8 * targetMinutes?"}
AtRisk --> |Yes| Risk["Return status=at_risk, remainingMinutes"]
AtRisk --> |No| OnTrack["Return status=on_track, remainingMinutes"]
```

**Diagram sources**
- [queue-targets.ts:11-78](file://frontend/src/lib/queue-targets.ts#L11-L78)

**Section sources**
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)

### Bed Assignment State Machine
```mermaid
stateDiagram-v2
[*] --> reserved
reserved --> occupied : "patient enters"
reserved --> released : "cancel reservation"
reserved --> cancelled : "cancel reservation"
occupied --> released : "patient leaves"
released --> [*]
cancelled --> [*]
```

**Diagram sources**
- [emergency.py:509-559](file://backend/app/repositories/emergency.py#L509-L559)

**Section sources**
- [emergency.py:464-559](file://backend/app/repositories/emergency.py#L464-L559)

### Real-time WebSocket Events
- Event names defined in frontend contract:
  - alert:new
  - ai:prediction_ready
  - queue:updated
  - bed:updated
- Frontend hook pattern:
  - Establishes a shared socket connection with ref-counting.
  - Subscribes to events and invalidates relevant queries.
  - Displays toasts for alerts and prediction readiness.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant WS as "WebSocket Client"
participant BE as "Backend (future)"
FE->>WS : acquireSocket()
WS-->>FE : connected
FE->>WS : subscribe("queue : updated")
FE->>WS : subscribe("bed : updated")
FE->>WS : subscribe("alert : new")
Note over FE,BE : When backend emits events, FE invalidates caches and shows toasts
```

**Diagram sources**
- [useWebSocket.ts:44-89](file://frontend/src/lib/hooks/useWebSocket.ts#L44-L89)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [realtime-alerts.tsx:36-73](file://frontend/src/components/realtime-alerts.tsx#L36-L73)

**Section sources**
- [useWebSocket.ts:1-90](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L90)
- [events.ts:1-47](file://frontend/src/lib/realtime/events.ts#L1-L47)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

## Dependency Analysis
- Route layer depends on repository for business logic and persistence.
- Repository depends on SQLAlchemy models and Pydantic schemas for validation.
- Frontend depends on REST client functions and WebSocket hooks to consume data and events.

```mermaid
graph LR
Routes["FastAPI Routes"] --> Repo["EmergencyRepository"]
Repo --> Models["SQLAlchemy Models"]
Repo --> Schemas["Pydantic Schemas"]
FE["Frontend Services"] --> Routes
FE --> Hooks["WebSocket Hooks"]
```

**Diagram sources**
- [routes.py:1-46](file://backend/app/api/routes.py#L1-L46)
- [emergency.py:1-47](file://backend/app/repositories/emergency.py#L1-L47)
- [entities.py:1-33](file://backend/app/models/entities.py#L1-L33)
- [emergency_schemas.py:1-15](file://backend/app/schemas/emergency.py#L1-L15)
- [api.ts:1-18](file://frontend/src/services/api.ts#L1-L18)
- [useWebSocket.ts:1-23](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L23)

**Section sources**
- [routes.py:1-46](file://backend/app/api/routes.py#L1-L46)
- [emergency.py:1-47](file://backend/app/repositories/emergency.py#L1-L47)
- [entities.py:1-33](file://backend/app/models/entities.py#L1-L33)
- [emergency_schemas.py:1-15](file://backend/app/schemas/emergency.py#L1-L15)
- [api.ts:1-18](file://frontend/src/services/api.ts#L1-L18)
- [useWebSocket.ts:1-23](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L23)

## Performance Considerations
- Queue listing uses indexed ordering by priority_score and entered_at; consider adding indexes on these columns for large queues.
- Bed assignment and transition use row-level locks to prevent races; ensure transactions are short-lived.
- Frontend uses TanStack Query with no-store caching for dynamic endpoints to avoid stale data.
- WebSocket events reduce polling overhead by pushing updates for queue and bed changes.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Authentication failures:
  - Ensure valid bearer token is included; 401/403 responses trigger frontend auth clearing and redirect to login.
- Database connectivity:
  - /health/database returns 503 if connection fails or schema mismatch; verify configuration and migrations.
- Queue entry not found:
  - PATCH to queue/{id} returns error if entry does not exist; verify ID and status transitions.
- Bed not available:
  - Assign bed fails if bed status is not available; check bed list and existing assignments.
- Realtime events:
  - If no events received, confirm WebSocket connection status and event subscriptions; frontend falls back to polling via queries.

**Section sources**
- [health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [emergency.py:431-453](file://backend/app/repositories/emergency.py#L431-L453)
- [emergency.py:464-559](file://backend/app/repositories/emergency.py#L464-L559)
- [useWebSocket.ts:30-61](file://frontend/src/lib/hooks/useWebSocket.ts#L30-L61)

## Conclusion
The queue management API provides robust endpoints for creating, listing, and updating queue entries with ESI-driven priority scoring and wait time optimization. Bed management enforces safe allocation and state transitions with concurrency controls. Real-time events enable collaborative, live updates across the interface. Integrating with patient flow and resource scheduling systems is facilitated through clear schemas, audited operations, and predictable event contracts.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Endpoint Reference
- Queue
  - POST /api/v1/visits/{visit_id}/queue -> QueueEntryRead
  - GET /api/v1/queue?limit=N -> List<QueueEntryRead>
  - PATCH /api/v1/queue/{queue_entry_id} -> QueueEntryRead
- Beds
  - GET /api/v1/beds -> List<EmergencyBedRead>
  - POST /api/v1/beds/{bed_id}/assignments -> BedAssignmentRead
  - PATCH /api/v1/bed-assignments/{assignment_id} -> BedAssignmentRead
- Alerts and Notifications
  - POST /api/v1/alerts -> AlertRead
  - POST /api/v1/notifications -> NotificationRead
- Health
  - GET /health -> { status }
  - GET /health/database -> { status, database, schema, postgres_version }

**Section sources**
- [routes.py:254-333](file://backend/app/api/routes.py#L254-L333)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)

### Frontend Integration Notes
- Use api.ts functions to call endpoints; they handle JSON serialization and error propagation.
- Subscribe to WebSocket events via useWebSocket hooks; invalidate queries on queue/bed updates.
- Apply ESI wait targets from queue-targets.ts to compute wait status and display appropriate indicators.

**Section sources**
- [api.ts:146-152](file://frontend/src/services/api.ts#L146-L152)
- [api.ts:265-303](file://frontend/src/services/api.ts#L265-L303)
- [useWebSocket.ts:44-89](file://frontend/src/lib/hooks/useWebSocket.ts#L44-L89)
- [queue-targets.ts:11-78](file://frontend/src/lib/queue-targets.ts#L11-L78)