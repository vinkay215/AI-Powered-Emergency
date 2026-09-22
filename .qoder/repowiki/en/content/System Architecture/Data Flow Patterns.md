# Data Flow Patterns

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [database.py](file://backend/app/core/database.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [entities.py](file://backend/app/models/entities.py)
- [encounter.py](file://backend/app/schemas/encounter.py)
- [inference_readiness.py](file://backend/app/validators/inference_readiness.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [002_patient_encounter_api.sql](file://database/migrations/002_patient_encounter_api.sql)
- [api.ts](file://frontend/src/services/api.ts)
- [triage-schema.ts](file://frontend/src/lib/triage-schema.ts)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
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
This document explains the end-to-end data flow patterns in the AI-Powered Emergency Triage System, from patient registration through AI-powered triage prediction to final disposition decisions. It covers event-driven real-time updates, validation and transformation pipelines between frontend and backend, caching strategies, consistency models, conflict resolution, concurrency controls, audit logging, and schema evolution via migrations.

## Project Structure
The system is organized into:
- Frontend (Next.js): UI components, client-side validation, API client, and real-time alerting.
- Backend (FastAPI): REST endpoints, services, repositories, Pydantic schemas, SQLAlchemy models, and database configuration.
- Database (PostgreSQL): Migrations defining the ED schema, indexes, constraints, and views.

```mermaid
graph TB
subgraph "Frontend"
FE_API["api.ts"]
FE_SCHEMA["triage-schema.ts"]
FE_RT["realtime-alerts.tsx"]
end
subgraph "Backend"
APP_MAIN["main.py"]
ROUTE_ENC["encounters.py"]
SVC_ENC["encounter_service.py"]
REPO_EM["emergency.py"]
SCHEMA_ENC["encounter.py"]
VALID_INF["inference_readiness.py"]
MODELS_ENT["entities.py"]
DB_CONF["database.py"]
end
subgraph "Database"
MIG1["001_initial_ed_schema.sql"]
MIG2["002_patient_encounter_api.sql"]
end
FE_API --> ROUTE_ENC
FE_SCHEMA --> FE_API
FE_RT --> FE_API
ROUTE_ENC --> SVC_ENC
SVC_ENC --> REPO_EM
REPO_EM --> MODELS_ENT
MODELS_ENT --> DB_CONF
DB_CONF --> MIG1
DB_CONF --> MIG2
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [database.py:15-42](file://backend/app/core/database.py#L15-L42)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [database.py:15-42](file://backend/app/core/database.py#L15-L42)

## Core Components
- Schemas and validation: Pydantic schemas enforce ranges, normalization, and completeness for vital signs and encounter data; Zod validates intake forms on the frontend.
- Services: Encapsulate transactional business logic, compute readiness flags, and persist changes with audit logs.
- Repositories: Provide domain-safe data access, enforce state transitions, handle conflicts, and emit audit events.
- Models: Map to PostgreSQL tables with constraints, defaults, and relationships.
- Real-time alerts: Frontend listens to server events to update UI and invalidate caches.

**Section sources**
- [encounter.py:31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [triage-schema.ts:1-25](file://frontend/src/lib/triage-schema.ts#L1-L25)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

## Architecture Overview
The request lifecycle flows through FastAPI routes to services and repositories, which interact with SQLAlchemy models backed by PostgreSQL. The frontend performs client-side validation, calls the API, and subscribes to real-time events to keep multiple clients synchronized.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant API as "FastAPI Router"
participant SVC as "EncounterService"
participant REP as "EmergencyRepository"
participant DB as "PostgreSQL"
FE->>API : POST /encounters (validated payload)
API->>SVC : create_patient_encounter(data, nurse_id)
SVC->>DB : insert Patient/Visit/Symptoms/Vitals
SVC->>DB : write AuditLog
SVC-->>API : EncounterResponse
API-->>FE : 201 Created + JSON
Note over FE,DB : Subsequent reads/predictions/queue updates follow similar paths
```

**Diagram sources**
- [encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [emergency.py:217-232](file://backend/app/repositories/emergency.py#L217-L232)
- [entities.py:64-134](file://backend/app/models/entities.py#L64-L134)

## Detailed Component Analysis

### Patient Registration and Intake Data Pipeline
- Frontend validation: Zod enforces required fields and ranges for intake form values.
- API request: Frontend sends a structured payload to the backend via api.ts.
- Schema validation: Pydantic normalizes inputs (e.g., biological sex), strips whitespace, and validates vital sign ranges and relationships.
- Service logic: Creates or updates patient records, encounter, symptoms, and vital signs; computes readiness for inference based on completeness; writes audit log; commits transaction.
- Repository layer: Ensures integrity constraints and emits audit events for compliance.

```mermaid
flowchart TD
Start(["Intake Form Submit"]) --> ValidateFE["Frontend Zod Validation"]
ValidateFE --> |Valid| SendAPI["POST /encounters"]
ValidateFE --> |Invalid| ShowErrors["Show Field Errors"]
SendAPI --> ValidateSchema["Pydantic Validation & Normalization"]
ValidateSchema --> |Valid| CreateSvc["Create Patient/Visit/Symptoms/Vitals"]
ValidateSchema --> |Invalid| Return422["Return 422 Unprocessable Entity"]
CreateSvc --> ComputeReadiness["Compute is_ready_for_inference"]
ComputeReadiness --> WriteAudit["Write AuditLog"]
WriteAudit --> Commit["Commit Transaction"]
Commit --> Respond["Return EncounterResponse"]
```

**Diagram sources**
- [triage-schema.ts:1-25](file://frontend/src/lib/triage-schema.ts#L1-L25)
- [api.ts:98-114](file://frontend/src/services/api.ts#L98-L114)
- [encounter.py:31-124](file://backend/app/schemas/encounter.py#L31-L124)
- [encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)

**Section sources**
- [triage-schema.ts:1-25](file://frontend/src/lib/triage-schema.ts#L1-L25)
- [api.ts:98-114](file://frontend/src/services/api.ts#L98-L114)
- [encounter.py:31-124](file://backend/app/schemas/encounter.py#L31-L124)
- [encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)

### Vital Signs Collection and Readiness Evaluation
- Input: Partial or complete vital signs are accepted; optional fields are allowed during intake.
- Validation: Pydantic enforces numeric ranges and ensures diastolic < systolic.
- Readiness: Service checks completeness of latest vital snapshot; repository-level validator also evaluates inference readiness using required fields and validation status.
- Outcome: Encounter’s readiness flag is updated to indicate whether AI inference can proceed.

```mermaid
flowchart TD
VSInput["Vital Signs Input"] --> RangeCheck["Range & Relationship Checks"]
RangeCheck --> |Pass| LatestVS["Identify Latest Snapshot"]
RangeCheck --> |Fail| Reject["Reject Invalid Vitals"]
LatestVS --> RequiredFields["Check Required Fields"]
RequiredFields --> |All Present| ReadyTrue["Set ready_for_inference = true"]
RequiredFields --> |Missing| ReadyFalse["Set ready_for_inference = false"]
```

**Diagram sources**
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [inference_readiness.py:13-65](file://backend/app/validators/inference_readiness.py#L13-L65)
- [encounter_service.py:50-65](file://backend/app/services/encounter_service.py#L50-L65)

**Section sources**
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [inference_readiness.py:13-65](file://backend/app/validators/inference_readiness.py#L13-L65)
- [encounter_service.py:50-65](file://backend/app/services/encounter_service.py#L50-L65)

### AI-Powered Triage Prediction and Clinical Review
- Prerequisite: Assessment must be marked ready for inference; repository enforces this before saving predictions.
- Prediction creation: Saves model version, predicted ESI, confidence, input snapshot, and XAI explanation; marks assessment as processed.
- Clinical review: Doctor confirms or overrides AI prediction with constraints ensuring valid decision semantics; visit status transitions accordingly.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant API as "FastAPI Router"
participant REP as "EmergencyRepository"
participant DB as "PostgreSQL"
FE->>API : POST /triage-assessments/{id}/ai-predictions
API->>REP : create_prediction(assessment_id, payload)
REP->>DB : Check assessment.ready_for_inference
REP->>DB : Insert AiPrediction
REP->>DB : Update assessment.ready_for_inference = true
REP-->>API : AiPrediction
API-->>FE : 201 Created
FE->>API : POST /ai-predictions/{id}/clinical-review
API->>REP : create_review(prediction_id, payload)
REP->>DB : Enforce decision constraints
REP->>DB : Update visit.status = awaiting_review
REP-->>API : ClinicalReview
API-->>FE : 201 Created
```

**Diagram sources**
- [emergency.py:306-373](file://backend/app/repositories/emergency.py#L306-L373)
- [entities.py:136-178](file://backend/app/models/entities.py#L136-L178)

**Section sources**
- [emergency.py:306-373](file://backend/app/repositories/emergency.py#L306-L373)
- [entities.py:136-178](file://backend/app/models/entities.py#L136-L178)

### Queue Management and Priority Scoring
- Entry creation: Computes priority score using effective ESI and waiting time weighted by active policy; sets visit status to queued.
- Listing: Returns entries ordered by priority score and arrival time for display.
- Updates: Transitions queue entry statuses while auditing changes.

```mermaid
flowchart TD
QStart["Enqueue Visit"] --> PolicyLookup["Find Active Queue Policy"]
PolicyLookup --> ScoreCalc["priority_score = f(effective_esi, waiting_seconds)"]
ScoreCalc --> InsertEntry["Insert QueueEntry"]
InsertEntry --> UpdateVisit["Update visit.status = queued"]
UpdateVisit --> AuditQ["Audit QUEUE_ENTRY_CREATED"]
AuditQ --> QEnd["Return QueueEntry"]
```

**Diagram sources**
- [emergency.py:375-429](file://backend/app/repositories/emergency.py#L375-L429)
- [entities.py:180-204](file://backend/app/models/entities.py#L180-L204)

**Section sources**
- [emergency.py:375-429](file://backend/app/repositories/emergency.py#L375-L429)
- [entities.py:180-204](file://backend/app/models/entities.py#L180-L204)

### Bed Assignment and State Transitions
- Assignment: Uses row-level locking to ensure consistent bed state; prevents duplicate active assignments per visit.
- Transition: Enforces allowed state machine transitions; updates timestamps and release notes; audits changes.

```mermaid
flowchart TD
AssignStart["Assign Bed"] --> LockBed["SELECT ... FOR UPDATE"]
LockBed --> CheckAvail{"Bed available?"}
CheckAvail --> |No| Conflict["Raise InvalidStateError"]
CheckAvail --> |Yes| CheckVisit{"Visit has active assignment?"}
CheckVisit --> |Yes| Conflict
CheckVisit --> |No| CreateAssignment["Create BedAssignment"]
CreateAssignment --> UpdateBed["Update bed.status"]
UpdateBed --> AuditBed["Audit BED_ASSIGNED"]
AuditBed --> AssignEnd["Return Assignment"]
```

**Diagram sources**
- [emergency.py:464-507](file://backend/app/repositories/emergency.py#L464-L507)
- [entities.py:206-229](file://backend/app/models/entities.py#L206-L229)

**Section sources**
- [emergency.py:464-507](file://backend/app/repositories/emergency.py#L464-L507)
- [entities.py:206-229](file://backend/app/models/entities.py#L206-L229)

### Event-Driven Real-Time Updates and Client Synchronization
- Frontend subscribes to real-time events and invalidates TanStack Query caches upon receiving updates for alerts, predictions, queues, and beds.
- Toast notifications provide immediate feedback; critical alerts are highlighted.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant RT as "RealtimeAlerts"
participant Q as "TanStack Query"
RT->>RT : useSocketConnection()
RT->>FE : listen(alert : new)
FE->>Q : invalidateQueries()
RT->>FE : listen(ai : prediction_ready)
FE->>Q : invalidateQueries()
RT->>FE : listen(queue : updated)
FE->>Q : invalidateQueries({queryKey : queue})
RT->>FE : listen(bed : updated)
FE->>Q : invalidateQueries({queryKey : beds})
```

**Diagram sources**
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

**Section sources**
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

## Dependency Analysis
- Frontend depends on backend REST APIs and real-time events for live synchronization.
- Backend routes depend on services; services depend on repositories; repositories depend on SQLAlchemy models and database constraints.
- Database migrations define schema evolution and constraints that underpin data integrity.

```mermaid
graph LR
FE_API["frontend/src/services/api.ts"] --> ENC_ROUTES["backend/app/api/v1/endpoints/encounters.py"]
ENC_ROUTES --> ENC_SVC["backend/app/services/encounter_service.py"]
ENC_SVC --> EM_REP["backend/app/repositories/emergency.py"]
EM_REP --> ENT_MODELS["backend/app/models/entities.py"]
ENT_MODELS --> DB_CONF["backend/app/core/database.py"]
DB_CONF --> MIG1["database/migrations/001_initial_ed_schema.sql"]
DB_CONF --> MIG2["database/migrations/002_patient_encounter_api.sql"]
```

**Diagram sources**
- [api.ts:98-114](file://frontend/src/services/api.ts#L98-L114)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [database.py:15-42](file://backend/app/core/database.py#L15-L42)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)

**Section sources**
- [api.ts:98-114](file://frontend/src/services/api.ts#L98-L114)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [database.py:15-42](file://backend/app/core/database.py#L15-L42)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)

## Performance Considerations
- Use selective loading with eager loading options to reduce N+1 queries when returning encounters with related entities.
- Leverage database indexes defined in migrations for frequent filters (status, visit_id, recorded_at).
- Avoid heavy computations in hot paths; rely on repository-level scoring and precomputed fields where possible.
- Keep transactions short to minimize lock contention, especially around bed assignments and queue updates.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Not found errors: ResourceNotFoundError mapped to 404 responses at the application level.
- Conflicts: ConflictError mapped to 409 responses for constraint violations or duplicate operations.
- Invalid state: InvalidStateError mapped to 409 responses for illegal state transitions.
- Database errors: SQLAlchemyError mapped to 503 service unavailable responses.

```mermaid
flowchart TD
ErrStart["Exception Occurs"] --> Type{"Exception Type"}
Type --> |ResourceNotFoundError| Handle404["Return 404 Not Found"]
Type --> |ConflictError| Handle409["Return 409 Conflict"]
Type --> |InvalidStateError| Handle409State["Return 409 Conflict"]
Type --> |SQLAlchemyError| Handle503["Return 503 Service Unavailable"]
Handle404 --> End(["Response Sent"])
Handle409 --> End
Handle409State --> End
Handle503 --> End
```

**Diagram sources**
- [main.py:29-58](file://backend/app/main.py#L29-L58)

**Section sources**
- [main.py:29-58](file://backend/app/main.py#L29-L58)

## Conclusion
The system implements robust data flow patterns across frontend validation, backend schema enforcement, transactional services, and repository-level integrity checks. Real-time events synchronize multi-client states efficiently. Concurrency is managed via row-level locks and explicit state machines, while comprehensive audit logging supports compliance and debugging. Schema evolution is handled through incremental migrations with backward-compatible additions.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Data Consistency and Integrity Constraints
- Database constraints enforce valid statuses, dispositions, and value ranges.
- Unique constraints prevent duplicate active bed assignments and visits.
- Indexes optimize query performance for dashboards and lists.

**Section sources**
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)
- [001_initial_ed_schema.sql:112-149](file://database/migrations/001_initial_ed_schema.sql#L112-L149)
- [002_patient_encounter_api.sql:12-19](file://database/migrations/002_patient_encounter_api.sql#L12-L19)

### Caching Strategies
- Frontend uses TanStack Query with cache invalidation triggered by real-time events to maintain consistency across clients.
- No explicit server-side caching is implemented in the analyzed code; consider adding read-through caching for high-frequency reads if needed.

**Section sources**
- [realtime-alerts.tsx:36-73](file://frontend/src/components/realtime-alerts.tsx#L36-L73)

### Conflict Resolution Approaches
- Optimistic locking is not explicitly used; instead, pessimistic row-level locks are applied during bed assignment and transitions to avoid race conditions.
- Repository layer wraps integrity errors into domain-specific exceptions for clear error handling.

**Section sources**
- [emergency.py:464-507](file://backend/app/repositories/emergency.py#L464-L507)
- [emergency.py:509-559](file://backend/app/repositories/emergency.py#L509-L559)
- [emergency.py:70-82](file://backend/app/repositories/emergency.py#L70-L82)

### Audit Logging Patterns
- Every significant mutation writes an audit event capturing actor, action, entity type, entity id, visit context, and before/after states.
- Audit logs support compliance reporting and debugging workflows.

**Section sources**
- [emergency.py:84-105](file://backend/app/repositories/emergency.py#L84-L105)
- [emergency.py:169-175](file://backend/app/repositories/emergency.py#L169-L175)
- [emergency.py:222-230](file://backend/app/repositories/emergency.py#L222-L230)
- [emergency.py:275-284](file://backend/app/repositories/emergency.py#L275-L284)
- [emergency.py:327-337](file://backend/app/repositories/emergency.py#L327-L337)
- [emergency.py:363-371](file://backend/app/repositories/emergency.py#L363-L371)
- [emergency.py:410-417](file://backend/app/repositories/emergency.py#L410-L417)
- [emergency.py:443-450](file://backend/app/repositories/emergency.py#L443-L450)
- [emergency.py:497-504](file://backend/app/repositories/emergency.py#L497-L504)
- [emergency.py:548-556](file://backend/app/repositories/emergency.py#L548-L556)
- [emergency.py:566-573](file://backend/app/repositories/emergency.py#L566-L573)
- [emergency.py:581-587](file://backend/app/repositories/emergency.py#L581-L587)

### Data Migration and Versioning
- Initial schema defines core ED tables, constraints, and dashboard view.
- Subsequent migration adds fields and indexes required by the Patient Encounter API, enabling new features without breaking existing functionality.

**Section sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)