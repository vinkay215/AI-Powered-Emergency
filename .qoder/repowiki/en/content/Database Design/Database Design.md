# Database Design

<cite>
**Referenced Files in This Document**
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [002_patient_encounter_api.sql](file://database/migrations/002_patient_encounter_api.sql)
- [db.sql](file://database/migrations/db.sql)
- [001_ed_seed.sql](file://database/seed/001_ed_seed.sql)
- [DATABASE_SCHEMA.md](file://docs/database/DATABASE_SCHEMA.md)
- [ERD.md](file://docs/database/ERD.md)
- [PATIENT_ENCOUNTER_DATA_MODEL.md](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md)
- [entities.py](file://backend/app/models/entities.py)
- [encounter.py](file://backend/app/models/encounter.py)
- [database.py](file://backend/app/core/database.py)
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
10. Appendices

## Introduction
This document provides comprehensive data model documentation for the PostgreSQL database schema used by the AI-Powered Emergency Triage system. It focuses on entities and relationships relevant to patients, emergency encounters (visits), vital signs, triage predictions, queue entries, and related operational tables such as beds, assignments, notifications, and audit logs. It also documents table definitions, field specifications, constraints, indexes, primary/foreign key relationships, normalization principles, validation rules, business constraints, lifecycle management, migration strategy, seed data, backup/recovery considerations, and security aspects for healthcare data.

## Project Structure
The database design is defined primarily through SQL migrations and supporting documentation:
- Migration scripts define the initial ED-only schema and subsequent API-related additions.
- Seed scripts provide baseline roles and ED bed inventory.
- Documentation files describe ER diagrams, schema details, and data model lifecycles.
- Backend ORM models reflect both a production-like 18-table schema and an encounter-focused subset aligned with the current API surface.

```mermaid
graph TB
subgraph "Database"
A["roles"]
B["users"]
C["patients"]
D["emergency_visits"]
E["vital_signs"]
F["symptoms"]
G["triage_predictions"]
H["triage_decisions"]
I["queue_entries"]
J["beds"]
K["bed_assignments"]
L["notifications"]
M["audit_logs"]
end
subgraph "Documentation"
N["ERD.md"]
O["DATABASE_SCHEMA.md"]
P["PATIENT_ENCOUNTER_DATA_MODEL.md"]
end
subgraph "Backend Models"
Q["entities.py (production-like schema)"]
R["encounter.py (API-focused schema)"]
end
A --> B
B --> D
C --> D
D --> E
D --> F
D --> G
D --> H
D --> I
J --> K
K --> D
B --> L
B --> M
```

**Diagram sources**
- [001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)
- [002_patient_encounter_api.sql:3-19](file://database/migrations/002_patient_encounter_api.sql#L3-L19)
- [ERD.md:9-165](file://docs/database/ERD.md#L9-L165)
- [entities.py:35-274](file://backend/app/models/entities.py#L35-L274)
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

**Section sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [ERD.md:1-254](file://docs/database/ERD.md#L1-L254)
- [DATABASE_SCHEMA.md:1-292](file://docs/database/DATABASE_SCHEMA.md#L1-L292)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:1-61](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L1-L61)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)

## Core Components
This section summarizes the core tables and their responsibilities within the ED-only scope:
- Authentication and RBAC: roles, users
- Patient master: patients
- Encounter lifecycle: emergency_visits
- Clinical measurements: vital_signs, symptoms
- AI triage: triage_predictions, triage_decisions
- Queue management: queue_entries
- Bed operations: beds, bed_assignments
- System support: notifications, audit_logs

Key relationships:
- One patient has many emergency visits.
- Each visit has many vital signs and symptoms.
- Each visit has one or more triage predictions; each prediction can be reviewed once via a decision.
- Each visit may have one active queue entry and one active bed assignment at a time.
- Users interact with visits, assignments, notifications, and audit events.

Normalization principles:
- Entities are separated by concern (patient vs visit vs measurement vs prediction vs decision).
- Repeated clinical observations are stored as separate rows with timestamps to preserve history.
- Predictions and decisions are decoupled to maintain an immutable AI record and a separate human review record.
- Bed assignments use temporal fields to track active and historical allocations.

**Section sources**
- [001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)
- [ERD.md:19-31](file://docs/database/ERD.md#L19-L31)
- [DATABASE_SCHEMA.md:47-247](file://docs/database/DATABASE_SCHEMA.md#L47-L247)

## Architecture Overview
The database architecture centers on the emergency visit as the core entity. It anchors clinical data (vitals, symptoms), AI outputs (predictions), clinician decisions, queue state, and bed allocation. The view v_ed_dashboard aggregates current ED status for dashboards.

```mermaid
erDiagram
ROLES ||--o{ USERS : "has"
USERS ||--o{ EMERGENCY_VISITS : "registers"
PATIENTS ||--o{ EMERGENCY_VISITS : "has"
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "has"
EMERGENCY_VISITS ||--o{ SYMPTOMS : "has"
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "has"
EMERGENCY_VISITS ||--o{ TRIAGE_DECISIONS : "has"
EMERGENCY_VISITS ||--o| QUEUE_ENTRIES : "queued_in"
BEDS ||--o{ BED_ASSIGNMENTS : "hosts"
EMERGENCY_VISITS ||--o{ BED_ASSIGNMENTS : "assigned_to"
USERS ||--o{ NOTIFICATIONS : "receives"
USERS ||--o{ AUDIT_LOGS : "performs"
TRIAGE_PREDICTIONS ||--o| TRIAGE_DECISIONS : "reviewed_in"
```

**Diagram sources**
- [001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)
- [ERD.md:9-165](file://docs/database/ERD.md#L9-L165)

## Detailed Component Analysis

### Patients
- Purpose: Master patient record with identifiers and contact information.
- Key fields: unique patient_code, full_name, age, gender, phone, created_at.
- Constraints: gender restricted to specific values; patient_code unique.
- Indexes: none explicitly beyond PK uniqueness; queries typically join via visit_id.

**Section sources**
- [001_initial_ed_schema.sql:27-35](file://database/migrations/001_initial_ed_schema.sql#L27-L35)
- [DATABASE_SCHEMA.md:47-61](file://docs/database/DATABASE_SCHEMA.md#L47-L61)

### Emergency Visits
- Purpose: Represents a single ED encounter from arrival to departure/disposition.
- Key fields: visit_code (unique), patient_id (FK), registered_by (FK), chief_complaint, arrival_at, departed_at, status, disposition, transport_mode, timestamps.
- Constraints: status limited to workflow states; disposition allowed only when completed; consistency enforced via check constraints.
- Indexes: patient_id, status, arrival_at for efficient filtering and reporting.

**Section sources**
- [001_initial_ed_schema.sql:37-65](file://database/migrations/001_initial_ed_schema.sql#L37-L65)
- [DATABASE_SCHEMA.md:63-108](file://docs/database/DATABASE_SCHEMA.md#L63-L108)

### Vital Signs
- Purpose: Time-series measurements per visit.
- Key fields: visit_id (FK), recorded_by (FK), heart_rate, respiratory_rate, systolic_bp, diastolic_bp, spo2, temperature, pain_score, recorded_at.
- Constraints: ON DELETE CASCADE ensures cleanup with visit; additional composite index supports recent-measurement queries.

**Section sources**
- [001_initial_ed_schema.sql:67-79](file://database/migrations/001_initial_ed_schema.sql#L67-L79)
- [002_patient_encounter_api.sql:12-13](file://database/migrations/002_patient_encounter_api.sql#L12-L13)
- [DATABASE_SCHEMA.md:111-127](file://docs/database/DATABASE_SCHEMA.md#L111-L127)

### Symptoms
- Purpose: Free-text symptom descriptions with optional severity per visit.
- Key fields: visit_id (FK), symptom_text (NOT NULL), severity, recorded_at (added by migration).
- Indexes: composite index on visit_id and recorded_at for ordered retrieval.

**Section sources**
- [001_initial_ed_schema.sql:81-86](file://database/migrations/001_initial_ed_schema.sql#L81-L86)
- [002_patient_encounter_api.sql:9-10](file://database/migrations/002_patient_encounter_api.sql#L9-L10)
- [002_patient_encounter_api.sql:15-16](file://database/migrations/002_patient_encounter_api.sql#L15-L16)
- [DATABASE_SCHEMA.md:129-138](file://docs/database/DATABASE_SCHEMA.md#L129-L138)

### Triage Predictions
- Purpose: AI-generated ESI prediction with confidence, model version, and SHAP features.
- Key fields: visit_id (FK), predicted_esi (CHECK 1–5), confidence_score, model_version, shap_features (JSONB), predicted_at.
- Indexes: visit_id for lookup by encounter.

**Section sources**
- [001_initial_ed_schema.sql:88-99](file://database/migrations/001_initial_ed_schema.sql#L88-L99)
- [DATABASE_SCHEMA.md:140-152](file://docs/database/DATABASE_SCHEMA.md#L140-L152)

### Triage Decisions
- Purpose: Clinician confirmation or override of AI prediction.
- Key fields: visit_id (FK), prediction_id (nullable FK), decided_by (FK), ai_esi (CHECK 1–5), final_esi (CHECK 1–5), decision_type, reason, decided_at.
- Relationship: Optional link to a specific prediction; enforces valid ESI ranges.

**Section sources**
- [001_initial_ed_schema.sql:100-110](file://database/migrations/001_initial_ed_schema.sql#L100-L110)
- [DATABASE_SCHEMA.md:154-168](file://docs/database/DATABASE_SCHEMA.md#L154-L168)

### Queue Entries
- Purpose: In-ED queue state per visit with priority scoring and position tracking.
- Key fields: visit_id (FK UNIQUE), priority_score, queue_position, status, enqueued_at, updated_at.
- Indexes: composite index on status and priority_score ASC for prioritized retrieval.

**Section sources**
- [001_initial_ed_schema.sql:112-123](file://database/migrations/001_initial_ed_schema.sql#L112-L123)
- [DATABASE_SCHEMA.md:170-184](file://docs/database/DATABASE_SCHEMA.md#L170-L184)

### Beds and Bed Assignments
- Purpose: Track ED bed inventory and dynamic assignments to visits.
- Beds: bed_code (UNIQUE), zone (CHECK), status (CHECK).
- Bed assignments: visit_id (FK), bed_id (FK), assigned_by (FK), timestamps, is_active flag.
- Constraints: Partial unique indexes ensure at most one active assignment per bed and per visit simultaneously.

**Section sources**
- [001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)
- [DATABASE_SCHEMA.md:186-219](file://docs/database/DATABASE_SCHEMA.md#L186-L219)

### Notifications and Audit Logs
- Notifications: user_id (FK), visit_id (nullable FK), type, title, message, read flag, created_at.
- Audit logs: user_id (FK), action (NOT NULL), entity_type, entity_id, payload (JSONB), created_at; indexed by user_id and created_at; additional composite index added by migration.

**Section sources**
- [001_initial_ed_schema.sql:151-173](file://database/migrations/001_initial_ed_schema.sql#L151-L173)
- [002_patient_encounter_api.sql:18-19](file://database/migrations/002_patient_encounter_api.sql#L18-L19)
- [DATABASE_SCHEMA.md:221-247](file://docs/database/DATABASE_SCHEMA.md#L221-L247)

### Dashboard View
- v_ed_dashboard aggregates current ED activity, combining latest prediction and decision, active bed assignment, and waiting queue entry for non-completed visits.

**Section sources**
- [001_initial_ed_schema.sql:175-211](file://database/migrations/001_initial_ed_schema.sql#L175-L211)
- [DATABASE_SCHEMA.md:250-292](file://docs/database/DATABASE_SCHEMA.md#L250-L292)

### Production-like Schema (Entities)
The backend includes a broader, production-oriented set of entities that map to an existing 18-table schema under a dedicated schema namespace. Highlights include:
- Roles/Users/Accounts with RBAC and account credentials.
- Patients with de-identification flags and extended demographics.
- EdVisits with arrival/departure times, method, status, disposition.
- TriageAssessments capturing intake notes, medical history, pain score, consciousness level, initial ESI, readiness flag, and recorder.
- VitalSigns linked to assessments with source and validation status.
- ModelVersions for AI artifacts and provenance.
- AiPredictions with input snapshots, probabilities, XAI explanations, latency, and error metadata.
- ClinicalReviews linking doctor decisions to predictions.
- QueuePolicies and QueueEntries with policy-driven priority calculations.
- EmergencyBeds and BedAssignments with detailed lifecycle timestamps.
- Alerts and Notifications for eventing and messaging.
- AuditEvents with before/after JSONB snapshots.

These models demonstrate robust normalization, explicit foreign keys, and rich metadata for traceability and compliance.

**Section sources**
- [entities.py:35-274](file://backend/app/models/entities.py#L35-L274)

### Encounter API Models
A focused subset aligns with the current API surface:
- Patient with chronic comorbidities and relationships to encounters.
- EmergencyVisit with status transitions, dispositions, and relationships to vitals, symptoms, predictions, and queue entry.
- VitalSign and Symptom with timestamps and cascade deletes.
- TriagePrediction with SHAP features and confidence.
- QueueEntry with priority and status.
- AuditLog for action tracing.

**Section sources**
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

## Dependency Analysis
Primary dependency chains:
- patients → emergency_visits → vital_signs/symptoms/triage_predictions/triage_decisions/queue_entries/bed_assignments
- users → emergency_visits (registration), bed_assignments (assignment), notifications (recipient), audit_logs (actor)
- beds → bed_assignments (resource hosting)
- triage_predictions → triage_decisions (optional review linkage)

Indexes optimize common access patterns:
- Visit-centric queries via patient_id, status, arrival_at
- Recent measurements via visit_id + recorded_at
- Priority queue ordering via status + priority_score
- Audit trails via user_id and created_at

```mermaid
graph LR
P["patients"] --> V["emergency_visits"]
V --> VS["vital_signs"]
V --> S["symptoms"]
V --> TP["triage_predictions"]
V --> TD["triage_decisions"]
V --> QE["queue_entries"]
V --> BA["bed_assignments"]
B["beds"] --> BA
U["users"] --> V
U --> BA
U --> N["notifications"]
U --> AL["audit_logs"]
TP --> TD
```

**Diagram sources**
- [001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)
- [002_patient_encounter_api.sql:3-19](file://database/migrations/002_patient_encounter_api.sql#L3-L19)

**Section sources**
- [001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)
- [002_patient_encounter_api.sql:3-19](file://database/migrations/002_patient_encounter_api.sql#L3-L19)

## Performance Considerations
- Use composite indexes for frequent filters: visit_id + recorded_at for vitals and symptoms; status + priority_score for queue ordering.
- Leverage the dashboard view for aggregated reporting; it uses lateral joins to fetch latest prediction and decision efficiently.
- Keep visit-centric queries selective using status and arrival_at indexes.
- Avoid unnecessary wide selects; project only needed columns in high-frequency reads.
- For large audit logs, consider partitioning by created_at if retention grows significantly.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Constraint violations:
  - Invalid ESI values: Ensure predicted_esi and final_esi are between 1 and 5.
  - Disposition requirements: Completed visits must have a valid disposition.
  - Blood pressure integrity: Diastolic BP must be less than systolic BP; enforce via application validation and/or DB checks.
- Referential integrity:
  - Deleting a visit cascades dependent records (vitals, symptoms, predictions, decisions, queue entries, bed assignments).
  - Notifications referencing deleted visits will have visit_id set to NULL where applicable.
- Queue and bed conflicts:
  - Only one active bed assignment per visit and per bed at a time; partial unique indexes prevent double-booking.
- Audit trail gaps:
  - Ensure actions are logged with entity_type and entity_id; use indexes on user_id and created_at for fast retrieval.

**Section sources**
- [001_initial_ed_schema.sql:50-60](file://database/migrations/001_initial_ed_schema.sql#L50-L60)
- [001_initial_ed_schema.sql:88-110](file://database/migrations/001_initial_ed_schema.sql#L88-L110)
- [001_initial_ed_schema.sql:112-149](file://database/migrations/001_initial_ed_schema.sql#L112-L149)
- [PROJECT_SPEC_FOR_DATABASE.md:338-363](file://PROJECT_SPEC_FOR_DATABASE.md#L338-L363)

## Conclusion
The database schema implements a clear, normalized, and constraint-rich model tailored to ED workflows. It separates patient identity, encounter lifecycle, clinical measurements, AI predictions, clinician decisions, queue state, and bed management while providing robust indexing and auditing. The design supports scalability, traceability, and compliance needs typical of healthcare environments.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Data Validation Rules and Business Constraints
- ESI range enforcement: 1–5 for predicted and final ESI.
- Override requirements: When overriding AI prediction, capture reason details.
- Vital sign ranges: Enforce realistic bounds for HR, RR, SpO2, temperature, pain score; ensure systolic > diastolic.
- Visit closure: Completed visits require disposition and consistent timestamps.
- Bed allocation: Prevent multiple active assignments per bed and per visit.

**Section sources**
- [PROJECT_SPEC_FOR_DATABASE.md:338-363](file://PROJECT_SPEC_FOR_DATABASE.md#L338-L363)
- [001_initial_ed_schema.sql:50-60](file://database/migrations/001_initial_ed_schema.sql#L50-L60)
- [001_initial_ed_schema.sql:88-110](file://database/migrations/001_initial_ed_schema.sql#L88-L110)

### Data Lifecycle Management
- Visit lifecycle: intake → awaiting_review → in_treatment → completed; departure and disposition mark closure.
- Measurements: Append-only history with timestamps; no overwrites to preserve clinical timeline.
- Predictions and decisions: Immutable AI outputs paired with separate human reviews.
- Queue entries: Created upon eligibility; closed on completion or visit end.
- Bed assignments: Active period tracked via timestamps and flags; released on visit end.

**Section sources**
- [001_initial_ed_schema.sql:37-65](file://database/migrations/001_initial_ed_schema.sql#L37-L65)
- [001_initial_ed_schema.sql:112-149](file://database/migrations/001_initial_ed_schema.sql#L112-L149)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:11-35](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L11-L35)

### Migration Strategy and Schema Evolution
- Initial ED schema provided via migration script; subsequent API-related changes applied via additive migrations (e.g., new columns and indexes).
- Backward compatibility maintained by adding columns with defaults and preserving existing constraints.
- Production-like schema referenced by backend models operates under a dedicated schema namespace, enabling separation of concerns and controlled evolution.

**Section sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [entities.py:27-33](file://backend/app/models/entities.py#L27-L33)

### Seed Data Management
- Roles seeded for RBAC (admin, nurse, doctor, manager).
- ED beds seeded across zones (Resus, Acute, Observation) with initial available status.
- Seed scripts should be idempotent and run during environment initialization.

**Section sources**
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)

### Backup and Recovery Procedures
- Regular logical backups (e.g., pg_dump) of the ED schema and associated schemas.
- Point-in-time recovery enabled via WAL archiving for critical periods.
- Validate restore procedures periodically; test restoring to staging environments.
- Protect backup integrity with checksums and secure storage.

[No sources needed since this section provides general guidance]

### Security Considerations
- Access controls:
  - Role-based access via roles and users; restrict sensitive operations to appropriate roles.
  - Application-level authorization should enforce role checks before database mutations.
- Audit trails:
  - Log all significant actions with actor, entity, and payload; leverage indexes for efficient querying.
- Compliance:
  - Minimize PHI exposure; use de-identification flags where applicable.
  - Encrypt sensitive data at rest and in transit; restrict direct DB access to service accounts.
  - Retain audit logs per regulatory requirements; implement retention policies.

**Section sources**
- [001_initial_ed_schema.sql:6-25](file://database/migrations/001_initial_ed_schema.sql#L6-L25)
- [001_initial_ed_schema.sql:162-173](file://database/migrations/001_initial_ed_schema.sql#L162-L173)
- [entities.py:52-61](file://backend/app/models/entities.py#L52-L61)
- [entities.py:263-274](file://backend/app/models/entities.py#L263-L274)

### API Integration Notes
- The backend connects to an existing database schema and intentionally avoids creating or altering schema at runtime.
- Session configuration sets search path to target schema and application name for observability.

**Section sources**
- [database.py:1-42](file://backend/app/core/database.py#L1-L42)