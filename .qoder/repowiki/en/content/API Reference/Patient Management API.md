# Patient Management API

<cite>
**Referenced Files in This Document**
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [encounter.py](file://backend/app/schemas/encounter.py)
- [encounter_models.py](file://backend/app/models/encounter.py)
- [security.py](file://backend/app/core/security.py)
- [routes.py](file://backend/app/api/routes.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [002_patient_encounter_api.sql](file://database/migrations/002_patient_encounter_api.sql)
- [main.py](file://backend/app/main.py)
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

## Introduction
This document specifies the patient encounter management endpoints for emergency department workflows. It covers creating, retrieving, and updating patient encounters, including request/response schemas, validation rules, role-based access control, error responses, and business logic around encounter lifecycle, audit trails, and data integrity constraints.

## Project Structure
The patient encounter API is implemented under the FastAPI application:
- Endpoints are defined in a dedicated router for /api/v1/encounters
- Schemas define input/output models and validation rules
- Service layer implements transactional business logic
- Models map to database tables and relationships
- Security provides JWT authentication and role checks
- Database migrations define schema and constraints

```mermaid
graph TB
Client["Client"] --> API["FastAPI Router<br/>/api/v1/encounters"]
API --> Auth["Role Guard<br/>require_roles/get_current_user"]
API --> Service["EncounterService"]
Service --> DB["SQLAlchemy Session"]
DB --> Models["ORM Models<br/>EmergencyVisit, Patient, VitalSign, AuditLog"]
```

**Diagram sources**
- [encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter_models.py:20-157](file://backend/app/models/encounter.py#L20-L157)

**Section sources**
- [encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)

## Core Components
- Endpoints: POST /api/v1/encounters, GET /api/v1/encounters/{id}, PATCH/PUT /api/v1/encounters/{id}
- Schemas: EncounterCreate, EncounterUpdate, EncounterResponse, VitalSignsInput, PatientCreate, EncounterStatus
- Service: EncounterService methods for create, get, update with transaction handling and audit logging
- Models: EmergencyVisit (encounter), Patient, VitalSign, Symptom, TriagePrediction, QueueEntry, AuditLog
- Security: JWT-based authentication and role enforcement (nurse, doctor, admin)

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter.py:19-189](file://backend/app/schemas/encounter.py#L19-L189)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter_models.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)

## Architecture Overview
The API follows a layered architecture:
- HTTP layer: FastAPI routers handle requests, validate payloads, enforce roles
- Service layer: Encapsulates business logic, transactions, and audit logging
- Data layer: SQLAlchemy ORM interacts with PostgreSQL, enforcing constraints via models and migrations

```mermaid
sequenceDiagram
participant C as "Client"
participant R as "Router<br/>/api/v1/encounters"
participant A as "Auth<br/>require_roles/get_current_user"
participant S as "EncounterService"
participant D as "DB Session"
participant M as "Models"
C->>R : POST /api/v1/encounters {EncounterCreate}
R->>A : Validate role (nurse/admin)
A-->>R : CurrentUser
R->>S : create_patient_encounter(data, nurse_id)
S->>D : Begin transaction
S->>M : Upsert Patient, create EmergencyVisit, append Symptom
S->>M : Append VitalSign if provided
S->>M : Create AuditLog
S->>D : Commit
S-->>R : EncounterResponse
R-->>C : 201 Created + JSON
C->>R : GET /api/v1/encounters/{id}
R->>A : Validate user (any authenticated)
A-->>R : CurrentUser
R->>S : get_encounter_by_id(id)
S->>D : Query with eager loads
S-->>R : EncounterResponse
R-->>C : 200 OK + JSON
C->>R : PATCH/PUT /api/v1/encounters/{id} {EncounterUpdate}
R->>A : Validate role (nurse/doctor/admin)
A-->>R : CurrentUser
R->>S : update_encounter(id, data, user_id)
S->>D : Begin transaction
S->>M : Update fields, append new Symptom/VitalSign
S->>M : Create AuditLog
S->>D : Commit
S-->>R : EncounterResponse
R-->>C : 200 OK + JSON
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)
- [encounter_models.py:43-157](file://backend/app/models/encounter.py#L43-L157)

## Detailed Component Analysis

### Endpoint: Create Encounter
- Method: POST
- URL: /api/v1/encounters
- Role requirement: nurse or admin
- Request body: EncounterCreate
  - patient: PatientCreate
    - medical_record_number: string (2–20 chars)
    - full_name: string (2–100 chars)
    - age: integer (0–120)
    - biological_sex: enum ("Male", "Female"; accepts normalized variants)
    - phone: optional string (max 20)
    - chronic_comorbidities: optional string (max 2000)
  - chief_complaint: string (2–255 chars)
  - symptom_text: string (5–5000 chars)
  - vital_signs: optional VitalSignsInput
    - heart_rate: float (30–220)
    - systolic_bp: float (50–250)
    - diastolic_bp: float (30–150; must be < systolic)
    - respiratory_rate: float (8–60)
    - spo2: float (50–100)
    - temperature: float (32.0–43.0)
    - pain_scale: int (0–10)
- Response: 201 Created with EncounterResponse
  - id: UUID
  - visit_code: string
  - patient: PatientResponse
  - arrival_time: datetime (UTC)
  - chief_complaint: string
  - symptom_text: string
  - status: "intake"
  - is_ready_for_inference: boolean (true only when all vital signs present)
  - vital_signs: list of VitalSignsResponse
  - predictions: list of TriagePredictionResponse
  - queue_entry: optional QueueEntryResponse
  - created_at: datetime (UTC)
  - updated_at: datetime (UTC)
- Business logic:
  - Upserts patient by medical_record_number; updates name/age/gender/phone/comorbidities if existing
  - Creates EmergencyVisit with generated visit_code, current timestamp, status "intake"
  - Appends initial Symptom from symptom_text
  - If vital_signs provided, creates latest VitalSign snapshot; sets is_ready_for_inference based on completeness
  - Records AuditLog with action "encounter.created"
- Validation:
  - Text fields are stripped before validation
  - Blood pressure consistency enforced (diastolic < systolic)
  - Numeric ranges enforced per field
- Error responses:
  - 401 Unauthorized if token missing/invalid
  - 403 Forbidden if role not allowed
  - 422 Unprocessable Entity for validation errors
  - 500 Internal Server Error on database failures

**Section sources**
- [encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter.py:76-111](file://backend/app/schemas/encounter.py#L76-L111)
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [encounter_models.py:20-83](file://backend/app/models/encounter.py#L20-L83)
- [001_initial_ed_schema.sql:27-61](file://database/migrations/001_initial_ed_schema.sql#L27-L61)

### Endpoint: Get Encounter Details
- Method: GET
- URL: /api/v1/encounters/{encounter_id}
- Role requirement: any authenticated user
- Path parameter: encounter_id (UUID)
- Response: 200 OK with EncounterResponse
- Business logic:
  - Loads encounter with related patient, vital_signs, symptoms, predictions, queue_entry
  - Raises 404 if not found
- Error responses:
  - 401 Unauthorized if token missing/invalid
  - 404 Not Found if encounter does not exist

**Section sources**
- [encounters.py:33-43](file://backend/app/api/v1/endpoints/encounters.py#L33-L43)
- [encounter_service.py:152-160](file://backend/app/services/encounter_service.py#L152-L160)
- [encounter_models.py:43-83](file://backend/app/models/encounter.py#L43-L83)

### Endpoint: Update Encounter
- Method: PATCH or PUT
- URL: /api/v1/encounters/{encounter_id}
- Role requirement: nurse, doctor, or admin
- Request body: EncounterUpdate (partial fields)
  - chief_complaint: optional string (2–255)
  - symptom_text: optional string (5–5000)
  - chronic_comorbidities: optional string (max 2000)
  - vital_signs: optional VitalSignsInput
  - status: optional EncounterStatus
- Response: 200 OK with EncounterResponse
- Business logic:
  - Prevents direct setting of status to "completed" (must go through disposition process)
  - Updates chief_complaint if provided
  - Appends new Symptom when symptom_text is provided
  - Updates patient chronic_comorbidities if provided
  - Updates status if provided (excluding "completed")
  - Appends new VitalSign snapshot if vital_signs provided; recomputes is_ready_for_inference
  - Records AuditLog with action "encounter.updated"
- Validation:
  - Same range and consistency rules as create
  - Status transition constraint enforced at service level
- Error responses:
  - 401 Unauthorized if token missing/invalid
  - 403 Forbidden if role not allowed
  - 422 Unprocessable Entity for validation or business rule violations (e.g., cannot set completed directly)
  - 500 Internal Server Error on database failures

**Section sources**
- [encounters.py:46-66](file://backend/app/api/v1/endpoints/encounters.py#L46-L66)
- [encounter.py:113-124](file://backend/app/schemas/encounter.py#L113-L124)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)

### Request and Response Schemas

#### EncounterCreate
- Fields:
  - patient: PatientCreate
  - chief_complaint: string (2–255)
  - symptom_text: string (5–5000)
  - vital_signs: optional VitalSignsInput
- Notes:
  - Text fields are trimmed
  - Biological sex normalization supports multiple inputs

**Section sources**
- [encounter.py:76-111](file://backend/app/schemas/encounter.py#L76-L111)

#### EncounterUpdate
- Fields:
  - chief_complaint: optional string (2–255)
  - symptom_text: optional string (5–5000)
  - chronic_comorbidities: optional string (max 2000)
  - vital_signs: optional VitalSignsInput
  - status: optional EncounterStatus
- Notes:
  - Partial updates supported
  - Status cannot be set to "completed" via this endpoint

**Section sources**
- [encounter.py:113-124](file://backend/app/schemas/encounter.py#L113-L124)

#### EncounterResponse
- Fields:
  - id: UUID
  - visit_code: string
  - patient: PatientResponse
  - arrival_time: datetime (UTC)
  - chief_complaint: string
  - symptom_text: string
  - status: EncounterStatus
  - is_ready_for_inference: boolean
  - vital_signs: list of VitalSignsResponse
  - predictions: list of TriagePredictionResponse
  - queue_entry: optional QueueEntryResponse
  - created_at: datetime (UTC)
  - updated_at: datetime (UTC)

**Section sources**
- [encounter.py:173-189](file://backend/app/schemas/encounter.py#L173-L189)

#### VitalSignsInput
- Fields:
  - heart_rate: float (30–220)
  - systolic_bp: float (50–250)
  - diastolic_bp: float (30–150; must be < systolic)
  - respiratory_rate: float (8–60)
  - spo2: float (50–100)
  - temperature: float (32.0–43.0)
  - pain_scale: int (0–10)
- Notes:
  - All fields optional for intake; completeness determines AI readiness
  - Blood pressure relationship validated

**Section sources**
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)

#### PatientCreate
- Fields:
  - medical_record_number: string (2–20)
  - full_name: string (2–100)
  - age: int (0–120)
  - biological_sex: enum ("Male", "Female")
  - phone: optional string (max 20)
  - chronic_comorbidities: optional string (max 2000)
- Notes:
  - Text fields trimmed
  - Sex normalization supports multiple formats

**Section sources**
- [encounter.py:76-99](file://backend/app/schemas/encounter.py#L76-L99)

### Role-Based Access Control
- Create encounter: requires nurse or admin
- Get encounter: requires any authenticated user
- Update encounter: requires nurse, doctor, or admin
- Authentication: Bearer JWT token with required claims (sub, username, role, exp, iat)
- Authorization: role checks enforced via require_roles dependency

**Section sources**
- [encounters.py:23-66](file://backend/app/api/v1/endpoints/encounters.py#L23-L66)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)

### Business Logic and Lifecycle
- Encounter starts in "intake" status upon creation
- is_ready_for_inference becomes true only when all vital signs are complete
- Directly setting status to "completed" is blocked; completion must occur via disposition workflow
- Each update appends a new Symptom record when symptom_text changes
- Vital signs are appended as snapshots; latest snapshot drives inference readiness
- Audit logs capture create/update actions with payload context

**Section sources**
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)
- [encounter_models.py:43-83](file://backend/app/models/encounter.py#L43-L83)
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)

### Audit Trails
- On create: AuditLog with action "encounter.created", entity_type "emergency_visit", entity_id, and payload
- On update: AuditLog with action "encounter.updated", entity_type "emergency_visit", entity_id, and payload
- Audit table includes user_id, action, entity_type, entity_id, payload, created_at

**Section sources**
- [encounter_service.py:133-141](file://backend/app/services/encounter_service.py#L133-L141)
- [encounter_service.py:196-204](file://backend/app/services/encounter_service.py#L196-L204)
- [encounter_models.py:147-157](file://backend/app/models/encounter.py#L147-L157)
- [001_initial_ed_schema.sql:162-173](file://database/migrations/001_initial_ed_schema.sql#L162-L173)

### Data Integrity Constraints
- Visit status constrained to allowed values via database check
- Disposition constrained to allowed values via database check
- Completed visits require a disposition value
- Vital signs recorded with timestamps; indexes optimize queries by visit and time
- Unique visit_code and patient_code ensure identity integrity

**Section sources**
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)
- [002_patient_encounter_api.sql:12-19](file://database/migrations/002_patient_encounter_api.sql#L12-L19)

## Dependency Analysis
- Endpoints depend on security dependencies for authentication and role checks
- Service depends on SQLAlchemy session and models for data operations
- Models define relationships between encounters, patients, vital signs, symptoms, predictions, queue entries, and audit logs
- Migrations enforce schema constraints and add performance indexes

```mermaid
graph LR
E["Endpoints<br/>encounters.py"] --> S["Service<br/>encounter_service.py"]
S --> M["Models<br/>encounter_models.py"]
E --> Sec["Security<br/>security.py"]
S --> DB["Database<br/>migrations"]
M --> DB
```

**Diagram sources**
- [encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter_models.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [001_initial_ed_schema.sql:27-173](file://database/migrations/001_initial_ed_schema.sql#L27-L173)

**Section sources**
- [encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter_models.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [001_initial_ed_schema.sql:27-173](file://database/migrations/001_initial_ed_schema.sql#L27-L173)

## Performance Considerations
- Use selective fields in requests to minimize payload size
- Leverage server-side pagination for list endpoints where applicable
- Ensure proper indexing on frequently queried columns (visit_id, recorded_at, status)
- Avoid unnecessary eager loading; load only required relationships
- Monitor database query performance and adjust indexes as needed

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- 401 Unauthorized: Missing or invalid JWT token; ensure Bearer token is included with valid claims
- 403 Forbidden: Insufficient role; verify user has required role (nurse, doctor, admin)
- 422 Unprocessable Entity: Validation errors; check field ranges and relationships (e.g., blood pressure)
- 404 Not Found: Encounter ID does not exist; verify ID and access permissions
- 500 Internal Server Error: Database operation failed; check connection and retry
- 503 Service Unavailable: Database temporarily unavailable; wait and retry

Error response format:
- detail: string describing the error
- headers: may include WWW-Authenticate for auth errors

Global exception handler converts database errors to 503 responses.

**Section sources**
- [dependencies.py:28-64](file://backend/app/api/dependencies.py#L28-L64)
- [main.py:53-58](file://backend/app/main.py#L53-L58)
- [encounter_service.py:144-150](file://backend/app/services/encounter_service.py#L144-L150)
- [encounter_service.py:207-213](file://backend/app/services/encounter_service.py#L207-L213)

## Conclusion
The patient encounter API provides robust CRUD operations for emergency department workflows with strong validation, role-based access control, audit trails, and data integrity constraints. The layered architecture ensures maintainability and scalability, while comprehensive error handling supports reliable client integration.

[No sources needed since this section summarizes without analyzing specific files]