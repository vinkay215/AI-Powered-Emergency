# Hospital Admission Process

<cite>
**Referenced Files in This Document**
- [encounter.py](file://backend/app/models/encounter.py)
- [encounter.py](file://backend/app/schemas/encounter.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [entities.py](file://backend/app/models/entities.py)
- [bed-map.tsx](file://frontend/src/components/bed-map.tsx)
- [page.tsx](file://frontend/src/app/nurse/beds/page.tsx)
- [page.tsx](file://frontend/src/app/manager/beds/grid/page.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [SymptomsMedicalHistorySection.tsx](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx)
- [VitalSignsSection.tsx](file://frontend/src/components/intake/VitalSignsSection.tsx)
- [page.tsx](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx)
- [PATIENT_ENCOUNTER_DATA_MODEL.md](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md)
- [FLOWCHART.md](file://docs/ui/FLOWCHART.md)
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
This document explains the hospital admission process from the emergency department (ED) as implemented in the system. It covers admission criteria, bed assignment coordination, handoff communication with admitting teams, and required documentation for inpatient transfers. It also details the workflow for creating admission orders, transferring patient records, and ensuring continuity of care, including guidance for critical patients, specialty consultations, and emergency surgery coordination.

## Project Structure
The system is organized into:
- Backend API and services that manage ED encounters, vital signs, triage predictions, queues, and bed assignments.
- Frontend roles for nurses (intake and bed assignment), doctors (triage review and ESI confirmation), and managers (bed grid monitoring).
- Database schema defining ED visits, beds, bed assignments, queue entries, alerts, notifications, and audit events.
- Documentation describing data models and UI flows.

```mermaid
graph TB
subgraph "Frontend"
Nurse["Nurse Intake & Bed Assignment"]
Doctor["Doctor Triage Review"]
Manager["Manager Bed Grid"]
end
subgraph "Backend"
API["Encounter Service"]
Models["ORM Models"]
Schemas["Validation Schemas"]
end
subgraph "Database"
ED["ED Visits / Patients"]
Beds["Beds & Assignments"]
Queue["Queue Entries"]
Audit["Audit Logs"]
end
Nurse --> API
Doctor --> API
Manager --> API
API --> Models
API --> Schemas
Models --> ED
Models --> Beds
Models --> Queue
Models --> Audit
```

**Diagram sources**
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)

**Section sources**
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)

## Core Components
- Encounter lifecycle and validation: schemas define required fields for intake, vitals, and encounter updates; service enforces completeness and writes audit logs.
- Bed management: frontend components visualize and assign ED beds; store enforces availability and updates patient status on assignment.
- Triage and ESI: doctor interface allows confirming or overriding AI-predicted ESI; UI shows SHAP explanations to support clinical decisions.
- Data model: database schema defines ED visits, vital signs, symptoms, queue entries, beds, bed assignments, alerts, notifications, and audit events.

Key responsibilities:
- Intake captures chief complaint, symptom description, medical history, and vital signs.
- Bed assignment coordinates placement in Resus/Acute/Observation zones.
- Handoff uses disposition and visit metadata to communicate with admitting teams.
- Continuity of care relies on persistent records of vitals, symptoms, predictions, and audit trails.

**Section sources**
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [encounter.py:24-189](file://backend/app/schemas/encounter.py#L24-L189)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)

## Architecture Overview
The admission flow integrates intake, triage, bed assignment, and disposition across roles and systems.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant Store as "Bed Store (Client)"
participant API as "Encounter Service"
participant DB as "Database"
Nurse->>Store : Add patient (intake)
Store-->>Nurse : Patient created (status=intake)
Nurse->>API : Create encounter + vitals
API->>DB : Persist patient, visit, vitals, audit
DB-->>API : Success
API-->>Nurse : Encounter ready for inference if complete
Nurse->>Store : Assign bed (available)
Store-->>Nurse : Update bed status, patient status=in_treatment
Note over Nurse,DB : Disposition later transitions to completed with discharge/admission/transfer
```

**Diagram sources**
- [encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [001_initial_ed_schema.sql:37-170](file://database/migrations/001_initial_ed_schema.sql#L37-L170)

## Detailed Component Analysis

### Intake and Admission Criteria
- Intake collects chief complaint, symptom description, medical history, and vital signs.
- Vitals must be complete to enable AI triage readiness; incomplete sets are still recorded for clinical history but do not trigger prediction readiness.
- Validation ensures safe ranges and logical consistency (e.g., diastolic less than systolic).

```mermaid
flowchart TD
Start(["Intake Entry"]) --> Collect["Collect Chief Complaint<br/>Symptom Description<br/>Medical History"]
Collect --> Vitals["Record Vital Signs"]
Vitals --> Complete{"All 7 vitals present?"}
Complete -- No --> Incomplete["Mark not ready for inference<br/>Continue collecting"]
Complete -- Yes --> Ready["Mark ready for inference"]
Incomplete --> End(["Save snapshot"])
Ready --> End
```

**Diagram sources**
- [VitalSignsSection.tsx:67-191](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L191)
- [SymptomsMedicalHistorySection.tsx:37-106](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx#L37-L106)
- [encounter_service.py:50-65](file://backend/app/services/encounter_service.py#L50-L65)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:36-47](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L36-L47)

**Section sources**
- [VitalSignsSection.tsx:67-191](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L191)
- [SymptomsMedicalHistorySection.tsx:37-106](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx#L37-L106)
- [encounter_service.py:50-65](file://backend/app/services/encounter_service.py#L50-L65)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:36-47](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L36-L47)

### Bed Assignment Coordination
- Nurses select a patient needing a bed and an available bed from Resus/Acute/Observation zones.
- The client-side store validates availability and updates both bed and patient states atomically.
- Managers can monitor real-time bed occupancy via the grid view.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant Store as "Bed Store"
participant View as "Bed Map/Grid"
Nurse->>Store : assignBed(patientId, bedId)
Store->>Store : Validate bed availability & patient status
Store-->>Nurse : Success/failure
Store->>View : Update bed status to occupied
Store->>View : Update patient status to in_treatment
```

**Diagram sources**
- [page.tsx:1-133](file://frontend/src/app/nurse/beds/page.tsx#L1-L133)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [bed-map.tsx:8-134](file://frontend/src/components/bed-map.tsx#L8-L134)
- [page.tsx:1-78](file://frontend/src/app/manager/beds/grid/page.tsx#L1-L78)

**Section sources**
- [page.tsx:1-133](file://frontend/src/app/nurse/beds/page.tsx#L1-L133)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [bed-map.tsx:8-134](file://frontend/src/components/bed-map.tsx#L8-L134)
- [page.tsx:1-78](file://frontend/src/app/manager/beds/grid/page.tsx#L1-L78)

### Handoff Communication with Admitting Teams
- Disposition values encode the outcome of the ED stay, including admission, transfer, discharge, left AMA, or deceased.
- Visit metadata (arrival time, transport mode, chief complaint, symptoms, vitals, predictions, queue entry) supports handoff to inpatient teams.
- Audit logs capture who performed actions and when, aiding traceability during handoffs.

```mermaid
flowchart TD
A["ED Stay Completed"] --> D{"Disposition"}
D --> |Admitted| B["Transfer record to inpatient team"]
D --> |Transferred| C["Coordinate inter-hospital transfer"]
D --> |Discharged Home| E["Release bed and close visit"]
D --> |Left AMA| F["Document reason and release bed"]
D --> |Deceased| G["Close visit and release bed"]
```

**Diagram sources**
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)
- [encounter.py:43-75](file://backend/app/models/encounter.py#L43-L75)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)

**Section sources**
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)
- [encounter.py:43-75](file://backend/app/models/encounter.py#L43-L75)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)

### Creating Admission Orders and Transferring Records
- While specific order-entry endpoints are not shown here, the visit record contains all necessary clinical context for inpatient teams: patient identifiers, arrival time, chief complaint, symptoms, vitals timeline, triage predictions, and queue/priority information.
- On admission disposition, the visit is closed and the bed is released, enabling downstream systems to pull the complete encounter record.

```mermaid
sequenceDiagram
participant Doctor as "Doctor UI"
participant Store as "Bed Store"
participant API as "Encounter Service"
participant DB as "Database"
Doctor->>Store : Confirm/override ESI
Store-->>Doctor : Updated confirmed ESI
Doctor->>API : Update encounter (status/disposition)
API->>DB : Persist changes + audit log
DB-->>API : Success
API-->>Doctor : Visit closed, bed released
```

**Diagram sources**
- [page.tsx:1-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L1-L210)
- [bed-store.tsx:273-318](file://frontend/src/lib/bed-store.tsx#L273-L318)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [001_initial_ed_schema.sql:162-170](file://database/migrations/001_initial_ed_schema.sql#L162-L170)

**Section sources**
- [page.tsx:1-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L1-L210)
- [bed-store.tsx:273-318](file://frontend/src/lib/bed-store.tsx#L273-L318)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [001_initial_ed_schema.sql:162-170](file://database/migrations/001_initial_ed_schema.sql#L162-L170)

### Ensuring Continuity of Care
- Persistent records include:
  - Patient demographics and identifiers.
  - Visit timeline (arrival/departure times).
  - Symptom and medical history snapshots.
  - Vital signs history with timestamps.
  - AI triage predictions and confidence scores.
  - Queue priority and position.
  - Bed assignments and zone.
  - Audit logs for accountability.

```mermaid
erDiagram
PATIENTS ||--o{ EMERGENCY_VISITS : "has many"
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "records"
EMERGENCY_VISITS ||--o{ SYMPTOMS : "documents"
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "receives"
EMERGENCY_VISITS ||--o{ QUEUE_ENTRIES : "queued"
BEDS ||--o{ BED_ASSIGNMENTS : "assigned"
EMERGENCY_VISITS ||--o{ BED_ASSIGNMENTS : "linked"
```

**Diagram sources**
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)

**Section sources**
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)

### Critical Patient Admissions, Specialty Consultations, and Emergency Surgery Coordination
- Critical patients:
  - Use Resus zone beds; high ESI levels should be prioritized in the queue.
  - Ensure complete vitals to enable AI triage readiness and alerting.
- Specialty consultations:
  - Leverage visit metadata (chief complaint, symptoms, vitals, predictions) to route consults efficiently.
  - Use notes and updated symptoms to inform specialists.
- Emergency surgery coordination:
  - Mark disposition appropriately (admitted/transferred) to free ED resources.
  - Maintain audit trail for surgical handoff and timing.

[No sources needed since this section provides general guidance]

## Dependency Analysis
- Frontend depends on client-side state (bed store) for immediate feedback and role-based views.
- Backend service depends on ORM models and database schema for persistence and constraints.
- Database schema enforces referential integrity and valid states for visits, beds, and assignments.

```mermaid
graph LR
NurseUI["Nurse UI"] --> BedStore["Bed Store"]
DoctorUI["Doctor UI"] --> BedStore
ManagerUI["Manager UI"] --> BedStore
BedStore --> API["Encounter Service"]
API --> Models["ORM Models"]
Models --> Schema["Database Schema"]
```

**Diagram sources**
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)

**Section sources**
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)

## Performance Considerations
- Keep intake forms responsive; validate locally to reduce round-trips.
- Batch updates where possible; avoid frequent small writes to the database.
- Use indexes on frequently queried fields (visit status, arrival time, queue priority) as defined in the schema.
- Monitor bed assignment operations to prevent contention on active assignments.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Cannot create encounter: check database connectivity and transaction rollback behavior; verify required fields and vitals completeness.
- Cannot update encounter: ensure status transitions follow policy; avoid marking completed outside disposition workflow.
- Bed assignment failures: confirm bed availability, patient status active, and correct IDs; handle duplicate assignments gracefully.
- Missing handoff data: ensure visit metadata (chief complaint, symptoms, vitals, predictions) is populated before disposition.

**Section sources**
- [encounter_service.py:144-150](file://backend/app/services/encounter_service.py#L144-L150)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)

## Conclusion
The system provides a structured ED admission process: intake with validated vitals, AI-assisted triage, coordinated bed assignment, and clear disposition pathways. Robust data models and audit logs support continuity of care and effective handoffs to inpatient teams, specialty consultants, and emergency surgery coordinators. Role-based interfaces streamline workflows for nurses, doctors, and managers while maintaining safety and traceability.