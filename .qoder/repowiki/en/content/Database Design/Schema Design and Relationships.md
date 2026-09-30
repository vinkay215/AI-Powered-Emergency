# Schema Design and Relationships

<cite>
**Referenced Files in This Document**
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [002_patient_encounter_api.sql](file://database/migrations/002_patient_encounter_api.sql)
- [db.sql](file://database/migrations/db.sql)
- [DATABASE_SCHEMA.md](file://docs/database/DATABASE_SCHEMA.md)
- [ERD.md](file://docs/database/ERD.md)
- [DATABASE_DESIGN.md](file://docs/database/DATABASE_DESIGN.md)
- [entities.py](file://backend/app/models/entities.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
- [encounter.py](file://backend/app/schemas/encounter.py)
- [001_ed_seed.sql](file://database/seed/001_ed_seed.sql)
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
This document provides comprehensive data model documentation for the PostgreSQL database schema used by the AI-Powered Emergency Triage system, focusing on the Emergency Department (ED). It details entity relationships among patients, emergency encounters, vital signs, triage predictions, queue entries, and audit logs; documents table definitions with field specifications, data types, constraints, and indexes; explains primary/foreign key relationships and referential integrity rules; includes normalized design principles (up to 3NF); outlines data validation rules and business constraints; and specifies indexing strategies for performance optimization.

The schema supports:
- Patient identification and demographics
- ED visit lifecycle from arrival to disposition
- Time-series vital signs and symptoms per visit
- AI-based triage predictions and clinical decisions
- Queue management and bed assignment within the ED
- Notifications and audit logging for traceability

## Project Structure
The database schema is defined primarily through SQL migrations and complemented by application-level models and schemas that enforce validation and API contracts. Key locations:
- Database migrations define tables, constraints, and indexes
- Documentation describes schema, ERD, and design principles
- Backend models map to the running schema in a specific schema namespace
- Backend schemas validate inputs and outputs at the API boundary
- Seed scripts populate reference data such as roles and beds

```mermaid
graph TB
subgraph "Database"
M1["migrations/001_initial_ed_schema.sql"]
M2["migrations/002_patient_encounter_api.sql"]
DBSQL["migrations/db.sql"]
SEED["seed/001_ed_seed.sql"]
end
subgraph "Documentation"
DS["docs/database/DATABASE_SCHEMA.md"]
ERD["docs/database/ERD.md"]
DD["docs/database/DATABASE_DESIGN.md"]
end
subgraph "Backend"
ENT["backend/app/models/entities.py"]
SCH1["backend/app/schemas/emergency.py"]
SCH2["backend/app/schemas/encounter.py"]
end
M1 --> DS
M2 --> DS
DBSQL --> DS
SEED --> DS
DS --> ERD
DS --> DD
ENT --> SCH1
ENT --> SCH2
```

**Diagram sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [db.sql:1-211](file://database/migrations/db.sql#L1-L211)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)
- [DATABASE_SCHEMA.md:1-292](file://docs/database/DATABASE_SCHEMA.md#L1-L292)
- [ERD.md:1-254](file://docs/database/ERD.md#L1-L254)
- [DATABASE_DESIGN.md:1-91](file://docs/database/DATABASE_DESIGN.md#L1-L91)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [encounter.py:1-189](file://backend/app/schemas/encounter.py#L1-L189)

**Section sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [db.sql:1-211](file://database/migrations/db.sql#L1-L211)
- [DATABASE_SCHEMA.md:1-292](file://docs/database/DATABASE_SCHEMA.md#L1-L292)
- [ERD.md:1-254](file://docs/database/ERD.md#L1-L254)
- [DATABASE_DESIGN.md:1-91](file://docs/database/DATABASE_DESIGN.md#L1-L91)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [encounter.py:1-189](file://backend/app/schemas/encounter.py#L1-L189)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)

## Core Components
This section summarizes the core entities and their responsibilities:
- Patients: Long-term patient identity and contact information
- Emergency visits: One ED encounter per record, capturing arrival/departure times, status, and disposition
- Vital signs: Time-stamped measurements per visit or assessment
- Symptoms: Free-text symptom descriptions linked to a visit
- Triage predictions: AI-generated ESI prediction with confidence and explainability features
- Triage decisions: Clinician confirmation or override of AI prediction
- Queue entries: In-ED prioritization and waiting list state
- Beds and bed assignments: ED bed inventory and active assignment tracking
- Notifications: System alerts and messages
- Audit logs: Immutable records of actions and changes

Normalization principles:
- First Normal Form (1NF): All fields are atomic; JSONB used only where appropriate (e.g., SHAP features, payloads)
- Second Normal Form (2NF): Non-key attributes fully depend on primary keys; e.g., vital signs depend on visit/assessment
- Third Normal Form (3NF): No transitive dependencies; e.g., bed zone is stored in beds, not repeated in assignments

**Section sources**
- [DATABASE_SCHEMA.md:47-247](file://docs/database/DATABASE_SCHEMA.md#L47-L247)
- [ERD.md:10-165](file://docs/database/ERD.md#L10-L165)
- [DATABASE_DESIGN.md:42-59](file://docs/database/DATABASE_DESIGN.md#L42-L59)

## Architecture Overview
The ED data architecture centers around the emergency visit as the core entity. Patients have many visits; each visit has multiple vital signs and symptoms, one or more AI predictions, clinician decisions, queue entry, and bed assignment. Users interact across these entities for registration, recording vitals, making decisions, assigning beds, and auditing actions.

```mermaid
erDiagram
PATIENTS ||--o{ EMERGENCY_VISITS : "has"
USERS ||--o{ EMERGENCY_VISITS : "registers"
USERS ||--o{ VITAL_SIGNS : "records"
USERS ||--o{ TRIAGE_DECISIONS : "decides"
USERS ||--o{ BED_ASSIGNMENTS : "assigns"
USERS ||--o{ NOTIFICATIONS : "receives"
USERS ||--o{ AUDIT_LOGS : "performs"
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "has"
EMERGENCY_VISITS ||--o{ SYMPTOMS : "has"
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "has"
EMERGENCY_VISITS ||--o{ TRIAGE_DECISIONS : "has"
EMERGENCY_VISITS ||--o| QUEUE_ENTRIES : "queued_in"
EMERGENCY_VISITS ||--o{ BED_ASSIGNMENTS : "assigned_to"
TRIAGE_PREDICTIONS ||--o| TRIAGE_DECISIONS : "reviewed_in"
BEDS ||--o{ BED_ASSIGNMENTS : "hosts"
```

**Diagram sources**
- [ERD.md:10-165](file://docs/database/ERD.md#L10-L165)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)

**Section sources**
- [ERD.md:10-165](file://docs/database/ERD.md#L10-L165)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)

## Detailed Component Analysis

### Patients
- Purpose: Identify and store long-term patient demographic and contact data
- Primary key: UUID
- Unique constraint: patient_code
- Notable fields: full_name, age, gender (validated), phone, created_at
- Business rules: Gender restricted to allowed values; patient_code unique across system

**Section sources**
- [001_initial_ed_schema.sql:27-35](file://database/migrations/001_initial_ed_schema.sql#L27-L35)
- [DATABASE_SCHEMA.md:47-61](file://docs/database/DATABASE_SCHEMA.md#L47-L61)

### Emergency Visits
- Purpose: Represent one ED encounter with lifecycle and outcome
- Primary key: UUID
- Unique constraint: visit_code
- Foreign keys: patient_id → patients.id; registered_by → users.id
- Status and disposition constrained via CHECK constraints
- Indexes: patient_id, status, arrival_at for efficient queries

```mermaid
flowchart TD
Start(["Visit Created"]) --> Arrival["arrival_at recorded"]
Arrival --> StatusCheck{"Status valid?"}
StatusCheck --> |No| Error["Reject update"]
StatusCheck --> |Yes| DispositionCheck{"Disposition required if completed?"}
DispositionCheck --> |No| UpdateOK["Update visit"]
DispositionCheck --> |Yes| ValidateDisp["Validate disposition value"]
ValidateDisp --> |Invalid| Error
ValidateDisp --> |Valid| UpdateOK
UpdateOK --> End(["Visit Updated"])
```

**Diagram sources**
- [001_initial_ed_schema.sql:37-65](file://database/migrations/001_initial_ed_schema.sql#L37-L65)
- [DATABASE_SCHEMA.md:63-108](file://docs/database/DATABASE_SCHEMA.md#L63-L108)

**Section sources**
- [001_initial_ed_schema.sql:37-65](file://database/migrations/001_initial_ed_schema.sql#L37-L65)
- [DATABASE_SCHEMA.md:63-108](file://docs/database/DATABASE_SCHEMA.md#L63-L108)

### Vital Signs
- Purpose: Record time-stamped physiological measurements per visit or assessment
- Primary key: UUID (migration) or integer identity (running schema)
- Foreign keys: visit_id → emergency_visits.id (cascade delete); recorded_by → users.id
- Indexes: visit_id and recorded_at composite index added for query performance
- Validation: Ranges enforced at API layer; DB stores numeric values

```mermaid
sequenceDiagram
participant Nurse as "Nurse"
participant API as "API Layer"
participant DB as "PostgreSQL"
Nurse->>API : Create vital sign snapshot
API->>DB : INSERT INTO vital_signs
DB-->>API : Success
API-->>Nurse : Vital sign recorded
```

**Diagram sources**
- [001_initial_ed_schema.sql:67-79](file://database/migrations/001_initial_ed_schema.sql#L67-L79)
- [002_patient_encounter_api.sql:12-16](file://database/migrations/002_patient_encounter_api.sql#L12-L16)
- [DATABASE_SCHEMA.md:111-127](file://docs/database/DATABASE_SCHEMA.md#L111-L127)

**Section sources**
- [001_initial_ed_schema.sql:67-79](file://database/migrations/001_initial_ed_schema.sql#L67-L79)
- [002_patient_encounter_api.sql:12-16](file://database/migrations/002_patient_encounter_api.sql#L12-L16)
- [DATABASE_SCHEMA.md:111-127](file://docs/database/DATABASE_SCHEMA.md#L111-L127)

### Symptoms
- Purpose: Capture free-text symptom descriptions associated with a visit
- Primary key: UUID
- Foreign key: visit_id → emergency_visits.id (cascade delete)
- Optional severity field for qualitative rating

**Section sources**
- [001_initial_ed_schema.sql:81-86](file://database/migrations/001_initial_ed_schema.sql#L81-L86)
- [DATABASE_SCHEMA.md:129-138](file://docs/database/DATABASE_SCHEMA.md#L129-L138)

### Triage Predictions
- Purpose: Store AI-generated ESI predictions with confidence and explainability
- Primary key: UUID
- Foreign key: visit_id → emergency_visits.id (cascade delete)
- Constraints: predicted_ESI between 1 and 5
- Index: visit_id for retrieval

```mermaid
classDiagram
class TriagePrediction {
+uuid id
+uuid visit_id
+smallint predicted_esi
+decimal confidence_score
+varchar model_version
+jsonb shap_features
+timestamptz predicted_at
}
class EmergencyVisit {
+uuid id
+varchar visit_code
+uuid patient_id
+timestamptz arrival_at
+varchar status
+varchar disposition
}
TriagePrediction --> EmergencyVisit : "visit_id FK"
```

**Diagram sources**
- [001_initial_ed_schema.sql:88-99](file://database/migrations/001_initial_ed_schema.sql#L88-L99)
- [DATABASE_SCHEMA.md:140-152](file://docs/database/DATABASE_SCHEMA.md#L140-L152)

**Section sources**
- [001_initial_ed_schema.sql:88-99](file://database/migrations/001_initial_ed_schema.sql#L88-L99)
- [DATABASE_SCHEMA.md:140-152](file://docs/database/DATABASE_SCHEMA.md#L140-L152)

### Triage Decisions
- Purpose: Record clinician confirmation or override of AI prediction
- Primary key: UUID
- Foreign keys: visit_id → emergency_visits.id (cascade delete); prediction_id → triage_predictions.id; decided_by → users.id
- Constraints: ai_esi and final_esi between 1 and 5

**Section sources**
- [001_initial_ed_schema.sql:100-110](file://database/migrations/001_initial_ed_schema.sql#L100-L110)
- [DATABASE_SCHEMA.md:154-168](file://docs/database/DATABASE_SCHEMA.md#L154-L168)

### Queue Entries
- Purpose: Manage in-ED queue priority and position
- Primary key: UUID
- Unique foreign key: visit_id → emergency_visits.id (cascade delete)
- Fields: priority_score, queue_position, status, timestamps
- Index: composite index on status and priority_score for ordering

```mermaid
flowchart TD
EnterQueue["Visit enters queue"] --> ComputePriority["Compute priority_score"]
ComputePriority --> InsertEntry["INSERT queue_entries"]
InsertEntry --> PositionUpdate["Update queue_position"]
PositionUpdate --> ExitQueue{"Status changed?"}
ExitQueue --> |Yes| CloseEntry["Close or transition entry"]
ExitQueue --> |No| Wait["Remain in queue"]
```

**Diagram sources**
- [001_initial_ed_schema.sql:112-123](file://database/migrations/001_initial_ed_schema.sql#L112-L123)
- [DATABASE_SCHEMA.md:170-183](file://docs/database/DATABASE_SCHEMA.md#L170-L183)

**Section sources**
- [001_initial_ed_schema.sql:112-123](file://database/migrations/001_initial_ed_schema.sql#L112-L123)
- [DATABASE_SCHEMA.md:170-183](file://docs/database/DATABASE_SCHEMA.md#L170-L183)

### Beds and Bed Assignments
- Purpose: Track ED bed inventory and active assignments
- Beds: bed_code unique; zone restricted; status restricted
- Bed assignments: visit_id and bed_id foreign keys; timestamps for assignment/release; active flags
- Constraints: Conditional unique indexes ensure at most one active assignment per bed and per visit

```mermaid
classDiagram
class Bed {
+uuid id
+varchar bed_code
+varchar zone
+varchar status
}
class BedAssignment {
+uuid id
+uuid visit_id
+uuid bed_id
+uuid assigned_by
+timestamptz assigned_at
+timestamptz released_at
+boolean is_active
}
BedAssignment --> Bed : "bed_id FK"
```

**Diagram sources**
- [001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)
- [DATABASE_SCHEMA.md:186-219](file://docs/database/DATABASE_SCHEMA.md#L186-L219)

**Section sources**
- [001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)
- [DATABASE_SCHEMA.md:186-219](file://docs/database/DATABASE_SCHEMA.md#L186-L219)

### Notifications and Audit Logs
- Notifications: user_id → users.id; visit_id optional; message metadata; read status
- Audit logs: user_id optional; action, entity_type, entity_id, payload JSONB; timestamps
- Indexes: user_id and created_at for audit queries; additional composite index for entity-type filtering

**Section sources**
- [001_initial_ed_schema.sql:151-173](file://database/migrations/001_initial_ed_schema.sql#L151-L173)
- [002_patient_encounter_api.sql:18-20](file://database/migrations/002_patient_encounter_api.sql#L18-L20)
- [DATABASE_SCHEMA.md:221-247](file://docs/database/DATABASE_SCHEMA.md#L221-L247)

### Dashboard View
- Provides consolidated view of active ED visits with latest prediction/decision, bed info, and queue metrics
- Uses lateral joins to fetch latest prediction and decision per visit
- Filters out completed visits

**Section sources**
- [001_initial_ed_schema.sql:175-211](file://database/migrations/001_initial_ed_schema.sql#L175-L211)
- [DATABASE_SCHEMA.md:250-292](file://docs/database/DATABASE_SCHEMA.md#L250-L292)

## Dependency Analysis
Key referential integrity rules:
- Patients to EmergencyVisits: One-to-many; visit requires a valid patient
- EmergencyVisits to VitalSigns/Symptoms/TriagePredictions/TriageDecisions: One-to-many; cascade deletes remove dependent records when visit is deleted
- EmergencyVisits to QueueEntries: One-to-one via unique visit_id; cascade delete
- EmergencyVisits to BedAssignments: One-to-many; conditional uniqueness ensures single active assignment per visit and per bed
- Users to various entities: Many-to-one; optional or required depending on context

```mermaid
graph LR
P["patients"] --> EV["emergency_visits"]
EV --> VS["vital_signs"]
EV --> SY["symptoms"]
EV --> TP["triage_predictions"]
EV --> TD["triage_decisions"]
EV --> QE["queue_entries"]
EV --> BA["bed_assignments"]
B["beds"] --> BA
U["users"] --> EV
U --> VS
U --> TD
U --> BA
U --> N["notifications"]
U --> AL["audit_logs"]
```

**Diagram sources**
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)
- [ERD.md:10-165](file://docs/database/ERD.md#L10-L165)

**Section sources**
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)
- [ERD.md:10-165](file://docs/database/ERD.md#L10-L165)

## Performance Considerations
Indexing strategy highlights:
- patients.patient_code: Unique index for fast lookup by identifier
- emergency_visits.visit_code: Unique index for fast lookup by visit identifier
- emergency_visits.arrival_at: Index supports time-range queries and sorting
- emergency_visits.status: Index supports filtering by workflow stage
- vital_signs(visit_id, recorded_at): Composite index optimizes retrieval of latest vitals per visit
- triage_predictions.visit_id: Index supports fetching latest prediction per visit
- queue_entries(status, priority_score ASC): Composite index optimizes queue ordering and filtering
- audit_logs(user_id, created_at) and audit_logs(entity_type, entity_id, created_at): Support user-centric and entity-centric audit queries

Additional considerations:
- Use of TIMESTAMPTZ for consistent timezone handling
- JSONB fields for flexible structures (SHAP features, payloads) with potential GIN indexes if querying nested content frequently
- Conditional unique indexes on bed_assignments prevent conflicts during active assignments

**Section sources**
- [001_initial_ed_schema.sql:63-65](file://database/migrations/001_initial_ed_schema.sql#L63-L65)
- [001_initial_ed_schema.sql:98-123](file://database/migrations/001_initial_ed_schema.sql#L98-L123)
- [001_initial_ed_schema.sql:143-149](file://database/migrations/001_initial_ed_schema.sql#L143-L149)
- [001_initial_ed_schema.sql:172-173](file://database/migrations/001_initial_ed_schema.sql#L172-L173)
- [002_patient_encounter_api.sql:12-19](file://database/migrations/002_patient_encounter_api.sql#L12-L19)
- [DATABASE_SCHEMA.md:107-108](file://docs/database/DATABASE_SCHEMA.md#L107-L108)
- [DATABASE_SCHEMA.md:172-173](file://docs/database/DATABASE_SCHEMA.md#L172-L173)

## Troubleshooting Guide
Common issues and resolutions:
- Invalid status or disposition updates: Ensure status transitions comply with CHECK constraints; disposition must be present when status is completed
- Blood pressure validation failures: At API layer, systolic must be greater than diastolic; correct input ranges before submission
- Missing required vital signs for inference: Ensure all required fields are present and marked valid; readiness flag derived server-side
- Duplicate bed assignments: Enforced by conditional unique indexes; verify release timestamps and active flags
- Audit log gaps: Confirm user_id and entity references are provided; use indexes to locate events efficiently

Validation rules enforced at API layer:
- Vital signs ranges and completeness checks
- Encounter text normalization and length limits
- Prediction and review constraints (ESI range, override reason length)

**Section sources**
- [001_initial_ed_schema.sql:50-60](file://database/migrations/001_initial_ed_schema.sql#L50-L60)
- [emergency.py:141-184](file://backend/app/schemas/emergency.py#L141-L184)
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [emergency.py:252-299](file://backend/app/schemas/emergency.py#L252-L299)

## Conclusion
The PostgreSQL schema for the AI-Powered Emergency Triage system is designed to support robust ED workflows with clear separation of concerns: patient identity, visit lifecycle, clinical observations, AI predictions, clinician decisions, queue management, and resource allocation. The schema adheres to normalization principles, enforces referential integrity through foreign keys and constraints, and employs targeted indexing for performance. Application-level schemas provide strong validation and business rule enforcement at the API boundary, ensuring data quality and consistency.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Data Lifecycle Management
- Visit lifecycle: arrival → intake → awaiting_review → in_treatment → completed with disposition
- Bed assignment lifecycle: reserved → occupied → released with timestamps and actor tracking
- Queue lifecycle: waiting → called → in_treatment → closed with priority recalculation
- Audit trail: every significant action recorded with actor, entity, and payload

**Section sources**
- [001_initial_ed_schema.sql:37-65](file://database/migrations/001_initial_ed_schema.sql#L37-L65)
- [001_initial_ed_schema.sql:133-149](file://database/migrations/001_initial_ed_schema.sql#L133-L149)
- [001_initial_ed_schema.sql:112-123](file://database/migrations/001_initial_ed_schema.sql#L112-L123)
- [001_initial_ed_schema.sql:162-173](file://database/migrations/001_initial_ed_schema.sql#L162-L173)

### Running Schema Notes
The backend models map to a running schema named ai_emergency_research with slightly different table and column names compared to the migration prototypes. For example:
- ed_visits instead of emergency_visits
- triage_assessments grouping assessments and vital signs
- ai_predictions and clinical_reviews replacing triage_predictions and triage_decisions
- queue_policies and queue_entries with extended fields
- emergency_beds and bed_assignments with updated semantics

These differences should be considered when integrating application code with the database.

**Section sources**
- [entities.py:27-274](file://backend/app/models/entities.py#L27-L274)