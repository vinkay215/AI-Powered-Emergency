# Treatment Planning & Orders

<cite>
**Referenced Files in This Document**
- [encounter.py](file://backend/app/models/encounter.py)
- [entities.py](file://backend/app/models/entities.py)
- [encounter.py (schemas)](file://backend/app/schemas/encounter.py)
- [emergency.py (schemas)](file://backend/app/schemas/emergency.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [encounters endpoint](file://backend/app/api/v1/endpoints/encounters.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [002_patient_encounter_api.sql](file://database/migrations/002_patient_encounter_api.sql)
- [001_ed_seed.sql](file://database/seed/001_ed_seed.sql)
- [VitalSignsSection.tsx](file://frontend/src/components/intake/VitalSignsSection.tsx)
- [patient-care-panel.tsx](file://frontend/src/components/patient-care-panel.tsx)
- [nurse page](file://frontend/src/app/nurse/page.tsx)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [SEQUENCE_DIAGRAM.md](file://docs/architecture/SEQUENCE_DIAGRAM.md)
- [PATIENT_ENCOUNTER_DATA_MODEL.md](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md)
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

## Introduction
This document explains how the system supports emergency department treatment planning and order entry workflows. It focuses on creating patient encounters, capturing vital signs and symptoms, driving triage and prioritization, coordinating care with other departments through disposition, and auditing actions. Where applicable, it also describes alerting, escalation, and real-time coordination features that underpin safe order execution.

The current codebase implements a robust intake-to-disposition pipeline for ED care. Medication orders, diagnostic test orders, and protocol-driven treatments are not yet exposed as dedicated API endpoints; however, the encounter model, schemas, services, and UI provide the foundation to extend into full order management.

## Project Structure
The system is organized into:
- Backend FastAPI service exposing encounter creation and updates, with validation and audit logging.
- PostgreSQL schema defining patients, visits, vitals, predictions, queue entries, beds, alerts, notifications, and audit logs.
- Frontend Next.js screens for nurse intake, bed assignment, and manager dashboards with real-time alerts.
- Documentation describing sequences, data models, and business rules.

```mermaid
graph TB
subgraph "Frontend"
FE_Nurse["Nurse Intake Page"]
FE_Panel["Patient Care Panel"]
FE_Alerts["Realtime Alerts"]
end
subgraph "Backend"
BE_API["Encounters API"]
BE_Svc["Encounter Service"]
BE_Schema["Schemas & Validators"]
end
subgraph "Database"
DB_Patients["patients"]
DB_Visits["emergency_visits"]
DB_Vitals["vital_signs"]
DB_Queue["queue_entries"]
DB_Beds["beds / bed_assignments"]
DB_Audit["audit_logs"]
end
FE_Nurse --> BE_API
FE_Panel --> BE_API
FE_Alerts --> BE_API
BE_API --> BE_Svc
BE_Svc --> DB_Patients
BE_Svc --> DB_Visits
BE_Svc --> DB_Vitals
BE_Svc --> DB_Queue
BE_Svc --> DB_Beds
BE_Svc --> DB_Audit
```

**Diagram sources**
- [encounters endpoint:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [001_initial_ed_schema.sql:27-173](file://database/migrations/001_initial_ed_schema.sql#L27-L173)

**Section sources**
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [entities.py:64-274](file://backend/app/models/entities.py#L64-L274)
- [encounter.py (schemas):31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [emergency.py (schemas):141-332](file://backend/app/schemas/emergency.py#L141-L332)
- [001_initial_ed_schema.sql:27-173](file://database/migrations/001_initial_ed_schema.sql#L27-L173)

## Core Components
- Encounter lifecycle: Create, update, and retrieve emergency visits with associated patient, symptoms, vitals, and queue status.
- Validation: Strict ranges and consistency checks for vital signs and encounter fields.
- Auditability: Every create/update writes an audit log entry.
- Real-time coordination: Queue targets, alerts, and notifications support escalation and cross-department handoff.

Key responsibilities:
- API layer: Exposes REST endpoints for encounter CRUD with role-based access.
- Service layer: Encapsulates transactional logic, snapshotting vitals, computing readiness for inference, and writing audit logs.
- Schemas: Enforce input constraints and normalize values.
- Models: Map to database tables for persistence.

**Section sources**
- [encounters endpoint:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py (schemas):31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

## Architecture Overview
The ED workflow proceeds from intake to disposition, with AI-assisted triage and dynamic prioritization. Nurses capture clinical data; doctors confirm or override triage; the system queues and escalates critical cases; and disposition finalizes care transitions.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant API as "Encounters API"
participant Svc as "Encounter Service"
participant DB as "PostgreSQL"
participant WS as "Realtime Hub"
Nurse->>API : POST /encounters (intake + vitals)
API->>Svc : create_patient_encounter()
Svc->>DB : Insert patient, visit, symptoms, vitals, audit
Svc-->>API : EncounterResponse
API-->>Nurse : 201 Created
Note over Nurse,WS : Critical ESI triggers alerts via realtime
API->>WS : Broadcast CRITICAL_ALERT / QUEUE_UPDATE
```

**Diagram sources**
- [encounters endpoint:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [SEQUENCE_DIAGRAM.md:21-81](file://docs/architecture/SEQUENCE_DIAGRAM.md#L21-L81)

## Detailed Component Analysis

### Encounter Creation and Updates
- Creates or reuses a patient record by medical record number.
- Generates a unique visit code and sets initial status to intake.
- Appends symptom text and optional vital signs snapshot.
- Computes whether the encounter is ready for inference based on complete valid vitals.
- Writes an audit log for every create/update.

```mermaid
flowchart TD
Start(["Create/Update Encounter"]) --> Validate["Validate payload<br/>ranges and consistency"]
Validate --> Exists{"Patient exists?"}
Exists -- "No" --> CreatePatient["Create Patient"]
Exists -- "Yes" --> UpdatePatient["Update Patient fields"]
CreatePatient --> CreateVisit["Create EmergencyVisit"]
UpdatePatient --> CreateVisit
CreateVisit --> AddSymptoms["Append Symptom(s)"]
AddSymptoms --> Vitals{"Vitals provided?"}
Vitals -- "Yes" --> Snapshot["Snapshot VitalSigns"]
Vitals -- "No" --> SkipVitals["Skip vitals"]
Snapshot --> Ready["Compute is_ready_for_inference"]
SkipVitals --> Ready
Ready --> Audit["Write AuditLog"]
Audit --> Commit["Commit transaction"]
Commit --> End(["Return Encounter"])
```

**Diagram sources**
- [encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)

**Section sources**
- [encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [encounter.py:43-157](file://backend/app/models/encounter.py#L43-L157)

### Vital Signs Validation and Readiness
- Validates physiological ranges and internal consistency (e.g., systolic > diastolic).
- Normalizes units and rounds values appropriately.
- Determines completeness required for AI inference readiness.

```mermaid
flowchart TD
VSStart["Receive VitalSignsInput"] --> RangeCheck["Apply range validators"]
RangeCheck --> BPConsistency{"SBP > DBP?"}
BPConsistency -- "No" --> ErrorBP["Reject with error"]
BPConsistency -- "Yes" --> Normalize["Normalize types & rounding"]
Normalize --> Complete{"All fields present?"}
Complete -- "Yes" --> MarkReady["Mark encounter ready for inference"]
Complete -- "No" --> KeepPartial["Keep partial history"]
MarkReady --> Done(["Persist snapshot"])
KeepPartial --> Done
```

**Diagram sources**
- [encounter.py (schemas):31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [encounter_service.py:26-64](file://backend/app/services/encounter_service.py#L26-L64)

**Section sources**
- [encounter.py (schemas):31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [encounter_service.py:26-64](file://backend/app/services/encounter_service.py#L26-L64)

### Triage, Prioritization, and Escalation
- AI predicts ESI level with confidence and explanation when available.
- Dynamic priority queue uses ESI and wait time to compute urgency.
- Realtime alerts notify clinicians for critical cases and breaches of wait thresholds.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant API as "Encounters API"
participant AI as "Triage Model"
participant Queue as "Priority Queue"
participant WS as "Realtime Hub"
Nurse->>API : Submit intake + vitals
API->>AI : Predict ESI (optional)
AI-->>API : ESI, confidence, SHAP
API->>Queue : Compute priority_score
alt ESI 1 or 2
API->>WS : CRITICAL_ALERT
else ESI 3-5
API->>WS : QUEUE_UPDATE
end
```

**Diagram sources**
- [SEQUENCE_DIAGRAM.md:31-81](file://docs/architecture/SEQUENCE_DIAGRAM.md#L31-L81)
- [queue-targets.ts:11-17](file://frontend/src/lib/queue-targets.ts#L11-L17)
- [events.ts:53-86](file://frontend/src/lib/realtime/events.ts#L53-L86)

**Section sources**
- [SEQUENCE_DIAGRAM.md:21-81](file://docs/architecture/SEQUENCE_DIAGRAM.md#L21-L81)
- [queue-targets.ts:1-44](file://frontend/src/lib/queue-targets.ts#L1-44)
- [events.ts:49-102](file://frontend/src/lib/realtime/events.ts#L49-L102)

### Bed Assignment and Disposition
- Beds are defined per zone (Resus, Acute, Observation) and tracked with assignments.
- Disposition finalizes the encounter and releases beds for cleaning and reuse.

```mermaid
flowchart TD
DStart["Select Disposition"] --> AssignBed{"Bed needed?"}
AssignBed -- "Yes" --> Reserve["Reserve/Occupy Bed"]
AssignBed -- "No" --> SkipBed["Skip bed step"]
Reserve --> Finalize["Set Visit Status to Completed"]
SkipBed --> Finalize
Finalize --> Release["Release Bed -> Cleaning -> Available"]
Release --> DEnd(["Done"])
```

**Diagram sources**
- [001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)
- [patient-care-panel.tsx:96-126](file://frontend/src/components/patient-care-panel.tsx#L96-L126)

**Section sources**
- [001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)
- [patient-care-panel.tsx:96-126](file://frontend/src/components/patient-care-panel.tsx#L96-L126)

### Order Entry, Verification, Allergy Checks, and Dosage Calculations
Current state:
- Dedicated medication order, diagnostic test, procedure order, allergy registry, drug interaction checking, and dosage calculation endpoints are not implemented in this repository.
- The encounter model captures chief complaint, symptoms, and vitals, which form the basis for future order entry.

Recommended extension points:
- Create new entities for orders, protocols, allergies, interactions, and dosing rules.
- Add validation layers for order safety checks before committing.
- Integrate with pharmacy and lab systems via APIs or message queues.
- Use existing audit and notification mechanisms to track order verification and escalations.

[No sources needed since this section provides guidance without analyzing specific files]

### Standing Orders and Protocol-Driven Treatments
Current state:
- No explicit standing order or protocol engine is present.
- The system’s structured encounter and vital sign snapshots can be extended to trigger protocol-based recommendations.

Recommended approach:
- Define protocol templates linked to ESI levels or clinical patterns.
- On intake completion, evaluate protocols and propose orders for clinician review.
- Persist protocol decisions and outcomes in audit logs.

[No sources needed since this section provides guidance without analyzing specific files]

### Coordination with Other Departments
- Disposition supports transitions such as admission, transfer, discharge, and left against medical advice.
- Realtime notifications and queue updates facilitate handoffs across departments.

**Section sources**
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)
- [SEQUENCE_DIAGRAM.md:96-106](file://docs/architecture/SEQUENCE_DIAGRAM.md#L96-L106)

## Dependency Analysis
The following diagram shows how components depend on each other during encounter operations.

```mermaid
graph LR
FE_Nurse["Nurse UI"] --> API["Encounters API"]
API --> Svc["Encounter Service"]
Svc --> Models["ORM Models"]
Models --> DB["PostgreSQL"]
API --> Schema["Pydantic Schemas"]
Svc --> Audit["Audit Logs"]
```

**Diagram sources**
- [encounters endpoint:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

**Section sources**
- [encounters endpoint:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

## Performance Considerations
- Keep vital sign snapshots minimal and validated at the edge to reduce payload size.
- Use selective loading in queries to avoid N+1 issues when retrieving encounters with related data.
- Offload AI inference to asynchronous tasks where possible to maintain low latency for intake flows.
- Index frequently queried columns such as visit_id, recorded_at, and status to optimize dashboard and queue views.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid vital signs: Ensure ranges and consistency (e.g., systolic > diastolic). The backend will reject invalid payloads.
- Encounter not found: Verify the encounter ID and permissions.
- Database errors: Check transaction rollbacks and logs; ensure migrations are applied.
- Realtime alerts not appearing: Confirm WebSocket connectivity and event broadcasting paths.

Operational references:
- Validation rules and error messages are enforced in schemas.
- Service methods wrap database operations with rollback and raise HTTP exceptions on failure.
- Audit logs capture user actions and payloads for traceability.

**Section sources**
- [encounter.py (schemas):31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [encounter_service.py:144-150](file://backend/app/services/encounter_service.py#L144-L150)
- [encounter_service.py:207-214](file://backend/app/services/encounter_service.py#L207-L214)
- [001_initial_ed_schema.sql:162-173](file://database/migrations/001_initial_ed_schema.sql#L162-L173)

## Conclusion
The system provides a solid foundation for ED treatment planning centered on encounter creation, vital sign capture, triage-driven prioritization, and disposition-based care coordination. While medication orders, diagnostic tests, procedures, allergy registries, and interaction checks are not yet implemented, the existing models, schemas, services, and real-time infrastructure offer clear extension points. Future work should introduce order entry endpoints, safety validations, protocol engines, and cross-department integrations while preserving auditability and performance.