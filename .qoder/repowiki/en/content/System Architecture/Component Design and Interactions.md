# Component Design and Interactions

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [routes.py](file://backend/app/api/routes.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [database.py](file://backend/app/core/database.py)
- [entities.py](file://backend/app/models/entities.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [api.ts](file://frontend/src/services/api.ts)
- [api-client.ts](file://frontend/src/services/api-client.ts)
- [patient-intake-form.tsx](file://frontend/src/components/nurse/patient-intake-form.tsx)
- [socket-client.ts](file://frontend/src/lib/realtime/socket-client.ts)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [ARCHITECTURE.md](file://docs/architecture/ARCHITECTURE.md)
- [SEQUENCE_DIAGRAM.md](file://docs/architecture/SEQUENCE_DIAGRAM.md)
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
This document explains the component design and interactions of the AI-Powered Emergency Triage System with a clear separation between:
- Presentation layer (Next.js frontend)
- Business logic layer (FastAPI backend)
- Data access layer (PostgreSQL via SQLAlchemy)
- AI processing layer (model inference, persisted as predictions)

It details responsibilities, interfaces, communication patterns (REST and WebSocket), request/response flows for typical workflows (patient intake, triage assessment, doctor review), dependency injection and service composition in the backend, and error handling strategies that support resilient inter-service communication.

## Project Structure
The repository is organized into distinct layers:
- Frontend: Next.js application with typed API clients, forms, and real-time socket utilities.
- Backend: FastAPI application with routers, dependencies, services, repositories, models, schemas, and core infrastructure.
- Database: PostgreSQL schema and migrations defining entities such as patients, visits, assessments, predictions, queue entries, beds, alerts, notifications, and audit events.
- AI: Model artifacts and training/evaluation code; predictions are recorded by the backend.

```mermaid
graph TB
subgraph "Frontend"
FE_API["API Client<br/>services/api.ts"]
FE_FORM["Patient Intake Form<br/>components/nurse/patient-intake-form.tsx"]
FE_WS["WebSocket Client<br/>lib/realtime/socket-client.ts"]
end
subgraph "Backend"
BE_MAIN["FastAPI App<br/>app/main.py"]
BE_ROUTES["API Routers<br/>app/api/routes.py"]
BE_DEPS["Dependencies<br/>app/api/dependencies.py"]
BE_SVC["Encounter Service<br/>app/services/encounter_service.py"]
BE_REPO["Emergency Repository<br/>app/repositories/emergency.py"]
BE_DB["DB Session & Engine<br/>app/core/database.py"]
end
subgraph "Data"
DB["PostgreSQL<br/>migrations/001_initial_ed_schema.sql"]
MODELS["SQLAlchemy Models<br/>app/models/entities.py"]
end
FE_API --> BE_ROUTES
FE_FORM --> BE_ROUTES
FE_WS --> BE_ROUTES
BE_ROUTES --> BE_DEPS
BE_ROUTES --> BE_SVC
BE_ROUTES --> BE_REPO
BE_SVC --> MODELS
BE_REPO --> MODELS
MODELS --> DB
BE_DB --> MODELS
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [dependencies.py:24-64](file://backend/app/api/dependencies.py#L24-L64)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [api.ts:90-342](file://frontend/src/services/api.ts#L90-L342)
- [patient-intake-form.tsx:12-218](file://frontend/src/components/nurse/patient-intake-form.tsx#L12-L218)
- [socket-client.ts:5-113](file://frontend/src/lib/realtime/socket-client.ts#L5-L113)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)

**Section sources**
- [ARCHITECTURE.md:1-126](file://docs/architecture/ARCHITECTURE.md#L1-L126)

## Core Components
- FastAPI Application: Registers CORS, includes health and v1 routers, and defines global exception handlers for domain errors and database errors.
- API Routers: Define REST endpoints for authentication, patient management, ED visits, triage assessments, AI predictions, clinical reviews, queue management, bed assignments, alerts, and notifications. Protected routes enforce JWT-based authentication.
- Dependencies: Provide request-scoped database sessions, repository instances, current user extraction from Bearer tokens, and provisioning key validation.
- Services: Encapsulate transactional business logic for encounters, including creation, updates, vital sign snapshots, completeness checks, and audit logging.
- Repositories: Implement data access with explicit transactions, conflict handling, state transitions, and audit event recording.
- Models: Map to the existing PostgreSQL schema across 18 tables, including users, accounts, patients, visits, assessments, vital signs, model versions, predictions, reviews, queue policies/entries, beds, assignments, alerts, notifications, and audit events.
- Frontend API Client: Typed functions to call backend endpoints, handle errors, and manage auth redirects on 401/403.
- WebSocket Client: Singleton Socket.IO client with ref-counting, reconnection, and connection status broadcasting for future real-time features.

**Section sources**
- [main.py:11-63](file://backend/app/main.py#L11-L63)
- [routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [dependencies.py:24-83](file://backend/app/api/dependencies.py#L24-L83)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [api.ts:90-342](file://frontend/src/services/api.ts#L90-L342)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [socket-client.ts:5-113](file://frontend/src/lib/realtime/socket-client.ts#L5-L113)

## Architecture Overview
The system follows a layered architecture:
- Presentation Layer (Next.js): User interfaces for nurses, doctors, managers, and admin. Uses typed API clients and optional real-time updates via WebSocket.
- API Layer (FastAPI): Stateless HTTP endpoints with JWT protection, input validation via Pydantic schemas, and dependency injection for DB sessions and repositories.
- Business Logic Layer (Services): Orchestrate multi-step operations, enforce business rules (e.g., readiness for inference, state transitions), and ensure consistency through transactions.
- Data Access Layer (Repositories + SQLAlchemy): Encapsulate persistence logic, enforce integrity constraints, and record audit events.
- Database Layer (PostgreSQL): Relational schema with constraints, indexes, and views supporting dashboards and queries.
- AI Processing Layer: Inference results are persisted as predictions linked to assessments; clinical reviews allow confirmation or override.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant FE as "Frontend API Client"
participant BE as "FastAPI Router"
participant SVC as "Encounter Service"
participant REPO as "Emergency Repository"
participant DB as "PostgreSQL"
Nurse->>FE : Submit intake form
FE->>BE : POST /api/v1/visits/{visit_id}/triage-assessments
BE->>REPO : create_assessment(visit_id, payload)
REPO->>DB : Insert assessment + vitals, update visit status
DB-->>REPO : Success
REPO-->>BE : Assessment created
BE-->>FE : 201 Created + assessment
FE-->>Nurse : Show triage result
```

**Diagram sources**
- [routes.py:170-191](file://backend/app/api/routes.py#L170-L191)
- [emergency.py:240-286](file://backend/app/repositories/emergency.py#L240-L286)
- [001_initial_ed_schema.sql:100-120](file://database/migrations/001_initial_ed_schema.sql#L100-L120)

## Detailed Component Analysis

### API Layer: Authentication and Protected Endpoints
- Authentication: Login endpoint authenticates credentials, returns JWT token and user profile. Protected routes require Bearer token and resolve current user via dependencies.
- Protected Resources: Patients, visits, assessments, predictions, reviews, queue, beds, alerts, notifications are exposed under protected router.
- Error Handling: Global handlers map domain exceptions to appropriate HTTP status codes; database errors return 503.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant BE as "FastAPI"
participant DEP as "Dependencies"
participant REPO as "Repository"
participant DB as "PostgreSQL"
FE->>BE : POST /api/v1/auth/login
BE->>REPO : authenticate(username, password)
REPO->>DB : Join accounts/users/roles, verify password
DB-->>REPO : User data
REPO-->>BE : Authenticated user
BE->>BE : Create JWT token
BE-->>FE : {access_token, expires_in, user}
```

**Diagram sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [emergency.py:132-155](file://backend/app/repositories/emergency.py#L132-L155)

**Section sources**
- [routes.py:45-103](file://backend/app/api/routes.py#L45-L103)
- [dependencies.py:24-83](file://backend/app/api/dependencies.py#L24-L83)
- [main.py:29-58](file://backend/app/main.py#L29-L58)

### Business Logic: Encounter Service
Responsibilities:
- Create patient encounter with patient upsert, symptom capture, vital signs snapshot, and readiness flag for inference.
- Update encounter with chief complaint, symptoms, chronic comorbidities, vital signs, and status changes while enforcing business rules (e.g., cannot mark completed outside disposition).
- Audit all changes with structured payloads.

Key behaviors:
- Vital sign snapshot normalizes values and determines completeness.
- Transactions wrap writes; rollback on errors and raise HTTP 500 with user-friendly messages.

```mermaid
flowchart TD
Start(["create_patient_encounter"]) --> FindPatient["Find or create Patient"]
FindPatient --> CreateVisit["Create EmergencyVisit with status 'intake'"]
CreateVisit --> AddSymptoms["Add Symptom(s)"]
AddSymptoms --> Vitals{"Vital Signs provided?"}
Vitals --> |Yes| Snapshot["Snapshot values and set completeness"]
Vitals --> |No| SkipVitals["Skip vitals"]
Snapshot --> MarkReady["Set is_ready_for_inference based on completeness"]
SkipVitals --> MarkReady
MarkReady --> Audit["Write AuditLog"]
Audit --> Commit["Commit transaction"]
Commit --> ReturnEncounter["Return full encounter"]
```

**Diagram sources**
- [encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)

**Section sources**
- [encounter_service.py:18-65](file://backend/app/services/encounter_service.py#L18-L65)
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)

### Data Access: Emergency Repository
Responsibilities:
- CRUD for accounts, patients, visits, assessments, model versions, predictions, reviews, queue entries, beds, assignments, alerts, notifications.
- Enforce state transitions (e.g., bed assignment lifecycle, queue entry statuses).
- Validate preconditions (e.g., ready_for_inference before prediction, model version existence).
- Record audit events with before/after states where applicable.

Error handling:
- Wraps IntegrityError as ConflictError.
- Raises ResourceNotFoundError and InvalidStateError for domain violations.
- Centralized commit/flush helpers ensure consistent transaction boundaries.

```mermaid
classDiagram
class EmergencyRepository {
+create_account(payload) Account
+authenticate(username, password) dict?
+create_patient(payload) Patient
+list_patients(limit, offset) Patient[]
+get_patient(patient_id) Patient
+create_visit(payload) EdVisit
+create_assessment(visit_id, payload) TriageAssessment
+create_prediction(assessment_id, payload) AiPrediction
+create_review(prediction_id, payload) ClinicalReview
+create_queue_entry(visit_id, payload) QueueEntry
+assign_bed(bed_id, payload) BedAssignment
+transition_bed_assignment(assignment_id, payload) BedAssignment
+create_alert(payload) Alert
+create_notification(payload) Notification
}
```

**Diagram sources**
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)

**Section sources**
- [emergency.py:50-83](file://backend/app/repositories/emergency.py#L50-L83)
- [emergency.py:107-155](file://backend/app/repositories/emergency.py#L107-L155)
- [emergency.py:217-286](file://backend/app/repositories/emergency.py#L217-L286)
- [emergency.py:306-373](file://backend/app/repositories/emergency.py#L306-L373)
- [emergency.py:375-453](file://backend/app/repositories/emergency.py#L375-L453)
- [emergency.py:464-559](file://backend/app/repositories/emergency.py#L464-L559)
- [emergency.py:561-591](file://backend/app/repositories/emergency.py#L561-L591)

### Database Schema and Entities
The PostgreSQL schema defines core entities and relationships:
- Users/Roles and Accounts for authentication and authorization.
- Patients and Emergency Visits capturing ED flow.
- Triage Assessments and Vital Signs for clinical data.
- Model Versions and AI Predictions linking inference outputs to assessments.
- Clinical Reviews allowing doctor confirmation or override.
- Queue Policies and Entries managing priority-based queuing.
- Beds and Bed Assignments tracking resource allocation.
- Alerts and Notifications for operational signaling.
- Audit Events for compliance and traceability.

```mermaid
erDiagram
USERS ||--o{ ACCOUNTS : "has"
ROLES ||--o{ USERS : "assigned_to"
PATIENTS ||--o{ EMERGENCY_VISITS : "has"
EMERGENCY_VISITS ||--o{ TRIAGE_ASSESSMENTS : "has"
TRIAGE_ASSESSMENTS ||--o{ VITAL_SIGNS : "has"
TRIAGE_ASSESSMENTS ||--o{ AI_PREDICTIONS : "has"
MODEL_VERSIONS ||--o{ AI_PREDICTIONS : "used_by"
AI_PREDICTIONS ||--|| CLINICAL_REVIEWS : "reviewed_by"
EMERGENCY_VISITS ||--o{ QUEUE_ENTRIES : "queued"
QUEUE_POLICIES ||--o{ QUEUE_ENTRIES : "applies_to"
EMERGENCY_VISITS ||--o{ BED_ASSIGNMENTS : "assigned_to"
EMERGENCY_BEDS ||--o{ BED_ASSIGNMENTS : "allocated"
USERS ||--o{ ALERTS : "created_by"
ALERTS ||--o{ NOTIFICATIONS : "triggers"
```

**Diagram sources**
- [001_initial_ed_schema.sql:6-211](file://database/migrations/001_initial_ed_schema.sql#L6-L211)
- [entities.py:35-274](file://backend/app/models/entities.py#L35-L274)

**Section sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [entities.py:31-274](file://backend/app/models/entities.py#L31-L274)

### Frontend: Request Flow and Real-Time Integration
- API Client: Provides typed functions for health checks, patient management, visits, triage assessments, AI predictions, clinical reviews, queue, beds, and alerts. Handles non-ok responses and throws descriptive errors.
- API Fetch Wrapper: Centralizes headers, handles 401/403 by clearing auth and redirecting to login.
- Patient Intake Form: Collects vital signs and medical history; submits via prototype function; displays success/error and predicted ESI.
- WebSocket Client: Singleton with ref-counting, automatic reconnection, and connection status broadcasting; prepared for backend WS integration.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant Form as "PatientIntakeForm"
participant API as "api.ts"
participant FEClient as "api-client.ts"
participant BE as "FastAPI"
Nurse->>Form : Fill intake fields
Form->>API : submitPatientIntake(data)
API-->>Form : Mock response (prototype)
Note over Form,BE : Future : route to /api/v1/visits/{id}/triage-assessments
Form->>FEClient : apiFetch(path, init)
FEClient->>BE : HTTP request with JSON
BE-->>FEClient : Response
FEClient-->>Form : Handle 401/403 redirect if needed
```

**Diagram sources**
- [patient-intake-form.tsx:43-65](file://frontend/src/components/nurse/patient-intake-form.tsx#L43-L65)
- [api.ts:328-342](file://frontend/src/services/api.ts#L328-L342)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

**Section sources**
- [api.ts:90-342](file://frontend/src/services/api.ts#L90-L342)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [patient-intake-form.tsx:12-218](file://frontend/src/components/nurse/patient-intake-form.tsx#L12-L218)
- [socket-client.ts:5-113](file://frontend/src/lib/realtime/socket-client.ts#L5-L113)

### Typical Workflows

#### Patient Intake Workflow
- Nurse fills intake form with vital signs and symptoms.
- Frontend validates inputs and sends payload to backend.
- Backend creates or updates patient, registers visit, captures symptoms, records vitals, sets readiness for inference, and audits the action.
- Frontend shows success and predicted ESI (prototype currently).

```mermaid
sequenceDiagram
participant Nurse as "Nurse"
participant FE as "Frontend"
participant BE as "FastAPI"
participant REPO as "Repository"
participant DB as "PostgreSQL"
Nurse->>FE : Enter patient info + vitals
FE->>BE : POST /api/v1/visits/{id}/triage-assessments
BE->>REPO : create_assessment(...)
REPO->>DB : Insert assessment + vitals, update visit status
DB-->>REPO : Success
REPO-->>BE : Assessment created
BE-->>FE : 201 Created
FE-->>Nurse : Display triage result
```

**Diagram sources**
- [routes.py:170-191](file://backend/app/api/routes.py#L170-L191)
- [emergency.py:240-286](file://backend/app/repositories/emergency.py#L240-L286)

**Section sources**
- [patient-intake-form.tsx:43-65](file://frontend/src/components/nurse/patient-intake-form.tsx#L43-L65)
- [routes.py:170-191](file://backend/app/api/routes.py#L170-L191)
- [emergency.py:240-286](file://backend/app/repositories/emergency.py#L240-L286)

#### Triage Assessment and AI Prediction Workflow
- After assessment, AI inference can be triggered (via endpoint) to produce a prediction linked to the assessment.
- Repository enforces readiness for inference and model version existence.
- Prediction is stored with confidence, input snapshot, and optional XAI explanation.

```mermaid
sequenceDiagram
participant Doctor as "Doctor UI"
participant FE as "Frontend"
participant BE as "FastAPI"
participant REPO as "Repository"
participant DB as "PostgreSQL"
Doctor->>FE : Trigger AI prediction
FE->>BE : POST /api/v1/triage-assessments/{id}/ai-predictions
BE->>REPO : create_prediction(assessment_id, payload)
REPO->>DB : Validate assessment readiness + model version
DB-->>REPO : Success
REPO-->>BE : Prediction saved
BE-->>FE : 201 Created + prediction
```

**Diagram sources**
- [routes.py:228-238](file://backend/app/api/routes.py#L228-L238)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)

**Section sources**
- [routes.py:228-238](file://backend/app/api/routes.py#L228-L238)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)

#### Doctor Review Workflow
- Doctor reviews AI prediction and either confirms or overrides ESI.
- Repository enforces decision constraints (e.g., overridden must change ESI).
- Visit status transitions to awaiting_review upon review creation.

```mermaid
sequenceDiagram
participant Doctor as "Doctor"
participant FE as "Frontend"
participant BE as "FastAPI"
participant REPO as "Repository"
participant DB as "PostgreSQL"
Doctor->>FE : Confirm or Override ESI
FE->>BE : POST /api/v1/ai-predictions/{id}/clinical-review
BE->>REPO : create_review(prediction_id, payload)
REPO->>DB : Validate decision constraints, update visit status
DB-->>REPO : Success
REPO-->>BE : Review created
BE-->>FE : 201 Created + review
```

**Diagram sources**
- [routes.py:241-251](file://backend/app/api/routes.py#L241-L251)
- [emergency.py:341-373](file://backend/app/repositories/emergency.py#L341-L373)

**Section sources**
- [routes.py:241-251](file://backend/app/api/routes.py#L241-L251)
- [emergency.py:341-373](file://backend/app/repositories/emergency.py#L341-L373)

## Dependency Analysis
- Coupling:
  - Routers depend on dependencies for DB sessions, repository instances, and current user resolution.
  - Services depend on SQLAlchemy models and schemas for business rules.
  - Repositories encapsulate all persistence logic and domain exceptions.
- Cohesion:
  - Each module has a single responsibility: routing, dependency injection, service orchestration, data access, and modeling.
- External Integrations:
  - PostgreSQL via SQLAlchemy engine and session factory.
  - JWT authentication via security utilities.
  - Optional WebSocket client in frontend for future real-time updates.

```mermaid
graph LR
ROUTES["Routers"] --> DEPS["Dependencies"]
ROUTES --> SVC["Encounter Service"]
ROUTES --> REPO["Emergency Repository"]
SVC --> MODELS["SQLAlchemy Models"]
REPO --> MODELS
MODELS --> DB["PostgreSQL"]
```

**Diagram sources**
- [routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [dependencies.py:24-83](file://backend/app/api/dependencies.py#L24-L83)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)

**Section sources**
- [routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [dependencies.py:24-83](file://backend/app/api/dependencies.py#L24-L83)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)

## Performance Considerations
- Database Connections: Engine configured with pool_pre_ping and pool_recycle to maintain healthy connections; session per request ensures isolation.
- Query Efficiency: Use of selectinload in services to eagerly load related entities reduces N+1 queries.
- Transaction Boundaries: Repositories centralize commit/flush to minimize overhead and ensure consistency.
- Frontend Caching: Health and queue endpoints use cache control hints to reduce unnecessary reloads.
- Real-Time Readiness: WebSocket client supports reconnection with exponential backoff; prepared for low-latency updates when backend enables WS.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and handling:
- Authentication Failures:
  - Missing or invalid Bearer token triggers 401 with WWW-Authenticate header; frontend clears auth and redirects to login.
  - Security configuration errors return 503 indicating JWT not configured.
- Database Errors:
  - Global handler maps SQLAlchemy errors to 503 SERVICE_UNAVAILABLE with a user-friendly message.
- Domain Errors:
  - ResourceNotFound -> 404
  - Conflict -> 409
  - InvalidState -> 409
- Frontend Error Handling:
  - apiFetch handles 401/403 by clearing auth and redirecting; other failures throw descriptive errors.
  - apiRequest parses error bodies and throws with detail messages.

**Section sources**
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [dependencies.py:28-64](file://backend/app/api/dependencies.py#L28-L64)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [api.ts:3-18](file://frontend/src/services/api.ts#L3-L18)

## Conclusion
The AI-Powered Emergency Triage System implements a clean, layered architecture with clear separation of concerns:
- Frontend provides intuitive interfaces and typed API interactions, with real-time readiness via WebSocket.
- Backend exposes robust REST APIs with JWT protection, dependency injection, and comprehensive error handling.
- Services encapsulate complex business logic and ensure data consistency through transactions.
- Repositories abstract persistence and enforce domain rules, recording audit events for compliance.
- PostgreSQL schema supports the full ED workflow from intake to disposition, with indices and views for performance.
- AI predictions are integrated into the workflow, enabling evidence-based triage with clinical oversight.

This design supports scalability, maintainability, and resilience, with clear extension points for additional AI capabilities and real-time features.

[No sources needed since this section summarizes without analyzing specific files]