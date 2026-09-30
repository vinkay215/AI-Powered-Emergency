# API Reference

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [routes.py](file://backend/app/api/routes.py)
- [health.py](file://backend/app/api/health.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [security.py](file://backend/app/core/security.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
- [encounter.py](file://backend/app/schemas/encounter.py)
- [config.py](file://backend/app/core/config.py)
- [emergency_repo.py](file://backend/app/repositories/emergency.py)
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
This document provides a comprehensive API reference for the FastAPI backend that powers emergency department workflows. It covers authentication, patient management, triage assessments, queue management, bed assignments, alerts, and notifications. Each endpoint includes HTTP methods, URL patterns, request/response schemas, validation rules, authentication requirements, status codes, and error handling patterns.

The API is versioned under /api/v1 and exposes OpenAPI documentation at /docs.

## Project Structure
The backend organizes endpoints into routers:
- Health probes under /health
- Core ED workflow endpoints under /api/v1 (authentication, patients, visits, triage, AI predictions, clinical reviews, queue, beds, alerts, notifications)
- Encounter endpoints under /encounters (a separate router with role-based access)

```mermaid
graph TB
A["FastAPI App<br/>main.py"] --> B["Health Router<br/>/health/*"]
A --> C["V1 Router<br/>/api/v1/*"]
A --> D["Encounters Router<br/>/encounters/*"]
C --> E["Authentication<br/>/auth/login, /auth/me"]
C --> F["Patients<br/>/patients/*"]
C --> G["Visits & Triage<br/>/visits/*, /triage-assessments/*"]
C --> H["Queue & Beds<br/>/queue, /beds/*"]
C --> I["AI & Reviews<br/>/model-versions, /ai-predictions/*, /clinical-review"]
C --> J["Alerts & Notifications<br/>/alerts, /notifications"]
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [encounters.py:14-67](file://backend/app/api/v1/endpoints/encounters.py#L14-L67)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [encounters.py:14-67](file://backend/app/api/v1/endpoints/encounters.py#L14-L67)

## Core Components
- Authentication: JWT-based access tokens issued on login; protected routes require a valid Bearer token.
- Schemas: Pydantic models define strict validation for requests and responses across all domains.
- Repository layer: Encapsulates data access and domain rules; raises domain errors mapped to HTTP responses.
- Security helpers: Password hashing, JWT creation/decoding, and configuration checks.

Key responsibilities:
- Validate inputs and enforce business rules via schemas and repository logic.
- Return consistent error formats using global exception handlers.
- Provide health probes for application and database readiness.

**Section sources**
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)
- [dependencies.py:24-83](file://backend/app/api/dependencies.py#L24-L83)
- [emergency_repo.py:50-155](file://backend/app/repositories/emergency.py#L50-L155)
- [emergency.py:30-403](file://backend/app/schemas/emergency.py#L30-L403)
- [encounter.py:1-189](file://backend/app/schemas/encounter.py#L1-L189)

## Architecture Overview
The API follows a layered architecture:
- Routes define HTTP endpoints and map to repository calls.
- Repositories implement transactional operations and domain constraints.
- Schemas enforce input/output contracts.
- Security middleware validates tokens and enforces roles where needed.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "FastAPI Routes"
participant Repo as "EmergencyRepository"
participant DB as "PostgreSQL"
Client->>API : POST /api/v1/auth/login {username/email, password}
API->>Repo : authenticate(identifier, password)
Repo->>DB : lookup account/user/role
DB-->>Repo : user data or null
Repo-->>API : user claims or None
API->>API : create_access_token(user)
API-->>Client : LoginResponse {access_token, expires_in, user}
```

**Diagram sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [emergency_repo.py:132-155](file://backend/app/repositories/emergency.py#L132-L155)
- [security.py:46-67](file://backend/app/core/security.py#L46-L67)

## Detailed Component Analysis

### Authentication Endpoints
- POST /api/v1/auth/login
  - Purpose: Authenticate user and issue JWT access token.
  - Request body: LoginRequest (username or email, password).
  - Response: LoginResponse (access_token, token_type, expires_in, user).
  - Status codes:
    - 200 OK on success.
    - 401 Unauthorized if credentials are invalid.
    - 503 Service Unavailable if JWT configuration is missing.
  - Notes: Requires no authentication. Returns WWW-Authenticate header on 401.

- GET /api/v1/auth/me
  - Purpose: Retrieve current authenticated user profile.
  - Authentication: Bearer token required.
  - Response: AuthenticatedUser.
  - Status codes:
    - 200 OK on success.
    - 401 Unauthorized if token is missing/invalid/expired.
    - 503 Service Unavailable if JWT configuration is missing.

- POST /accounts (provisioning)
  - Purpose: Create a new account for system provisioning.
  - Authentication: Requires X-Provisioning-Key header matching configured secret.
  - Request body: AccountCreate (role_code, display_name, username, password).
  - Response: AccountRead.
  - Status codes:
    - 201 Created on success.
    - 403 Forbidden if provisioning key is invalid.
    - 503 Service Unavailable if provisioning is not configured.

**Section sources**
- [routes.py:49-102](file://backend/app/api/routes.py#L49-L102)
- [emergency.py:30-81](file://backend/app/schemas/emergency.py#L30-L81)
- [dependencies.py:67-83](file://backend/app/api/dependencies.py#L67-L83)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)

### Patient Management Endpoints
- POST /api/v1/patients
  - Purpose: Create a patient record with optional emergency contacts.
  - Authentication: Bearer token required.
  - Request body: PatientCreate (patient_code, date_of_birth, biological_sex, phone, address, is_deidentified, emergency_contacts).
  - Response: PatientRead.
  - Validation: At most one primary emergency contact per patient.
  - Status codes:
    - 201 Created on success.
    - 409 Conflict on data conflicts.
    - 404 Not Found if referenced entities are missing.

- GET /api/v1/patients
  - Purpose: List patients with pagination.
  - Query parameters: limit (1–200), offset (≥0).
  - Response: list[PatientRead].

- GET /api/v1/patients/{patient_id}
  - Purpose: Get patient by ID.
  - Response: PatientRead.
  - Status codes:
    - 200 OK on success.
    - 404 Not Found if patient does not exist.

- GET /api/v1/patients/{patient_id}/emergency-contacts
  - Purpose: List emergency contacts for a patient.
  - Response: list[EmergencyContactRead].

- POST /api/v1/patients/{patient_id}/emergency-contacts
  - Purpose: Add an emergency contact to a patient.
  - Request body: EmergencyContactCreate.
  - Response: EmergencyContactRead.
  - Status codes:
    - 201 Created on success.
    - 404 Not Found if patient does not exist.

**Section sources**
- [routes.py:105-152](file://backend/app/api/routes.py#L105-L152)
- [emergency.py:83-122](file://backend/app/schemas/emergency.py#L83-L122)
- [emergency_repo.py:157-215](file://backend/app/repositories/emergency.py#L157-L215)

### Visit and Triage Assessment Endpoints
- POST /api/v1/visits
  - Purpose: Create an emergency visit for a patient.
  - Request body: EdVisitCreate (visit_code, patient_id, arrived_at, arrival_method, status, created_by).
  - Response: EdVisitRead.
  - Status codes:
    - 201 Created on success.
    - 404 Not Found if patient does not exist.

- GET /api/v1/visits/{visit_id}
  - Purpose: Get visit details.
  - Response: EdVisitRead.
  - Status codes:
    - 200 OK on success.
    - 404 Not Found if visit does not exist.

- POST /api/v1/visits/{visit_id}/triage-assessments
  - Purpose: Create a triage assessment and attach vital signs.
  - Request body: TriageAssessmentCreate (assessment_number optional, assessed_at, chief_complaint, symptom_description, medical_history, pain_score, consciousness_level, initial_esi, recorded_by, vital_signs).
  - Response: TriageAssessmentRead.
  - Validation:
    - Vital sign ranges enforced.
    - Systolic must be ≥ diastolic.
    - Readiness derived from complete, valid vital snapshots.
  - Status codes:
    - 201 Created on success.
    - 404 Not Found if visit does not exist.

- GET /api/v1/visits/{visit_id}/triage-assessments
  - Purpose: List assessments for a visit.
  - Response: list[TriageAssessmentRead].

- GET /api/v1/triage-assessments/{assessment_id}
  - Purpose: Get assessment details.
  - Response: TriageAssessmentRead.
  - Status codes:
    - 200 OK on success.
    - 404 Not Found if assessment does not exist.

- GET /api/v1/triage-assessments/{assessment_id}/vital-signs
  - Purpose: List vital signs for an assessment.
  - Response: list[VitalSignRead].

**Section sources**
- [routes.py:154-213](file://backend/app/api/routes.py#L154-L213)
- [emergency.py:124-233](file://backend/app/schemas/emergency.py#L124-L233)
- [emergency_repo.py:217-295](file://backend/app/repositories/emergency.py#L217-L295)

### AI Predictions and Clinical Reviews
- POST /api/v1/model-versions
  - Purpose: Register a model version for inference.
  - Request body: ModelVersionCreate (model_name, version, algorithm, training_dataset, dataset_version, artifact_uri, artifact_sha256, status, activated_at).
  - Response: ModelVersionRead.
  - Validation: SHA256 pattern enforced.

- POST /api/v1/triage-assessments/{assessment_id}/ai-predictions
  - Purpose: Record an AI prediction for an assessment.
  - Request body: AiPredictionCreate (model_version_id, predicted_esi, confidence, input_snapshot, class_probabilities, xai_explanation, latency_ms, completed_at).
  - Response: AiPredictionRead.
  - Validation:
    - Input snapshot required.
    - Prediction requires assessment ready_for_inference.
  - Status codes:
    - 201 Created on success.
    - 404 Not Found if assessment or model version missing.
    - 409 Conflict if assessment not ready for inference.

- POST /api/v1/ai-predictions/{prediction_id}/clinical-review
  - Purpose: Perform clinical review of an AI prediction.
  - Request body: ClinicalReviewCreate (doctor_id, decision, final_esi, override_reason).
  - Response: ClinicalReviewRead.
  - Validation:
    - Override reason minimum length when overridden.
    - Confirmed decisions cannot include override reason.
  - Status codes:
    - 201 Created on success.
    - 404 Not Found if prediction not found.
    - 409 Conflict if state constraints violated.

**Section sources**
- [routes.py:216-251](file://backend/app/api/routes.py#L216-L251)
- [emergency.py:235-306](file://backend/app/schemas/emergency.py#L235-L306)
- [emergency_repo.py:297-373](file://backend/app/repositories/emergency.py#L297-L373)

### Queue Management Endpoints
- POST /api/v1/visits/{visit_id}/queue
  - Purpose: Create a queue entry for a visit.
  - Request body: QueueEntryCreate (policy_id optional, effective_esi, waiting_seconds, priority_score optional, reassessment_due_at).
  - Response: QueueEntryRead.
  - Behavior: Computes priority score if not provided based on policy weights.
  - Status codes:
    - 201 Created on success.
    - 404 Not Found if visit or policy missing.

- GET /api/v1/queue
  - Purpose: List active queue entries.
  - Query parameters: limit (1–500).
  - Response: list[QueueEntryRead].

- PATCH /api/v1/queue/{queue_entry_id}
  - Purpose: Update queue entry status and optionally waiting time.
  - Request body: QueueEntryUpdate (status, waiting_seconds).
  - Response: QueueEntryRead.
  - Status codes:
    - 200 OK on success.
    - 404 Not Found if queue entry missing.

**Section sources**
- [routes.py:254-281](file://backend/app/api/routes.py#L254-L281)
- [emergency.py:308-332](file://backend/app/schemas/emergency.py#L308-L332)
- [emergency_repo.py:375-453](file://backend/app/repositories/emergency.py#L375-L453)

### Bed Assignment Endpoints
- GET /api/v1/beds
  - Purpose: List active emergency beds.
  - Response: list[EmergencyBedRead].

- POST /api/v1/beds/{bed_id}/assignments
  - Purpose: Assign a bed to a visit.
  - Request body: BedAssignmentCreate (visit_id, assigned_by, status reserved|occupied).
  - Response: BedAssignmentRead.
  - Validation: Bed must be available; visit cannot have an active assignment already.
  - Status codes:
    - 201 Created on success.
    - 404 Not Found if bed or visit missing.
    - 409 Conflict if visit already has active assignment.

- PATCH /api/v1/bed-assignments/{assignment_id}
  - Purpose: Transition bed assignment state.
  - Request body: BedAssignmentTransition (status occupied|released|cancelled, actor_id, release_note).
  - Response: BedAssignmentRead.
  - Validation: State transitions constrained (reserved→occupied|released|cancelled; occupied→released).
  - Status codes:
    - 200 OK on success.
    - 404 Not Found if assignment or bed missing.
    - 409 Conflict if transition not allowed.

**Section sources**
- [routes.py:284-310](file://backend/app/api/routes.py#L284-L310)
- [emergency.py:334-367](file://backend/app/schemas/emergency.py#L334-L367)
- [emergency_repo.py:455-559](file://backend/app/repositories/emergency.py#L455-L559)

### Alerts and Notifications
- POST /api/v1/alerts
  - Purpose: Create an alert for a visit.
  - Request body: AlertCreate (visit_id, prediction_id optional, alert_key, alert_type, severity, esi_level optional, reason).
  - Response: AlertRead.
  - Validation: Severity must be critical|high|warning|info; ESI level 1–5 if provided.

- POST /api/v1/notifications
  - Purpose: Create a notification for a user.
  - Request body: NotificationCreate (user_id, alert_id optional, visit_id optional, notification_type, title, message, channel in_app|websocket|email|sms).
  - Response: NotificationRead.

**Section sources**
- [routes.py:313-330](file://backend/app/api/routes.py#L313-L330)
- [emergency.py:369-403](file://backend/app/schemas/emergency.py#L369-L403)

### Health Probes
- GET /health
  - Purpose: Application health check.
  - Response: {"status": "ok"}

- GET /health/database
  - Purpose: Database connectivity and schema verification.
  - Response: {"status": "ok", "database": "...", "schema": "...", "postgres_version": "..."}
  - Status codes:
    - 200 OK on success.
    - 503 Service Unavailable if connection fails or schema mismatch.

**Section sources**
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)

### Encounter Endpoints (/encounters)
These endpoints manage emergency encounters with role-based access control.

- POST /encounters
  - Purpose: Create a new encounter (intake).
  - Authentication: Requires role nurse or admin.
  - Request body: EncounterCreate (patient, chief_complaint, symptom_text, vital_signs optional).
  - Response: EncounterResponse.
  - Validation:
    - Patient fields validated (MRN, name, age, sex normalization).
    - Vital signs ranges enforced; blood pressure consistency checked.
    - Encounter readiness computed from vital completeness.
  - Status codes:
    - 201 Created on success.
    - 500 Internal Server Error on persistence failures.

- GET /encounters/{encounter_id}
  - Purpose: Get encounter details.
  - Authentication: Requires bearer token.
  - Response: EncounterResponse.
  - Status codes:
    - 200 OK on success.
    - 404 Not Found if encounter missing.

- PATCH /encounters/{encounter_id}
- PUT /encounters/{encounter_id}
  - Purpose: Update encounter information and append symptoms/vitals; do not delete history.
  - Authentication: Requires role doctor or admin (update), nurse can create.
  - Request body: EncounterUpdate (chief_complaint, symptom_text, chronic_comorbidities, vital_signs, status).
  - Response: EncounterResponse.
  - Validation:
    - Cannot set status to completed directly; disposition flow required.
    - Vital signs ranges and consistency enforced.
  - Status codes:
    - 200 OK on success.
    - 422 Unprocessable Content if invalid status transition.
    - 500 Internal Server Error on persistence failures.

**Section sources**
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter.py:31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)

## Dependency Analysis
- Authentication dependency chain:
  - get_current_user extracts Bearer token, decodes JWT, verifies claims, and resolves user from repository.
  - require_provisioning_key ensures account creation is gated by a secure header.
- Repository dependencies:
  - All CRUD operations depend on SQLAlchemy sessions and raise domain-specific exceptions mapped to HTTP errors.
- Schema validation:
  - Pydantic models enforce field types, ranges, and cross-field constraints (e.g., blood pressure, override reasons).

```mermaid
flowchart TD
Start(["Request"]) --> Auth{"Bearer Token?"}
Auth --> |No| Err401["401 Unauthorized"]
Auth --> |Yes| Decode["Decode JWT"]
Decode --> Valid{"Valid Claims?"}
Valid --> |No| Err401
Valid --> Resolve["Resolve User"]
Resolve --> Exists{"User Active?"}
Exists --> |No| Err401
Exists --> Proceed["Proceed to Endpoint"]
```

**Diagram sources**
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:70-84](file://backend/app/core/security.py#L70-L84)

**Section sources**
- [dependencies.py:24-83](file://backend/app/api/dependencies.py#L24-L83)
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)

## Performance Considerations
- Pagination:
  - Patient listing supports limit and offset to avoid large payloads.
  - Queue listing supports limit to cap results.
- Database queries:
  - Use of selectinload for eager loading related entities in encounter service reduces N+1 queries.
- Validation overhead:
  - Pydantic validators run per request; keep payloads minimal and reuse schemas.
- Concurrency:
  - Bed assignment uses row-level locking to prevent race conditions during assignment transitions.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common errors and their meanings:
- 401 Unauthorized: Missing or invalid Bearer token; ensure Authorization header is set correctly.
- 403 Forbidden: Invalid provisioning key for account creation.
- 404 Not Found: Resource (patient, visit, assessment, queue entry, bed) not found.
- 409 Conflict: Data conflict (duplicate assignment, invalid state transition, integrity constraint violation).
- 422 Unprocessable Content: Invalid status transition (e.g., marking encounter completed outside disposition flow).
- 500 Internal Server Error: Persistence failure in encounter service; check logs and database connectivity.
- 503 Service Unavailable: JWT configuration missing or database connection issues.

Global exception mapping:
- ResourceNotFoundError → 404
- ConflictError → 409
- InvalidStateError → 409
- SQLAlchemyError → 503

**Section sources**
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [emergency_repo.py:50-83](file://backend/app/repositories/emergency.py#L50-L83)
- [health.py:20-46](file://backend/app/api/health.py#L20-L46)

## Conclusion
The API provides robust, versioned endpoints for authentication, patient management, triage assessments, AI-driven predictions, clinical reviews, queue management, and bed assignments. Strict schema validation and repository-level business rules ensure data integrity and safety. Clients should handle standard HTTP status codes and use the OpenAPI docs at /docs for interactive exploration.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Versioning
- Base path: /api/v1
- Root endpoint returns message and docs link.

**Section sources**
- [main.py:11-15](file://backend/app/main.py#L11-L15)
- [main.py:61-63](file://backend/app/main.py#L61-L63)

### Rate Limiting Policies
- No explicit rate limiting middleware is implemented in the backend.
- Clients should implement client-side retry/backoff strategies and respect server responses.

[No sources needed since this section provides general guidance]

### Integration Guidelines for Clients
- Authentication:
  - Obtain access token via POST /api/v1/auth/login.
  - Include Authorization: Bearer <token> on protected endpoints.
- Payloads:
  - Follow schema definitions strictly; validate ranges and required fields.
- Errors:
  - Handle 4xx/5xx responses and inspect detail messages.
- Health:
  - Use /health and /health/database for readiness checks.

**Section sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)