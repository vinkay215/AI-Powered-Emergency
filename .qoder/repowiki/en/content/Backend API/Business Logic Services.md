# Business Logic Services

<cite>
**Referenced Files in This Document**
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [inference_readiness.py](file://backend/app/validators/inference_readiness.py)
- [encounter.py](file://backend/app/models/encounter.py)
- [entities.py](file://backend/app/models/entities.py)
- [encounter.py](file://backend/app/schemas/encounter.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [database.py](file://backend/app/core/database.py)
- [security.py](file://backend/app/core/security.py)
- [main.py](file://backend/app/main.py)
- [test_patient_triage_flow.py](file://backend/tests/test_patient_triage_flow.py)
- [test_encounter_api.py](file://backend/tests/test_encounter_api.py)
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
This document explains the business logic services and domain-specific functionality that implement emergency patient intake, triage assessment, status transitions, validation utilities, repository interfaces, error handling, logging strategies, and transaction boundaries. It focuses on how the service layer encapsulates workflows while separating presentation (API endpoints) from data access (repositories and models).

## Project Structure
The backend is organized into clear layers:
- API endpoints define HTTP routes and delegate to services.
- Services implement business rules, orchestrate transactions, and enforce state transitions.
- Validators provide clinical data integrity checks and inference readiness evaluation.
- Schemas define validated request/response contracts.
- Models map to both a newer encounter schema and the existing 18-table ED schema.
- Repositories encapsulate data access for the existing ED schema with consistent auditing and error semantics.
- Core modules provide database sessions, security helpers, and application configuration.

```mermaid
graph TB
Client["Client"] --> API["FastAPI Endpoints"]
API --> Service["EncounterService"]
Service --> Repo["EmergencyRepository"]
Service --> Models["ORM Models"]
Repo --> DB["PostgreSQL"]
Service --> Validators["Inference Readiness"]
API --> Security["Security Helpers"]
API --> Database["Session Factory"]
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)

## Core Components
- EncounterService: Encapsulates patient intake, encounter updates, vital sign snapshots, and inference readiness flags. It manages transactions, audit logging, and status transitions.
- EmergencyRepository: Provides transactional data access for the existing ED schema, including patients, visits, triage assessments, AI predictions, reviews, queues, beds, alerts, notifications, and audits. It enforces domain constraints and emits structured errors.
- Validators: Provide inference-readiness evaluation based on required vital fields and validation status.
- Schemas: Define strict input/output contracts with range and relationship validations (e.g., blood pressure relationships).
- Models: Map to both the new encounter schema and the existing ED schema, exposing relationships and computed properties.
- Security and Database: Provide password hashing/JWT helpers and request-scoped SQLAlchemy sessions.

**Section sources**
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [entities.py:35-274](file://backend/app/models/entities.py#L35-L274)
- [encounter.py:19-189](file://backend/app/schemas/encounter.py#L19-L189)
- [emergency.py:11-403](file://backend/app/schemas/emergency.py#L11-L403)
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)

## Architecture Overview
The system follows a layered architecture:
- Presentation: FastAPI endpoints handle authentication, authorization, and routing.
- Service: EncounterService implements business workflows, validates inputs via schemas, computes readiness, and persists changes within transactions.
- Repository: EmergencyRepository provides domain-safe data operations with consistent auditing and error types.
- Data Access: SQLAlchemy ORM models map to PostgreSQL tables; session management ensures per-request isolation.

```mermaid
sequenceDiagram
participant C as "Client"
participant E as "Encounters Endpoint"
participant S as "EncounterService"
participant M as "Models"
participant R as "EmergencyRepository"
participant D as "Database"
C->>E : POST /encounters
E->>S : create_patient_encounter(data, nurse_id)
S->>M : Create Patient/EmergencyVisit/Symptom/VitalSign
S->>D : flush + commit
S-->>E : EncounterResponse
E-->>C : 201 Created
C->>E : PATCH /encounters/{id}
E->>S : update_encounter(id, payload, user_id)
S->>M : Update encounter fields, append symptoms/vitals
S->>D : flush + commit
S-->>E : EncounterResponse
E-->>C : 200 OK
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)
- [encounter.py:43-157](file://backend/app/models/encounter.py#L43-L157)
- [emergency.py:217-286](file://backend/app/repositories/emergency.py#L217-L286)
- [database.py:33-41](file://backend/app/core/database.py#L33-L41)

## Detailed Component Analysis

### EncounterService: Patient Intake, Triage, Status Transitions
- Patient intake workflow:
  - Creates or updates a Patient record using medical record number uniqueness.
  - Creates an EmergencyVisit with initial status "intake", arrival timestamp, chief complaint, symptom text, and optional vital signs snapshot.
  - Computes inference readiness based on completeness of vital signs.
  - Persists an audit log entry and commits the transaction.
- Encounter update workflow:
  - Enforces business rule preventing direct completion via update; completion must go through disposition process.
  - Allows appending new symptoms and vital sign snapshots; latest vital sign determines inference readiness.
  - Updates timestamps and records audit logs before committing.
- Error handling:
  - Wraps database errors in HTTP exceptions with rollback and logging.
  - Uses specific status codes for not found and unprocessable content.

```mermaid
flowchart TD
Start(["Update Encounter"]) --> Load["Load Encounter by ID"]
Load --> CheckStatus{"Status == completed?"}
CheckStatus --> |Yes| Reject["Reject: Must use disposition process"]
CheckStatus --> |No| ApplyChanges["Apply chief_complaint, symptoms, comorbidities, status"]
ApplyChanges --> Vitals{"Vital signs provided?"}
Vitals --> |Yes| Snapshot["Create VitalSign snapshot<br/>Compute readiness"]
Vitals --> |No| KeepReadiness["Keep previous readiness"]
Snapshot --> Audit["Record AuditLog"]
KeepReadiness --> Audit
Audit --> Commit["Commit Transaction"]
Commit --> Return(["Return Updated Encounter"])
Reject --> Return
```

**Diagram sources**
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)

**Section sources**
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)

### Inference Readiness Validation
- Evaluates whether an assessment contains safe, complete inference input.
- Checks required vital fields and validation status of the latest vital sign.
- Returns readiness flag and reasons for failure.

```mermaid
flowchart TD
Start(["Evaluate Readiness"]) --> Chief{"Chief complaint present?"}
Chief --> |No| Reasons["Add reason: chief_complaint_missing"]
Chief --> |Yes| Latest["Get latest vital sign"]
Reasons --> Latest
Latest --> Exists{"Vital signs exist?"}
Exists --> |No| AddReasons["Add reason: vital_signs_missing"]
Exists --> |Yes| Validate["Check validation_status and required fields"]
AddReasons --> Result["ready=False"]
Validate --> Result["ready=True if no reasons"]
```

**Diagram sources**
- [inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)

**Section sources**
- [inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)

### Repository Interfaces and Implementations
- EmergencyRepository methods:
  - Account and User management with role resolution and secure password handling.
  - Patient and Visit creation with audit events.
  - TriageAssessment creation with automatic assessment numbering and visit status transition to triage_in_progress.
  - AI Prediction creation with preconditions (assessment ready_for_inference and valid model version).
  - Clinical Review creation with decision constraints and visit status transition to awaiting_review.
  - Queue Entry creation with policy selection and priority score computation; sets visit status to queued.
  - Bed Assignment and transitions with locking and state machine enforcement.
  - Alert and Notification creation with audit events.
- Error semantics:
  - ResourceNotFoundError for missing entities.
  - ConflictError for integrity conflicts.
  - InvalidStateError for invalid state transitions.
- Auditing:
  - Centralized _audit helper records actor, action, entity type, visit context, and before/after states.

```mermaid
classDiagram
class EmergencyRepository {
+create_account(payload)
+authenticate(username, password)
+create_patient(payload)
+create_visit(payload)
+create_assessment(visit_id, payload)
+create_prediction(assessment_id, payload)
+create_review(prediction_id, payload)
+create_queue_entry(visit_id, payload)
+assign_bed(bed_id, payload)
+transition_bed_assignment(assignment_id, payload)
+create_alert(payload)
+create_notification(payload)
-_commit()
-_flush()
-_audit(action, entity_type, entity_id, ...)
}
```

**Diagram sources**
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)

**Section sources**
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)

### Data Models and Relationships
- Encounter models:
  - Patient: unique medical record number, demographic fields, relationships to encounters.
  - EmergencyVisit: visit code, patient link, timestamps, status, disposition, inference readiness, relationships to vitals, symptoms, predictions, queue entry.
  - VitalSign: per-encounter measurements with recorded_by and timestamps.
  - Symptom: free-text symptom entries linked to encounters.
  - TriagePrediction: predicted ESI, confidence, model version, SHAP features, timestamps.
  - QueueEntry: priority scoring and queue status per visit.
  - AuditLog: user actions and payloads for operational traceability.
- Existing ED models:
  - Roles, Users, Accounts, Patients, EdVisits, TriageAssessments, VitalSigns, ModelVersions, AiPredictions, ClinicalReviews, QueuePolicies, QueueEntries, EmergencyBeds, BedAssignments, Alerts, Notifications, AuditEvents.

```mermaid
erDiagram
PATIENT ||--o{ EMERGENCY_VISIT : "has"
EMERGENCY_VISIT ||--o{ VITAL_SIGN : "records"
EMERGENCY_VISIT ||--o{ SYMPTOM : "documents"
EMERGENCY_VISIT ||--o{ TRIAGE_PREDICTION : "receives"
EMERGENCY_VISIT ||--|| QUEUE_ENTRY : "queues"
AUDIT_LOG ||.. EMERGENCY_VISIT : "audits"
```

**Diagram sources**
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

**Section sources**
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [entities.py:35-274](file://backend/app/models/entities.py#L35-L274)

### API Endpoints and Authorization
- Endpoints:
  - POST /encounters: Create patient encounter (requires nurse or admin role).
  - GET /encounters/{id}: Retrieve encounter details (authenticated user).
  - PATCH/PUT /encounters/{id}: Update encounter fields and append vitals/symptoms (nurse, doctor, or admin roles).
- Authorization:
  - Role-based guards ensure only authorized users can perform sensitive operations.
- Response models:
  - Structured responses include patient, vitals, predictions, queue entry, and timestamps.

```mermaid
sequenceDiagram
participant N as "Nurse"
participant A as "Auth Middleware"
participant R as "Encounters Router"
participant S as "EncounterService"
N->>R : POST /encounters
R->>A : require_roles("nurse","admin")
A-->>R : Authorized
R->>S : create_patient_encounter(...)
S-->>R : EncounterResponse
R-->>N : 201 Created
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)

## Dependency Analysis
- API depends on services for business logic and on security/database dependencies for auth and sessions.
- Services depend on schemas for validation and models for persistence; they do not directly call repositories for the encounter flow but may coexist with repository-based flows for the existing ED schema.
- Repositories depend on models and schemas, encapsulating all data access and auditing.
- Validators are independent utilities used by services and tests to compute readiness.

```mermaid
graph LR
API["Endpoints"] --> SVC["EncounterService"]
SVC --> SCH["Schemas"]
SVC --> MOD["Models"]
REP["EmergencyRepository"] --> MOD
REP --> SCH
VAL["Validators"] --> SCH
API --> SEC["Security"]
API --> DB["Database Session"]
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)
- [database.py:33-41](file://backend/app/core/database.py#L33-L41)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)
- [database.py:33-41](file://backend/app/core/database.py#L33-L41)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)

## Performance Considerations
- Use selectinload to eagerly load related entities when retrieving encounters to avoid N+1 queries.
- Prefer partial vital sign updates to minimize payload size and preserve history.
- Ensure indexes on frequently queried columns (e.g., visit_code, arrival_at, status) to optimize lookups.
- Avoid unnecessary recomputation of readiness; cache derived values where appropriate.
- Use connection pooling and pool recycling settings to manage database connections efficiently.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Common errors and handling:
  - Not Found: ResourceNotFoundError mapped to 404 responses.
  - Conflict: ConflictError and InvalidStateError mapped to 409 responses for integrity or state issues.
  - Database Unavailable: SQLAlchemyError mapped to 503 responses.
- Logging strategy:
  - Services log exceptions with context (e.g., encounter IDs) before raising HTTP exceptions.
  - Repository uses centralized audit events to capture before/after states for critical operations.
- Transaction boundaries:
  - Services commit after successful writes and rollback on errors.
  - Repository wraps commits and flushes with conflict detection and rollback.

**Section sources**
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [encounter_service.py:144-150](file://backend/app/services/encounter_service.py#L144-L150)
- [encounter_service.py:207-213](file://backend/app/services/encounter_service.py#L207-L213)
- [emergency.py:70-82](file://backend/app/repositories/emergency.py#L70-L82)

## Conclusion
The service layer cleanly separates business rules from presentation and data access. EncounterService orchestrates patient intake and updates with robust validation, inference readiness computation, and audit logging. EmergencyRepository provides comprehensive domain-safe data access for the existing ED schema with consistent error semantics and auditing. Together, these components enable reliable triage workflows, status transitions, and integration points for external systems such as AI prediction services.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Implementing New Business Services
- Follow the pattern of defining Pydantic schemas for input/output validation.
- Implement service methods that accept a SQLAlchemy Session, validate inputs, enforce business rules, persist changes, and record audit logs.
- Use repository abstractions for complex multi-entity operations and maintain transaction boundaries within service methods.
- Add exception handlers for domain-specific errors and ensure consistent HTTP status codes.

**Section sources**
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [main.py:29-58](file://backend/app/main.py#L29-L58)

### Integrating with External Systems
- For AI inference, ensure assessments meet readiness criteria before invoking external models.
- Persist predictions with input snapshots and metadata for reproducibility.
- Use queue policies to prioritize cases based on effective ESI and waiting time.

**Section sources**
- [inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [emergency.py:375-419](file://backend/app/repositories/emergency.py#L375-L419)

### Testing Service Layer Functionality
- Use test clients to exercise endpoints with mocked repositories to isolate business logic.
- Verify state transitions, readiness derivation, and audit outcomes.
- Assert response models and side effects captured by fake repositories.

**Section sources**
- [test_patient_triage_flow.py:54-123](file://backend/tests/test_patient_triage_flow.py#L54-L123)
- [test_encounter_api.py:54-95](file://backend/tests/test_encounter_api.py#L54-L95)