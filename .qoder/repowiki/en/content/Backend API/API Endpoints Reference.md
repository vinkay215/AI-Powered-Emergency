# API Endpoints Reference

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [routes.py](file://backend/app/api/routes.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [security.py](file://backend/app/core/security.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [emergency_schemas.py](file://backend/app/schemas/emergency.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [encounter_models.py](file://backend/app/models/encounter.py)
- [health.py](file://backend/app/api/health.py)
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
This document provides a comprehensive reference for all RESTful endpoints exposed by the backend, with a focus on encounter management: creating encounters, retrieving details, updating status and vital signs, triage assessment workflows, AI prediction lifecycle, queue management, bed assignment, alerts, and notifications. It specifies HTTP methods, URL patterns, request/response schemas, authentication requirements, validation rules, error responses, and status codes. It also includes practical usage examples for common workflows such as patient intake, triage assessment, and status updates.

## Project Structure
The FastAPI application mounts routers under a base path and exposes protected endpoints via Bearer JWT authentication. The core emergency workflow endpoints live under /api/v1, while a separate v1 router is mounted at /encounters for the newer encounter service. Health probes are available under /health.

```mermaid
graph TB
Client["Client"] --> App["FastAPI App<br/>/"]
App --> Health["Health Router<br/>/health*"]
App --> V1["V1 Router<br/>/api/v1*"]
V1 --> Protected["Protected Subrouter<br/>Bearer JWT"]
V1 --> Accounts["Accounts & Auth<br/>POST /accounts, POST /auth/login"]
V1 --> Patients["Patients<br/>GET/POST /patients, GET /patients/{id}"]
V1 --> Visits["Visits & Triage<br/>POST /visits, POST /visits/{id}/triage-assessments"]
V1 --> Queue["Queue<br/>GET /queue, PATCH /queue/{id}"]
V1 --> Beds["Beds<br/>GET /beds, POST /beds/{id}/assignments, PATCH /bed-assignments/{id}"]
V1 --> Alerts["Alerts & Notifications<br/>POST /alerts, POST /notifications"]
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [health.py:12-46](file://backend/app/api/health.py#L12-L46)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [health.py:12-46](file://backend/app/api/health.py#L12-L46)

## Core Components
- Authentication: Bearer JWT tokens issued by /api/v1/auth/login; protected routes require valid tokens.
- Schemas: Pydantic models define strict validation for requests and responses across patients, visits, triage assessments, vital signs, queue entries, beds, alerts, and notifications.
- Repository layer: Encapsulates database operations and enforces business rules (e.g., visit status transitions, queue policy selection).
- Encounter service: Provides transactional logic for the newer encounter model including creation, retrieval, and updates with vital sign snapshots and inference readiness.

**Section sources**
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)
- [dependencies.py:24-83](file://backend/app/api/dependencies.py#L24-L83)
- [emergency_schemas.py:30-403](file://backend/app/schemas/emergency.py#L30-L403)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)

## Architecture Overview
The API follows a layered architecture:
- Routes handle HTTP concerns and delegate to repository or service layers.
- Repository manages persistence and domain constraints.
- Service encapsulates complex transactions and cross-entity updates.
- Models represent database tables and relationships.

```mermaid
sequenceDiagram
participant C as "Client"
participant R as "FastAPI Route"
participant D as "Auth Dependency"
participant Repo as "EmergencyRepository"
participant DB as "Database"
C->>R : POST /api/v1/auth/login {username/email, password}
R->>Repo : authenticate(identifier, password)
Repo->>DB : lookup account/user/role
DB-->>Repo : credentials + role
Repo-->>R : user data
R->>D : create_access_token(user)
D-->>R : access_token, expires_in
R-->>C : LoginResponse {access_token, user}
```

**Diagram sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [security.py:46-67](file://backend/app/core/security.py#L46-L67)
- [emergency.py:132-155](file://backend/app/repositories/emergency.py#L132-L155)

## Detailed Component Analysis

### Authentication and Authorization
- POST /api/v1/auth/login
  - Purpose: Authenticate and obtain a Bearer token.
  - Request body: username or email plus password.
  - Response: access_token, token_type, expires_in, user profile.
  - Status codes: 200 on success; 401 if credentials invalid; 503 if JWT not configured.
  - Notes: Requires no prior auth.

- Protected endpoints
  - Require Authorization: Bearer <token>.
  - Token must contain required claims and be valid.
  - If missing or invalid: 401 Unauthorized with WWW-Authenticate header.

- Account provisioning
  - POST /api/v1/accounts requires X-Provisioning-Key header matching secret key.
  - Returns 503 if provisioning not configured; 403 if key invalid.

**Section sources**
- [routes.py:49-95](file://backend/app/api/routes.py#L49-L95)
- [dependencies.py:24-64](file://backend/app/api/dependencies.py#L24-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)

### Patient Management
- POST /api/v1/patients
  - Creates a patient with optional emergency contacts.
  - Validates at most one primary contact.
  - Returns PatientRead.
  - Status: 201 Created.

- GET /api/v1/patients
  - Lists patients with pagination via limit and offset query parameters.
  - Default limit=50, offset=0; limits enforced server-side.

- GET /api/v1/patients/{patient_id}
  - Retrieves a specific patient.
  - Returns 404 if not found.

- GET /api/v1/patients/{patient_id}/emergency-contacts
  - Lists emergency contacts for a patient.

- POST /api/v1/patients/{patient_id}/emergency-contacts
  - Adds an emergency contact to a patient.

**Section sources**
- [routes.py:105-151](file://backend/app/api/routes.py#L105-L151)
- [emergency_schemas.py:83-122](file://backend/app/schemas/emergency.py#L83-L122)
- [emergency.py:157-215](file://backend/app/repositories/emergency.py#L157-L215)

### Visit and Triage Assessment Workflow
- POST /api/v1/visits
  - Creates an ED visit linked to a patient.
  - Sets initial status to registered.
  - Returns EdVisitRead.

- GET /api/v1/visits/{visit_id}
  - Retrieves visit details.

- POST /api/v1/visits/{visit_id}/triage-assessments
  - Creates a triage assessment with vital signs.
  - Server computes readiness based on complete, valid vital-sign snapshot.
  - Updates visit status to triage_in_progress during creation.
  - Returns TriageAssessmentRead.

- GET /api/v1/visits/{visit_id}/triage-assessments
  - Lists assessments for a visit.

- GET /api/v1/triage-assessments/{assessment_id}
  - Retrieves a specific assessment.

- GET /api/v1/triage-assessments/{assessment_id}/vital-signs
  - Lists vital signs recorded for an assessment.

**Section sources**
- [routes.py:154-213](file://backend/app/api/routes.py#L154-L213)
- [emergency_schemas.py:124-233](file://backend/app/schemas/emergency.py#L124-L233)
- [emergency.py:217-295](file://backend/app/repositories/emergency.py#L217-L295)

### AI Predictions and Clinical Review
- POST /api/v1/model-versions
  - Registers a model version for triage predictions.

- POST /api/v1/triage-assessments/{assessment_id}/ai-predictions
  - Creates an AI prediction for an assessment.
  - Requires assessment ready_for_inference and a valid model_version_id.
  - Returns AiPredictionRead.

- POST /api/v1/ai-predictions/{prediction_id}/clinical-review
  - Records a doctor’s review decision (confirmed or overridden).
  - Enforces consistency between predicted ESI and final ESI per decision.
  - Updates visit status to awaiting_review upon review creation.

**Section sources**
- [routes.py:216-251](file://backend/app/api/routes.py#L216-L251)
- [emergency_schemas.py:235-306](file://backend/app/schemas/emergency.py#L235-L306)
- [emergency.py:297-373](file://backend/app/repositories/emergency.py#L297-L373)

### Queue Management
- POST /api/v1/visits/{visit_id}/queue
  - Creates a queue entry for a visit.
  - Selects active queue policy if none provided; calculates priority score using ESI and waiting time weights.
  - Updates visit status to queued.

- GET /api/v1/queue
  - Lists active queue entries with limit parameter.

- PATCH /api/v1/queue/{queue_entry_id}
  - Updates queue entry status and optionally waiting_seconds.
  - Marks closed_at when status becomes closed.

**Section sources**
- [routes.py:254-281](file://backend/app/api/routes.py#L254-L281)
- [emergency_schemas.py:308-332](file://backend/app/schemas/emergency.py#L308-L332)
- [emergency.py:375-453](file://backend/app/repositories/emergency.py#L375-L453)

### Bed Assignment
- GET /api/v1/beds
  - Lists active beds.

- POST /api/v1/beds/{bed_id}/assignments
  - Assigns a bed to a visit with reserved or occupied status.
  - Ensures bed availability and prevents duplicate active assignments.

- PATCH /api/v1/bed-assignments/{assignment_id}
  - Transitions bed assignment state (occupied, released, cancelled).
  - Enforces allowed transitions and timestamps accordingly.

**Section sources**
- [routes.py:284-310](file://backend/app/api/routes.py#L284-L310)
- [emergency_schemas.py:334-367](file://backend/app/schemas/emergency.py#L334-L367)
- [emergency.py:455-559](file://backend/app/repositories/emergency.py#L455-L559)

### Alerts and Notifications
- POST /api/v1/alerts
  - Creates an alert tied to a visit or prediction with severity and reason.

- POST /api/v1/notifications
  - Creates a notification directed to a user, optionally referencing an alert or visit.

**Section sources**
- [routes.py:313-330](file://backend/app/api/routes.py#L313-L330)
- [emergency_schemas.py:369-403](file://backend/app/schemas/emergency.py#L369-L403)
- [emergency.py:561-591](file://backend/app/repositories/emergency.py#L561-L591)

### New Encounter Service Endpoints (/encounters)
These endpoints provide a streamlined encounter model with integrated vital signs and inference readiness.

- POST /encounters
  - Creates a new encounter for a patient (creates or updates patient record).
  - Accepts chief complaint, symptom text, and optional vital signs input.
  - Generates a unique visit code and sets initial status to intake.
  - Computes is_ready_for_inference based on completeness of vital signs.
  - Audits the creation event.
  - Returns EncounterResponse.
  - Status: 201 Created.
  - Roles: nurse, admin.

- GET /encounters/{encounter_id}
  - Retrieves encounter details including patient, vital signs history, predictions, and queue entry.
  - Requires authenticated user.
  - Status: 200 OK; 404 if not found.

- PATCH /encounters/{encounter_id}
  - Updates encounter fields: chief_complaint, symptom_text, chronic_comorbidities, vital_signs, status.
  - Appends new symptom entries and vital sign snapshots when provided.
  - Prevents direct completion via status update; completion must go through disposition process.
  - Recomputes is_ready_for_inference after vital sign updates.
  - Audits changes.
  - Returns EncounterResponse.
  - Roles: nurse, doctor, admin.

- PUT /encounters/{encounter_id}
  - Same behavior as PATCH for updating without deleting history.

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)
- [encounter_models.py:20-157](file://backend/app/models/encounter.py#L20-L157)

### Validation Rules and Schemas
Key validation highlights:
- Blood pressure consistency: diastolic must be less than systolic where both present.
- Vital signs ranges: heart rate, respiratory rate, SpO2, temperature, pain scale bounded within clinical ranges.
- Text normalization: trimming whitespace for required fields; sex normalization to canonical values.
- Readiness flags: derived server-side from presence and validity of vital signs.

**Section sources**
- [encounter_schemas.py:10-124](file://backend/app/schemas/encounter.py#L10-L124)
- [emergency_schemas.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)

### Error Responses and Status Codes
Common error responses:
- 400 Bad Request: Invalid request payload (Pydantic validation errors).
- 401 Unauthorized: Missing or invalid Bearer token.
- 403 Forbidden: Invalid provisioning key.
- 404 Not Found: Resource not found.
- 409 Conflict: Business rule violations (e.g., invalid state transitions, conflicts).
- 500 Internal Server Error: Database write failures in encounter service.
- 503 Service Unavailable: JWT configuration issues, database unavailability, or provisioning not configured.

Global exception handlers map repository errors to consistent JSON responses.

**Section sources**
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [encounter_service.py:144-150](file://backend/app/services/encounter_service.py#L144-L150)
- [emergency.py:70-82](file://backend/app/repositories/emergency.py#L70-L82)

### Usage Examples

#### Patient Intake (New Encounter)
- Method: POST
- Path: /encounters
- Headers: Authorization: Bearer <token>
- Body:
  - patient: medical_record_number, full_name, age, biological_sex, phone (optional), chronic_comorbidities (optional)
  - chief_complaint: string
  - symptom_text: string
  - vital_signs: optional partial set of vitals
- Response: EncounterResponse with encounter id, visit_code, patient, arrival_time, status=intake, is_ready_for_inference flag, vital_signs list, predictions list, queue_entry (if any), timestamps.

Notes:
- If vital_signs are incomplete, is_ready_for_inference will be false until all required fields are present and valid.
- A new encounter always starts in intake status.

#### Triage Assessment (Legacy Visit Flow)
- Method: POST
- Path: /api/v1/visits/{visit_id}/triage-assessments
- Headers: Authorization: Bearer <token>
- Body:
  - assessed_at, chief_complaint, symptom_description (optional), medical_history (optional), pain_score (optional), consciousness_level (optional), initial_esi (optional), recorded_by, vital_signs array
- Response: TriageAssessmentRead
- Behavior: Visit status updated to triage_in_progress; readiness computed from vital signs.

#### Status Updates (Encounter)
- Method: PATCH or PUT
- Path: /encounters/{encounter_id}
- Headers: Authorization: Bearer <token>
- Body:
  - chief_complaint (optional), symptom_text (optional), chronic_comorbidities (optional), vital_signs (optional), status (optional)
- Response: Updated EncounterResponse
- Constraints: Directly setting status to completed is rejected; use disposition flow instead.

#### Queue Entry Creation
- Method: POST
- Path: /api/v1/visits/{visit_id}/queue
- Headers: Authorization: Bearer <token>
- Body:
  - policy_id (optional), effective_esi, waiting_seconds (default 0), priority_score (optional), reassessment_due_at (optional)
- Response: QueueEntryRead
- Behavior: Visit status updated to queued; priority score calculated if not provided.

#### Bed Assignment
- Method: POST
- Path: /api/v1/beds/{bed_id}/assignments
- Headers: Authorization: Bearer <token>
- Body:
  - visit_id, assigned_by, status (reserved or occupied)
- Response: BedAssignmentRead
- Behavior: Bed status updated; prevents duplicate active assignments.

### Query Parameters, Pagination, and Filtering
- Patients listing supports limit and offset for pagination.
- Queue listing supports limit to cap results.
- No explicit filtering beyond these parameters is exposed in current endpoints.

**Section sources**
- [routes.py:113-119](file://backend/app/api/routes.py#L113-L119)
- [routes.py:267-272](file://backend/app/api/routes.py#L267-L272)

### Rate Limiting
No rate limiting middleware is currently configured in the backend. Clients should implement client-side retry/backoff strategies and respect server error responses.

[No sources needed since this section provides general guidance]

## Dependency Analysis
The API depends on:
- JWT-based authentication for protected routes.
- Pydantic schemas for robust request validation.
- SQLAlchemy ORM for data access with transactional boundaries.
- Repository layer enforcing business rules and audit logging.

```mermaid
graph LR
Routes["Routes<br/>/api/v1*, /encounters*"] --> Security["Security<br/>JWT decode, roles"]
Routes --> Repos["Repository<br/>Business rules, audits"]
Routes --> Service["EncounterService<br/>Transactions, readiness"]
Repos --> Models["Models<br/>ORM entities"]
Service --> Models
Security --> Config["Settings<br/>Secrets, JWT config"]
```

**Diagram sources**
- [routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [security.py:39-84](file://backend/app/core/security.py#L39-L84)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter_models.py:20-157](file://backend/app/models/encounter.py#L20-L157)

**Section sources**
- [routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [security.py:39-84](file://backend/app/core/security.py#L39-L84)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter_models.py:20-157](file://backend/app/models/encounter.py#L20-L157)

## Performance Considerations
- Use selective queries via repository methods to avoid N+1 problems.
- Leverage pagination for large lists (patients, queue).
- Avoid sending unnecessary fields in request bodies; rely on schema defaults.
- Batch operations where possible (e.g., adding multiple vital signs in a single assessment).
- Monitor database performance and adjust indexes as needed.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- 401 Unauthorized: Ensure Authorization header contains a valid Bearer token; verify token expiration and claims.
- 403 Forbidden: Provisioning endpoint requires correct X-Provisioning-Key header.
- 404 Not Found: Verify resource IDs; check that parent resources exist before creating dependent resources.
- 409 Conflict: Check business rules (e.g., bed availability, invalid state transitions); resolve conflicts before retrying.
- 503 Service Unavailable: JWT configuration or database connectivity issues; check environment settings and database health.

Health checks:
- GET /health returns basic status.
- GET /health/database verifies database connectivity and schema.

**Section sources**
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [dependencies.py:28-64](file://backend/app/api/dependencies.py#L28-L64)

## Conclusion
The API provides a robust set of endpoints for managing emergency department workflows, including patient intake, triage assessment, AI-driven predictions, queue management, and bed assignments. Strong validation via Pydantic schemas ensures data integrity, while repository and service layers enforce business rules and maintain audit trails. Authentication is secured with JWT tokens, and global exception handling standardizes error responses. For optimal usage, follow the documented workflows and adhere to validation constraints and status transition rules.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Endpoint Summary Table

- Authentication
  - POST /api/v1/auth/login
    - Request: {username|email, password}
    - Response: {access_token, token_type, expires_in, user}
    - Status: 200, 401, 503

- Patients
  - POST /api/v1/patients
    - Request: PatientCreate (+ emergency_contacts)
    - Response: PatientRead
    - Status: 201
  - GET /api/v1/patients?limit&offset
    - Response: list[PatientRead]
  - GET /api/v1/patients/{patient_id}
    - Response: PatientRead
  - GET /api/v1/patients/{patient_id}/emergency-contacts
    - Response: list[EmergencyContactRead]
  - POST /api/v1/patients/{patient_id}/emergency-contacts
    - Request: EmergencyContactCreate
    - Response: EmergencyContactRead

- Visits and Triage
  - POST /api/v1/visits
    - Request: EdVisitCreate
    - Response: EdVisitRead
  - GET /api/v1/visits/{visit_id}
    - Response: EdVisitRead
  - POST /api/v1/visits/{visit_id}/triage-assessments
    - Request: TriageAssessmentCreate
    - Response: TriageAssessmentRead
  - GET /api/v1/visits/{visit_id}/triage-assessments
    - Response: list[TriageAssessmentRead]
  - GET /api/v1/triage-assessments/{assessment_id}
    - Response: TriageAssessmentRead
  - GET /api/v1/triage-assessments/{assessment_id}/vital-signs
    - Response: list[VitalSignRead]

- AI Predictions and Reviews
  - POST /api/v1/model-versions
    - Request: ModelVersionCreate
    - Response: ModelVersionRead
  - POST /api/v1/triage-assessments/{assessment_id}/ai-predictions
    - Request: AiPredictionCreate
    - Response: AiPredictionRead
  - POST /api/v1/ai-predictions/{prediction_id}/clinical-review
    - Request: ClinicalReviewCreate
    - Response: ClinicalReviewRead

- Queue
  - POST /api/v1/visits/{visit_id}/queue
    - Request: QueueEntryCreate
    - Response: QueueEntryRead
  - GET /api/v1/queue?limit
    - Response: list[QueueEntryRead]
  - PATCH /api/v1/queue/{queue_entry_id}
    - Request: QueueEntryUpdate
    - Response: QueueEntryRead

- Beds
  - GET /api/v1/beds
    - Response: list[EmergencyBedRead]
  - POST /api/v1/beds/{bed_id}/assignments
    - Request: BedAssignmentCreate
    - Response: BedAssignmentRead
  - PATCH /api/v1/bed-assignments/{assignment_id}
    - Request: BedAssignmentTransition
    - Response: BedAssignmentRead

- Alerts and Notifications
  - POST /api/v1/alerts
    - Request: AlertCreate
    - Response: AlertRead
  - POST /api/v1/notifications
    - Request: NotificationCreate
    - Response: NotificationRead

- Encounters (New Service)
  - POST /encounters
    - Request: EncounterCreate
    - Response: EncounterResponse
    - Status: 201
  - GET /encounters/{encounter_id}
    - Response: EncounterResponse
  - PATCH /encounters/{encounter_id}
    - Request: EncounterUpdate
    - Response: EncounterResponse
  - PUT /encounters/{encounter_id}
    - Request: EncounterUpdate
    - Response: EncounterResponse

**Section sources**
- [routes.py:49-330](file://backend/app/api/routes.py#L49-L330)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [emergency_schemas.py:30-403](file://backend/app/schemas/emergency.py#L30-L403)
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)