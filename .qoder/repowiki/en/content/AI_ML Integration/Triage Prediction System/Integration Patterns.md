# Integration Patterns

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [routes.py](file://backend/app/api/routes.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [encounter.py](file://backend/app/models/encounter.py)
- [entities.py](file://backend/app/models/entities.py)
- [emergency.py (schemas)](file://backend/app/schemas/emergency.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [api.ts](file://frontend/src/services/api.ts)
- [shap-waterfall.tsx](file://frontend/src/components/xai/shap-waterfall.tsx)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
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
This document explains how the triage prediction system integrates with the broader application architecture. It covers API endpoints for triggering predictions and managing model versions, frontend integration patterns for displaying predictions to healthcare providers, database schema changes for storing predictions and audit logs, real-time update mechanisms, error handling strategies, fallback behaviors when models are unavailable, and monitoring approaches for prediction quality.

## Project Structure
The project is a monorepo with:
- Backend: FastAPI service exposing REST endpoints and repository-based data access.
- Frontend: Next.js application with React components, services, and real-time event handling.
- Database: PostgreSQL migrations defining core entities including triage predictions and audit logs.
- AI: ML artifacts and training code outside the runtime scope of this document.

```mermaid
graph TB
FE["Frontend (Next.js)"] --> API["Backend API (FastAPI)"]
API --> DB["PostgreSQL"]
API --> REPO["Repository Layer"]
REPO --> MODELS["ORM Models"]
FE --> WS["Realtime Events (WebSocket)"]
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

**Section sources**
- [ARCHITECTURE.md:1-126](file://docs/architecture/ARCHITECTURE.md#L1-L126)

## Core Components
- API layer: FastAPI routers define protected endpoints for patients, visits, triage assessments, AI predictions, clinical reviews, queue management, beds, alerts, and notifications.
- Repository layer: Encapsulates transactional operations, validation, auditing, and state transitions.
- Schemas: Pydantic models validate inputs and outputs for all endpoints.
- Models: SQLAlchemy ORM definitions for encounters, vital signs, symptoms, triage predictions, queue entries, audits, and more.
- Frontend services: Typed client functions call backend endpoints and manage caching and errors.
- Realtime UI: Centralized component listens to WebSocket events and surfaces alerts and prediction readiness to users.

**Section sources**
- [routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [emergency.py (schemas):1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)
- [api.ts:1-342](file://frontend/src/services/api.ts#L1-L342)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

## Architecture Overview
The triage prediction flow integrates with patient intake, assessment creation, model versioning, prediction storage, and clinical review. The frontend triggers intake and displays results via UI components and real-time notifications.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant API as "FastAPI Router"
participant Repo as "EmergencyRepository"
participant DB as "PostgreSQL"
participant FE as "Frontend Services"
participant WS as "Realtime Alerts"
Nurse->>FE : Submit intake / create visit
FE->>API : POST /api/v1/visits
API->>Repo : create_visit()
Repo->>DB : Insert visit
DB-->>Repo : Visit created
Repo-->>API : EdVisitRead
API-->>FE : Visit response
Nurse->>FE : Create triage assessment
FE->>API : POST /api/v1/visits/{visit_id}/triage-assessments
API->>Repo : create_assessment()
Repo->>DB : Insert assessment + vitals
DB-->>Repo : Assessment ready_for_inference flag
Repo-->>API : TriageAssessmentRead
API-->>FE : Assessment response
Note over FE,API : When vitals are complete, assessment is inference-ready
FE->>API : POST /api/v1/triage-assessments/{assessment_id}/ai-predictions
API->>Repo : create_prediction()
Repo->>DB : Persist AiPrediction + audit
DB-->>Repo : Prediction saved
Repo-->>API : AiPredictionRead
API-->>FE : Prediction stored
API->>WS : Emit ai : prediction_ready
WS-->>FE : Toast + cache invalidation
```

**Diagram sources**
- [routes.py:154-239](file://backend/app/api/routes.py#L154-L239)
- [emergency.py:217-339](file://backend/app/repositories/emergency.py#L217-L339)
- [api.ts:116-144](file://frontend/src/services/api.ts#L116-L144)
- [realtime-alerts.tsx:55-65](file://frontend/src/components/realtime-alerts.tsx#L55-L65)

**Section sources**
- [routes.py:154-239](file://backend/app/api/routes.py#L154-L239)
- [emergency.py:217-339](file://backend/app/repositories/emergency.py#L217-L339)
- [api.ts:116-144](file://frontend/src/services/api.ts#L116-L144)
- [realtime-alerts.tsx:55-65](file://frontend/src/components/realtime-alerts.tsx#L55-L65)

## Detailed Component Analysis

### API Endpoints for Predictions and Model Versions
- Create model version: POST /api/v1/model-versions
- Create AI prediction: POST /api/v1/triage-assessments/{assessment_id}/ai-predictions
- Clinical review: POST /api/v1/ai-predictions/{prediction_id}/clinical-review

These endpoints enforce business rules:
- Predictions require an inference-ready assessment with complete, valid vital signs.
- Only succeeded predictions can be reviewed; confirmed reviews must keep AI ESI; overridden reviews must change it.
- All operations are audited.

```mermaid
flowchart TD
Start(["Endpoint Entry"]) --> Validate["Validate payload<br/>and prerequisites"]
Validate --> Ready{"Assessment ready<br/>for inference?"}
Ready --> |No| ErrorState["Return InvalidStateError"]
Ready --> |Yes| CheckModel["Check model version exists"]
CheckModel --> |Missing| NotFound["Return ResourceNotFoundError"]
CheckModel --> |Found| Persist["Persist AiPrediction<br/>+ AuditLog"]
Persist --> Success["Return AiPredictionRead"]
ErrorState --> End(["Exit"])
NotFound --> End
Success --> End
```

**Diagram sources**
- [routes.py:216-251](file://backend/app/api/routes.py#L216-L251)
- [emergency.py:297-373](file://backend/app/repositories/emergency.py#L297-L373)
- [emergency.py (schemas):235-305](file://backend/app/schemas/emergency.py#L235-L305)

**Section sources**
- [routes.py:216-251](file://backend/app/api/routes.py#L216-L251)
- [emergency.py:297-373](file://backend/app/repositories/emergency.py#L297-L373)
- [emergency.py (schemas):235-305](file://backend/app/schemas/emergency.py#L235-L305)

### Frontend Integration for Displaying Predictions
- Service layer: Typed functions call backend endpoints for creating assessments, saving predictions, and reviewing them.
- Realtime alerts: A centralized component subscribes to WebSocket events and shows toasts for new alerts and prediction readiness, while invalidating cached queries.
- SHAP waterfall: A UI component renders explainability features from JSONB payloads stored with predictions, showing confidence scores and feature contributions.

```mermaid
sequenceDiagram
participant Provider as "Doctor/Nurse UI"
participant FE as "Frontend Services"
participant API as "FastAPI Router"
participant Repo as "EmergencyRepository"
participant DB as "PostgreSQL"
participant WS as "Realtime Alerts"
Provider->>FE : Save prediction (model_version_id, esi, confidence, xai_explanation)
FE->>API : POST /api/v1/triage-assessments/{assessment_id}/ai-predictions
API->>Repo : create_prediction()
Repo->>DB : Insert AiPrediction + AuditLog
DB-->>Repo : Saved
Repo-->>API : AiPredictionRead
API-->>FE : Response
API->>WS : Emit ai : prediction_ready
WS-->>Provider : Toast + query invalidation
Provider->>FE : Fetch latest assessment/prediction
FE->>API : GET assessment details
API-->>FE : Includes xai_explanation
FE->>Provider : Render ShapWaterfall with confidence and features
```

**Diagram sources**
- [api.ts:126-144](file://frontend/src/services/api.ts#L126-L144)
- [routes.py:228-251](file://backend/app/api/routes.py#L228-L251)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [realtime-alerts.tsx:55-65](file://frontend/src/components/realtime-alerts.tsx#L55-L65)
- [shap-waterfall.tsx:61-180](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L180)

**Section sources**
- [api.ts:126-144](file://frontend/src/services/api.ts#L126-L144)
- [routes.py:228-251](file://backend/app/api/routes.py#L228-L251)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [realtime-alerts.tsx:55-65](file://frontend/src/components/realtime-alerts.tsx#L55-L65)
- [shap-waterfall.tsx:61-180](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L180)

### Database Schema Changes for Predictions and Auditing
- Triage predictions table stores predicted ESI, confidence score, model version, SHAP features (JSONB), and timestamp.
- Audit logs capture user actions, entity types, IDs, and payloads for compliance and traceability.
- Views aggregate current ESI from decisions or predictions for dashboards.

```mermaid
erDiagram
EMERGENCY_VISITS {
uuid id PK
string visit_code UK
uuid patient_id FK
text chief_complaint
timestamptz arrival_at
timestamptz departed_at
string status
string disposition
boolean is_ready_for_inference
}
TRIAGE_PREDICTIONS {
uuid id PK
uuid visit_id FK
smallint predicted_esi
numeric confidence_score
varchar model_version
jsonb shap_features
timestamptz predicted_at
}
AUDIT_LOGS {
uuid id PK
uuid user_id FK
varchar action
varchar entity_type
uuid entity_id
jsonb payload
timestamptz created_at
}
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "has many"
USERS ||--o{ AUDIT_LOGS : "creates"
```

**Diagram sources**
- [001_initial_ed_schema.sql:88-99](file://database/migrations/001_initial_ed_schema.sql#L88-L99)
- [001_initial_ed_schema.sql:162-173](file://database/migrations/001_initial_ed_schema.sql#L162-L173)
- [encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)

**Section sources**
- [001_initial_ed_schema.sql:88-99](file://database/migrations/001_initial_ed_schema.sql#L88-L99)
- [001_initial_ed_schema.sql:162-173](file://database/migrations/001_initial_ed_schema.sql#L162-L173)
- [encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)

### Real-Time Update Mechanisms
- Frontend centralizes WebSocket listeners to handle alert events and prediction readiness.
- On receiving events, the UI shows toasts and invalidates relevant TanStack Query caches to refresh lists and detail views.
- Event contracts define names and payloads for alerts and prediction readiness, ensuring resilience to missing fields.

```mermaid
sequenceDiagram
participant FE as "RealtimeAlerts"
participant WS as "WebSocket Client"
participant Q as "TanStack Query Client"
WS-->>FE : "alert : new"
FE->>FE : classifyAlert(payload)
FE->>Q : invalidateQueries()
FE-->>FE : Show toast (critical/warning)
WS-->>FE : "ai : prediction_ready"
FE->>FE : describePrediction(payload)
FE->>Q : invalidateQueries()
FE-->>FE : Show success toast
```

**Diagram sources**
- [realtime-alerts.tsx:36-73](file://frontend/src/components/realtime-alerts.tsx#L36-L73)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [events.ts:53-102](file://frontend/src/lib/realtime/events.ts#L53-L102)

**Section sources**
- [realtime-alerts.tsx:36-73](file://frontend/src/components/realtime-alerts.tsx#L36-L73)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [events.ts:53-102](file://frontend/src/lib/realtime/events.ts#L53-L102)

### Encounter Service and Inference Readiness
- Encounter service computes whether vital signs are complete and sets the inference readiness flag on visits.
- Updates append symptom snapshots and vital sign snapshots, maintaining history and updating readiness accordingly.
- Audit logs record encounter creation and updates with payloads for traceability.

```mermaid
flowchart TD
Start(["Update Encounter"]) --> Load["Load encounter by ID"]
Load --> Apply["Apply chief complaint, symptoms, comorbidities, status"]
Apply --> Vitals{"Vital signs provided?"}
Vitals --> |Yes| Snapshot["Create snapshot<br/>normalize values"]
Vitals --> |No| Skip["Keep previous snapshot"]
Snapshot --> Complete{"All required fields present?"}
Skip --> Complete
Complete --> |Yes| SetReady["Set is_ready_for_inference = true"]
Complete --> |No| KeepNotReady["Keep is_ready_for_inference = false"]
SetReady --> Audit["Append AuditLog"]
KeepNotReady --> Audit
Audit --> Commit["Commit transaction"]
Commit --> End(["Return updated encounter"])
```

**Diagram sources**
- [encounter_service.py:163-214](file://backend/app/services/encounter_service.py#L163-L214)
- [encounter_service.py:26-64](file://backend/app/services/encounter_service.py#L26-L64)
- [encounter.py:43-74](file://backend/app/models/encounter.py#L43-L74)

**Section sources**
- [encounter_service.py:163-214](file://backend/app/services/encounter_service.py#L163-L214)
- [encounter_service.py:26-64](file://backend/app/services/encounter_service.py#L26-L64)
- [encounter.py:43-74](file://backend/app/models/encounter.py#L43-L74)

## Dependency Analysis
- Routers depend on repositories for domain operations and schemas for validation.
- Repositories depend on ORM models and session-scoped database connections.
- Frontend services depend on typed API contracts matching backend schemas.
- Realtime alerts depend on event contracts and query client for cache invalidation.

```mermaid
graph LR
Routes["Routes (FastAPI)"] --> Repos["Repositories"]
Repos --> Models["ORM Models"]
Routes --> Schemas["Pydantic Schemas"]
FE["Frontend Services"] --> Routes
FE --> Types["Typed Contracts"]
Realtime["RealtimeAlerts"] --> Events["Event Contracts"]
```

**Diagram sources**
- [routes.py:1-45](file://backend/app/api/routes.py#L1-L45)
- [emergency.py:1-47](file://backend/app/repositories/emergency.py#L1-L47)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [emergency.py (schemas):1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [api.ts:1-342](file://frontend/src/services/api.ts#L1-L342)
- [events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)

**Section sources**
- [routes.py:1-45](file://backend/app/api/routes.py#L1-L45)
- [emergency.py:1-47](file://backend/app/repositories/emergency.py#L1-L47)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [emergency.py (schemas):1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [api.ts:1-342](file://frontend/src/services/api.ts#L1-L342)
- [events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)

## Performance Considerations
- Use selective loading in service queries to avoid N+1 issues when returning encounters with related entities.
- Indexes on frequently filtered columns (e.g., visit status, arrival time, queue priority) improve list performance.
- Batch writes where possible and minimize round trips between frontend and backend.
- Cache query results appropriately using TanStack Query tags and keys; invalidate only affected queries on realtime events.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Authentication failures: Login endpoint returns 401 with WWW-Authenticate header when credentials are invalid; JWT configuration errors return 503.
- Database errors: Global handler maps SQLAlchemy exceptions to 503 responses indicating temporary unavailability.
- Repository-level errors: Domain-specific exceptions (not found, conflict, invalid state) are raised and mapped to appropriate HTTP statuses.
- Prediction readiness: If vital signs are incomplete, attempts to create predictions will fail with invalid state; ensure intake captures all required fields.
- Realtime events: Frontend handles missing payload fields gracefully; ensure backend emits consistent event names and payloads.

**Section sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [emergency.py:50-83](file://backend/app/repositories/emergency.py#L50-L83)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [events.ts:53-102](file://frontend/src/lib/realtime/events.ts#L53-L102)

## Conclusion
The triage prediction system integrates tightly with patient intake, assessment workflows, and clinical review processes. Endpoints enforce strict validation and state transitions, while the frontend provides intuitive visualization of predictions and explanations. Database schema supports robust auditing and explainability through JSONB fields. Realtime updates keep clinicians informed of critical alerts and prediction availability. Proper error handling and monitoring ensure reliability and maintainability across the system.