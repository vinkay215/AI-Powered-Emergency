# Diagnosis Entry & Documentation

<cite>
**Referenced Files in This Document**
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [encounter.py (models)](file://backend/app/models/encounter.py)
- [encounter.py (schemas)](file://backend/app/schemas/encounter.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [page.tsx (Doctor Stay Detail)](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx)
- [DATABASE_SCHEMA.md](file://docs/database/DATABASE_SCHEMA.md)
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
This document explains the diagnosis entry interface and workflow for emergency department physicians within the system. It covers how chief complaints and symptoms are captured, how encounters are created and updated, and how clinical notes are documented. It also outlines validation rules, required fields, best practices for accurate documentation, coding compliance considerations, ICD-10 specificity guidance, and integration points with billing systems. Where applicable, it maps to the implemented backend schemas, services, database tables, and the physician-facing UI.

## Project Structure
The diagnosis-related functionality spans:
- Frontend: Doctor stay detail page that displays chief complaint and supports triage confirmation workflows.
- Backend API: Endpoints to create and update encounters, including chief complaint and symptom text.
- Service layer: Business logic for encounter creation/update, vital signs completeness checks, and audit logging.
- Data models and schema: Database tables for patients, emergency visits, symptoms, vital signs, and related entities.
- Documentation: Database schema reference describing constraints and allowed values.

```mermaid
graph TB
subgraph "Frontend"
FE["Doctor Stay Detail Page"]
end
subgraph "Backend API"
API["Encounters Endpoints"]
end
subgraph "Service Layer"
SVC["Encounter Service"]
end
subgraph "Data Models"
ORM["ORM Models"]
end
subgraph "Database"
DB["PostgreSQL Tables"]
end
FE --> API
API --> SVC
SVC --> ORM
ORM --> DB
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py (models):20-157](file://backend/app/models/encounter.py#L20-L157)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py (models):20-157](file://backend/app/models/encounter.py#L20-L157)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)
- [page.tsx (Doctor Stay Detail):18-186](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L186)
- [DATABASE_SCHEMA.md:63-137](file://docs/database/DATABASE_SCHEMA.md#L63-L137)

## Core Components
- Encounter API endpoints: Create, read, and update encounters; support chief complaint and symptom text updates; enforce role-based access.
- Encounter service: Orchestrates patient lookup or creation, encounter persistence, symptom recording, vital signs snapshotting, completeness evaluation, and audit logging.
- Schemas: Validate input ranges, normalize text, and define response structures.
- Database schema: Enforces constraints on visit status, disposition, and data integrity.

Key responsibilities:
- Chief complaint capture at intake and subsequent updates.
- Symptom documentation as a time-ordered history per encounter.
- Vital signs collection and completeness gating for downstream processes.
- Audit trail for all changes.

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)
- [encounter.py (schemas):76-189](file://backend/app/schemas/encounter.py#L76-L189)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)

## Architecture Overview
The physician workflow begins with viewing the active stay, reviewing chief complaint and symptoms, and updating clinical information as needed. The backend enforces validation and persists structured data while maintaining an audit log.

```mermaid
sequenceDiagram
participant Doc as "Physician UI"
participant API as "Encounters API"
participant SVC as "Encounter Service"
participant DB as "Database"
Doc->>API : GET /encounters/{id}
API->>SVC : get_encounter_by_id(id)
SVC->>DB : Query encounter + relations
DB-->>SVC : Encounter data
SVC-->>API : EncounterResponse
API-->>Doc : Encounter details
Doc->>API : PATCH /encounters/{id} {chief_complaint, symptom_text, ...}
API->>SVC : update_encounter(id, payload, user_id)
SVC->>DB : Update encounter, append symptom, update vitals if provided
SVC->>DB : Write audit log
DB-->>SVC : Success
SVC-->>API : Updated EncounterResponse
API-->>Doc : Confirmation
```

**Diagram sources**
- [encounters.py:33-66](file://backend/app/api/v1/endpoints/encounters.py#L33-L66)
- [encounter_service.py:152-214](file://backend/app/services/encounter_service.py#L152-L214)
- [encounter.py (models):43-117](file://backend/app/models/encounter.py#L43-L117)
- [001_initial_ed_schema.sql:37-86](file://database/migrations/001_initial_ed_schema.sql#L37-L86)

## Detailed Component Analysis

### Physician UI: Doctor Stay Detail
- Displays patient identifiers, vitals, ESI badge, wait time, and chief complaint.
- Provides triage override controls and confirmation flow.
- Shows AI explainability (SHAP features) to support clinical decision-making.

```mermaid
flowchart TD
Start(["Open Stay Detail"]) --> Load["Load encounter data"]
Load --> ReviewCC["Review chief complaint<br/>and symptoms"]
ReviewCC --> Update{"Need to update<br/>clinical info?"}
Update --> |Yes| Patch["PATCH encounter with<br/>chief_complaint / symptom_text"]
Update --> |No| ConfirmESI["Confirm or override ESI"]
Patch --> Done(["Updated"])
ConfirmESI --> Done
```

**Diagram sources**
- [page.tsx (Doctor Stay Detail):18-186](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L186)

**Section sources**
- [page.tsx (Doctor Stay Detail):18-186](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L186)

### Backend API: Encounters
- POST /encounters: Create encounter with patient, chief complaint, symptom text, and optional vital signs.
- GET /encounters/{id}: Retrieve full encounter details.
- PATCH/PUT /encounters/{id}: Update chief complaint, add symptom entries, adjust vital signs, and change status (with constraints).

Access control:
- Creation requires nurse or admin roles.
- Updates require nurse, doctor, or admin roles.

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)

### Service Layer: Encounter Service
Core behaviors:
- Patient upsert by medical record number; update demographic fields when present.
- Encounter creation with unique visit code, arrival timestamp, initial status, and readiness flag.
- Symptom recording as a new entry per submission.
- Vital signs snapshotting with rounding and normalization; completeness check sets inference readiness.
- Status transition guard: completion must go through disposition process.
- Audit logging for create and update actions.

```mermaid
flowchart TD
A["Update Encounter"] --> B{"Fields provided?"}
B --> |chief_complaint| C["Set chief_complaint"]
B --> |symptom_text| D["Append new Symptom"]
B --> |vital_signs| E["Create VitalSign snapshot<br/>round/normalize values"]
B --> |status| F{"Is 'completed'?"}
F --> |Yes| G["Reject via 422<br/>Use disposition flow"]
F --> |No| H["Set status"]
E --> I["Compute is_ready_for_inference"]
C --> J["Write AuditLog"]
D --> J
H --> J
I --> K["Commit transaction"]
J --> K
```

**Diagram sources**
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [encounter_service.py:26-64](file://backend/app/services/encounter_service.py#L26-L64)

**Section sources**
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)

### Data Models and Schema
- Patients: Demographics and contact info; linked to multiple encounters.
- Emergency visits: Core encounter entity with chief complaint, timestamps, status, disposition, transport mode.
- Symptoms: Time-ordered list of symptom entries per visit.
- Vital signs: Snapshot records with ranges enforced by schemas; used to determine inference readiness.
- Constraints: Visit status and disposition enumerated; completed status requires disposition.

```mermaid
erDiagram
PATIENTS ||--o{ EMERGENCY_VISITS : "has many"
EMERGENCY_VISITS ||--o{ SYMPTOMS : "records"
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "snapshots"
```

**Diagram sources**
- [encounter.py (models):20-117](file://backend/app/models/encounter.py#L20-L117)
- [001_initial_ed_schema.sql:27-86](file://database/migrations/001_initial_ed_schema.sql#L27-L86)

**Section sources**
- [encounter.py (models):20-157](file://backend/app/models/encounter.py#L20-L157)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)
- [DATABASE_SCHEMA.md:63-137](file://docs/database/DATABASE_SCHEMA.md#L63-L137)

### Validation Rules and Required Fields
- Chief complaint:
  - Required on encounter creation; min length 2, max length 255; trimmed before storage.
- Symptom text:
  - Required on encounter creation; min length 5, max length 5000; appended as a new entry on updates.
- Vital signs:
  - Optional on creation; if provided, each field validated within physiological ranges; diastolic must be less than systolic; temperature rounded to one decimal; pain scale 0–10.
- Status transitions:
  - Setting status to "completed" is blocked via update endpoint; completion must occur through the disposition workflow.
- Role-based access:
  - Creating encounters restricted to nurse/admin; updating restricted to nurse/doctor/admin.

**Section sources**
- [encounter.py (schemas):76-124](file://backend/app/schemas/encounter.py#L76-L124)
- [encounter_service.py:162-171](file://backend/app/services/encounter_service.py#L162-L171)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)

### Best Practices for Accurate Diagnosis Documentation
- Use precise chief complaint language that reflects the primary reason for the ED visit.
- Document symptoms chronologically; each update appends a new symptom entry preserving history.
- Ensure vital signs are complete to enable downstream analytics and readiness flags.
- Avoid free-text duplication; use concise, clinically meaningful descriptions.
- When overriding triage recommendations, provide clear rationale in the UI where supported.

[No sources needed since this section provides general guidance]

### Coding Compliance and ICD-10 Specificity Guidance
- Current implementation stores chief complaint and symptom text as free text; standardized diagnosis codes (e.g., ICD-10) are not explicitly modeled in the referenced files.
- For coding compliance:
  - Capture specific, detailed clinical descriptors in chief complaint and symptoms to facilitate accurate mapping to ICD-10 codes during coding review.
  - Maintain unambiguous laterality, severity, and acuity indicators in text to support specificity requirements.
  - Align symptom terminology with standard nomenclature to improve downstream coding accuracy.
- Integration with billing systems:
  - Billing typically requires finalized diagnosis codes; ensure a post-visit coding step maps free-text clinical notes to ICD-10 codes before claim submission.
  - Preserve audit logs and timestamps to support billing audits and traceability.

[No sources needed since this section provides general guidance]

### Integration Points
- API endpoints expose create/read/update operations for encounters, enabling integration with other modules (e.g., triage, bed management, reporting).
- Audit logs record user actions and payloads, supporting compliance and billing audits.
- Dashboard view aggregates encounter data for operational visibility.

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:133-141](file://backend/app/services/encounter_service.py#L133-L141)
- [001_initial_ed_schema.sql:162-173](file://database/migrations/001_initial_ed_schema.sql#L162-L173)
- [001_initial_ed_schema.sql:175-211](file://database/migrations/001_initial_ed_schema.sql#L175-L211)

## Dependency Analysis
- Frontend depends on backend endpoints to retrieve and update encounter data.
- API endpoints depend on service layer for business rules and validation.
- Service layer depends on ORM models and database schema for persistence and constraints.
- Database schema enforces referential integrity and enumerated constraints.

```mermaid
graph LR
FE["Doctor UI"] --> API["Encounters API"]
API --> SVC["Encounter Service"]
SVC --> ORM["ORM Models"]
ORM --> DB["PostgreSQL"]
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py (models):20-157](file://backend/app/models/encounter.py#L20-L157)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py (models):20-157](file://backend/app/models/encounter.py#L20-L157)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)

## Performance Considerations
- Keep chief complaint and symptom text concise to reduce payload size and improve UI responsiveness.
- Batch vital signs updates when possible to minimize round trips.
- Leverage server-side validation to avoid unnecessary retries.
- Use dashboard views for efficient querying of active encounters.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Cannot set status to "completed":
  - The system blocks direct completion via update; use the disposition workflow to finalize the encounter.
- Validation errors on vital signs:
  - Ensure diastolic BP is less than systolic BP; verify ranges for heart rate, respiratory rate, SpO2, temperature, and pain score.
- Missing required fields:
  - Chief complaint and symptom text are required on creation; ensure they meet minimum length requirements.
- Access denied:
  - Verify user roles: creation requires nurse/admin; updates require nurse/doctor/admin.

**Section sources**
- [encounter_service.py:162-171](file://backend/app/services/encounter_service.py#L162-L171)
- [encounter.py (schemas):31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [encounter.py (schemas):76-124](file://backend/app/schemas/encounter.py#L76-L124)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)

## Conclusion
The system provides a robust foundation for capturing chief complaints and symptoms, updating clinical information, and enforcing validation and audit trails. While standardized diagnosis coding (ICD-10) is not directly modeled in the referenced components, the structured clinical notes and audit logs support downstream coding and billing workflows. Physicians should focus on precise, specific documentation to facilitate accurate coding and seamless integration with billing systems.

[No sources needed since this section summarizes without analyzing specific files]