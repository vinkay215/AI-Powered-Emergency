# Data Modeling Principles

<cite>
**Referenced Files in This Document**
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [002_patient_encounter_api.sql](file://database/migrations/002_patient_encounter_api.sql)
- [entities.py](file://backend/app/models/entities.py)
- [encounter.py](file://backend/app/models/encounter.py)
- [DATABASE_DESIGN.md](file://docs/database/DATABASE_DESIGN.md)
- [ERD.md](file://docs/database/ERD.md)
- [DATABASE_SCHEMA.md](file://docs/database/DATABASE_SCHEMA.md)
- [PATIENT_ENCOUNTER_DATA_MODEL.md](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md)
- [PROJECT_SPEC_FOR_DATABASE.md](file://PROJECT_SPEC_FOR_DATABASE.md)
- [encounter.py (schemas)](file://backend/app/schemas/encounter.py)
- [emergency.py (schemas)](file://backend/app/schemas/emergency.py)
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
This document explains the data modeling principles and design patterns used to support patient encounters, vital signs collection, and triage prediction workflows in the emergency triage system. It focuses on domain-driven design for ED-only operations, normalization to 3NF with performance-aware indexing, relationships between clinical and operational models, type and constraint choices, referential integrity enforcement, scalability strategies, and data quality rules enforced at the database level.

## Project Structure
The system separates concerns across:
- Database migrations defining the canonical PostgreSQL schema and indexes
- SQLAlchemy ORM models that map to both a legacy prototype schema and an active research schema
- Pydantic schemas enforcing API-level validation and business rules
- Documentation describing ERD, schema details, and workflow

```mermaid
graph TB
subgraph "Database"
M1["migrations/001_initial_ed_schema.sql"]
M2["migrations/002_patient_encounter_api.sql"]
end
subgraph "Backend Models"
O1["models/entities.py"]
O2["models/encounter.py"]
end
subgraph "API Schemas"
S1["schemas/encounter.py"]
S2["schemas/emergency.py"]
end
subgraph "Docs"
D1["docs/database/ERD.md"]
D2["docs/database/DATABASE_SCHEMA.md"]
D3["docs/database/DATABASE_DESIGN.md"]
D4["docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md"]
end
M1 --> O1
M2 --> O2
O1 --> S2
O2 --> S1
D1 --> M1
D2 --> M1
D3 --> M1
D4 --> O1
```

**Diagram sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [encounter.py (schemas):1-189](file://backend/app/schemas/encounter.py#L1-L189)
- [emergency.py (schemas):1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [ERD.md:1-254](file://docs/database/ERD.md#L1-L254)
- [DATABASE_SCHEMA.md:1-292](file://docs/database/DATABASE_SCHEMA.md#L1-L292)
- [DATABASE_DESIGN.md:1-91](file://docs/database/DATABASE_DESIGN.md#L1-L91)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:1-61](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L1-L61)

**Section sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [DATABASE_DESIGN.md:1-91](file://docs/database/DATABASE_DESIGN.md#L1-L91)
- [ERD.md:1-254](file://docs/database/ERD.md#L1-L254)
- [DATABASE_SCHEMA.md:1-292](file://docs/database/DATABASE_SCHEMA.md#L1-L292)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:1-61](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L1-L61)

## Core Components
- Patient and encounter lifecycle: patients and emergency_visits model the long-lived identity and per-visit flow.
- Clinical measurements: vital_signs and symptoms capture time-stamped observations tied to a visit.
- AI triage and decisioning: triage_predictions store model outputs; triage_decisions record clinician confirmation or override.
- Operational flow: queue_entries manage dynamic priority; beds and bed_assignments track resource allocation.
- System observability: notifications and audit_logs provide alerts and immutable change history.

Normalization strategy:
- Entities are normalized to 3NF: patients separated from visits; vital signs and symptoms are child tables linked by visit_id; predictions and decisions are separate tables preserving history without overwriting.
- Referential integrity is enforced via foreign keys and constraints; unique constraints prevent duplicates (e.g., one queue entry per visit).
- JSONB fields store flexible payloads (SHAP features, input snapshots) while core attributes remain typed columns for indexing and filtering.

Data type selection rationale:
- UUID primary keys for distributed-safe identifiers.
- SMALLINT for bounded numeric vitals (HR, RR, BP components, SpO2, pain score).
- DECIMAL for precise temperature and confidence scores.
- TIMESTAMPTZ for all timestamps to avoid timezone drift.
- TEXT for free-form clinical notes; constrained by application schemas where appropriate.

Constraint design and referential integrity:
- CHECK constraints enforce ESI ranges, valid statuses/dispositions, and blood pressure ordering.
- UNIQUE constraints ensure uniqueness of codes and one-to-one operational mappings (e.g., queue_entry.visit_id).
- ON DELETE CASCADE preserves consistency when visits are removed.

Scalability considerations:
- Indexes on high-cardinality and query-critical columns (patient_id, status, arrival_at, visit_id, recorded_at).
- Composite indexes for dashboard and queue queries.
- Partitioning and archival policies are recommended for high-volume tables (vital_signs, symptoms, audit_logs) based on time-based partitions and retention strategies.

Data quality rules and business rule enforcement:
- API schemas validate ranges and relationships (e.g., diastolic < systolic).
- Server-side readiness checks gate AI inference until required vitals are complete and valid.
- Audit logs capture state changes for compliance and traceability.

**Section sources**
- [001_initial_ed_schema.sql:27-173](file://database/migrations/001_initial_ed_schema.sql#L27-L173)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [entities.py:64-274](file://backend/app/models/entities.py#L64-L274)
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [encounter.py (schemas):31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [emergency.py (schemas):141-332](file://backend/app/schemas/emergency.py#L141-L332)
- [DATABASE_SCHEMA.md:47-247](file://docs/database/DATABASE_SCHEMA.md#L47-L247)
- [ERD.md:167-233](file://docs/database/ERD.md#L167-L233)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:11-61](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L11-L61)

## Architecture Overview
The system follows a domain-driven approach centered on the Emergency Visit as the aggregate root. Clinical data (symptoms, vital signs) and operational data (queue entries, bed assignments) attach to the visit. AI predictions and clinician decisions form a parallel lineage that informs queue priority and resource allocation.

```mermaid
erDiagram
PATIENTS ||--o{ EMERGENCY_VISITS : "has"
USERS ||--o{ EMERGENCY_VISITS : "registers"
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "records"
EMERGENCY_VISITS ||--o{ SYMPTOMS : "documents"
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "receives"
EMERGENCY_VISITS ||--o{ TRIAGE_DECISIONS : "decides"
EMERGENCY_VISITS ||--o| QUEUE_ENTRIES : "queued_in"
BEDS ||--o{ BED_ASSIGNMENTS : "hosts"
EMERGENCY_VISITS ||--o{ BED_ASSIGNMENTS : "assigned_to"
USERS ||--o{ NOTIFICATIONS : "receives"
USERS ||--o{ AUDIT_LOGS : "performs"
```

**Diagram sources**
- [ERD.md:9-165](file://docs/database/ERD.md#L9-L165)
- [001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)

**Section sources**
- [ERD.md:1-254](file://docs/database/ERD.md#L1-L254)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)

## Detailed Component Analysis

### Domain Model: Patient Encounters
Encounters represent the ED lifecycle per visit, linking patient demographics to clinical intake, AI triage, queue management, and disposition.

```mermaid
classDiagram
class Patient {
+UUID id
+string patient_code
+string full_name
+int age
+string gender
+string phone
+string chronic_comorbidities
+datetime created_at
}
class EmergencyVisit {
+UUID id
+string visit_code
+UUID patient_id
+UUID registered_by
+text chief_complaint
+datetime arrival_at
+datetime departed_at
+string status
+string disposition
+string transport_mode
+bool is_ready_for_inference
+datetime created_at
+datetime updated_at
}
class VitalSign {
+UUID id
+UUID visit_id
+UUID recorded_by
+int heart_rate
+int respiratory_rate
+int systolic_bp
+int diastolic_bp
+int spo2
+decimal temperature
+int pain_score
+datetime recorded_at
}
class Symptom {
+UUID id
+UUID visit_id
+text symptom_text
+string severity
+datetime recorded_at
}
class TriagePrediction {
+UUID id
+UUID visit_id
+int predicted_esi
+decimal confidence_score
+string model_version
+json shap_features
+datetime predicted_at
}
class QueueEntry {
+UUID id
+UUID visit_id
+decimal priority_score
+int queue_position
+string status
+datetime enqueued_at
+datetime updated_at
}
Patient "1" -- "0..*" EmergencyVisit : "has"
EmergencyVisit "1" -- "0..*" VitalSign : "records"
EmergencyVisit "1" -- "0..*" Symptom : "documents"
EmergencyVisit "1" -- "0..*" TriagePrediction : "receives"
EmergencyVisit "1" -- "0..1" QueueEntry : "queued_in"
```

**Diagram sources**
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

**Section sources**
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [001_initial_ed_schema.sql:27-120](file://database/migrations/001_initial_ed_schema.sql#L27-L120)

### Domain Model: Active Research Schema (Entities)
The active research schema uses a more granular structure with triage_assessments, ai_predictions, clinical_reviews, queue_policies, and extended audit events.

```mermaid
classDiagram
class EdVisit {
+UUID visit_id
+string visit_code
+UUID patient_id
+datetime arrived_at
+datetime departed_at
+string arrival_method
+string status
+string disposition
+UUID created_by
+datetime created_at
+datetime updated_at
}
class TriageAssessment {
+UUID assessment_id
+UUID visit_id
+int assessment_number
+datetime assessed_at
+text chief_complaint
+text symptom_description
+text medical_history
+decimal pain_score
+string consciousness_level
+int initial_esi
+bool ready_for_inference
+UUID recorded_by
+datetime created_at
}
class VitalSign {
+int vital_sign_id
+UUID assessment_id
+datetime measured_at
+decimal temperature_c
+int heart_rate_bpm
+int respiratory_rate_bpm
+decimal spo2_percent
+int systolic_bp_mmhg
+int diastolic_bp_mmhg
+string source
+string validation_status
+UUID recorded_by
}
class AiPrediction {
+UUID prediction_id
+UUID assessment_id
+UUID model_version_id
+string status
+datetime requested_at
+datetime completed_at
+int predicted_esi
+decimal confidence
+json input_snapshot
+json class_probabilities
+json xai_explanation
+int latency_ms
+string error_code
+string error_message
}
class ClinicalReview {
+UUID review_id
+UUID prediction_id
+UUID doctor_id
+string decision
+int final_esi
+string override_reason
+datetime reviewed_at
}
class QueuePolicy {
+UUID policy_id
+string name
+int version
+string formula_description
+decimal esi_weight
+decimal waiting_time_weight
+bool active
+datetime effective_from
}
class QueueEntry {
+UUID queue_entry_id
+UUID visit_id
+UUID policy_id
+int effective_esi
+decimal priority_score
+int waiting_seconds
+string status
+datetime entered_at
+datetime closed_at
+datetime reassessment_due_at
}
EdVisit "1" -- "0..*" TriageAssessment : "has"
TriageAssessment "1" -- "0..*" VitalSign : "measures"
TriageAssessment "1" -- "0..*" AiPrediction : "produces"
AiPrediction "1" -- "0..1" ClinicalReview : "reviewed_by"
EdVisit "1" -- "0..*" QueueEntry : "queued_in"
QueueEntry "0..1" -- "1" QueuePolicy : "uses"
```

**Diagram sources**
- [entities.py:88-204](file://backend/app/models/entities.py#L88-L204)

**Section sources**
- [entities.py:88-204](file://backend/app/models/entities.py#L88-L204)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:11-61](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L11-L61)

### Workflow: Triage Prediction Readiness and Execution
Readiness depends on having at least one complete and valid vital-sign snapshot. The server computes readiness rather than trusting client flags.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant API as "FastAPI Endpoint"
participant Repo as "Repository"
participant DB as "PostgreSQL"
Nurse->>API : POST /triage-assessments
API->>Repo : Create assessment + vital signs
Repo->>DB : Insert assessment & vitals
DB-->>Repo : Success
Repo->>Repo : Compute readiness (complete + valid vitals)
Repo->>DB : Update ready_for_inference
API-->>Nurse : Assessment created
Nurse->>API : POST /ai-predictions
API->>Repo : Validate readiness + non-empty input snapshot
Repo->>DB : Persist AI prediction (status, probabilities, XAI)
DB-->>Repo : Success
API-->>Nurse : Prediction created
```

**Diagram sources**
- [PATIENT_ENCOUNTER_DATA_MODEL.md:36-61](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L36-L61)
- [emergency.py (schemas):191-267](file://backend/app/schemas/emergency.py#L191-L267)

**Section sources**
- [PATIENT_ENCOUNTER_DATA_MODEL.md:36-61](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L36-L61)
- [emergency.py (schemas):191-267](file://backend/app/schemas/emergency.py#L191-L267)

### Algorithm: Dynamic Priority Queue Scoring
Queue scoring combines ESI and waiting time to avoid starvation of lower-acuity patients while prioritizing critical cases.

```mermaid
flowchart TD
Start(["Compute Priority Score"]) --> GetESI["Get Effective ESI"]
GetESI --> GetWait["Get Waiting Seconds"]
GetWait --> ApplyFormula["Apply Policy Formula<br/>priority_score = f(ESI, wait)"]
ApplyFormula --> UpdateEntry["Update queue_entries.priority_score"]
UpdateEntry --> End(["Done"])
```

**Diagram sources**
- [entities.py:180-204](file://backend/app/models/entities.py#L180-L204)
- [DATABASE_DESIGN.md:70-76](file://docs/database/DATABASE_DESIGN.md#L70-L76)

**Section sources**
- [entities.py:180-204](file://backend/app/models/entities.py#L180-L204)
- [DATABASE_DESIGN.md:70-76](file://docs/database/DATABASE_DESIGN.md#L70-L76)

### Data Quality Rules and Validation Constraints
- Blood pressure ordering: diastolic must be less than systolic.
- ESI range: 1–5 enforced at schema and API levels.
- Confidence bounds: 0.0–1.0 for probability-like metrics.
- Required fields: chief complaint, symptom text, timestamps.
- Override reasons: minimum length and presence when overriding AI.
- Input snapshots: required for reproducible AI predictions.

These rules are enforced via:
- Database CHECK constraints and NOT NULL constraints
- Pydantic field validators and model validators
- Server-side readiness logic

**Section sources**
- [001_initial_ed_schema.sql:50-110](file://database/migrations/001_initial_ed_schema.sql#L50-L110)
- [encounter.py (schemas):31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [emergency.py (schemas):141-183](file://backend/app/schemas/emergency.py#L141-L183)
- [emergency.py (schemas):252-299](file://backend/app/schemas/emergency.py#L252-L299)

## Dependency Analysis
The following diagram shows how migration-defined tables relate to ORM models and API schemas, highlighting coupling and cohesion.

```mermaid
graph LR
A["migrations/001_initial_ed_schema.sql"] --> B["models/encounter.py"]
C["migrations/002_patient_encounter_api.sql"] --> B
D["models/entities.py"] --> E["schemas/emergency.py"]
B --> F["schemas/encounter.py"]
G["docs/database/ERD.md"] --> A
H["docs/database/DATABASE_SCHEMA.md"] --> A
I["docs/database/DATABASE_DESIGN.md"] --> A
J["docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md"] --> D
```

**Diagram sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [encounter.py (schemas):1-189](file://backend/app/schemas/encounter.py#L1-L189)
- [emergency.py (schemas):1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [ERD.md:1-254](file://docs/database/ERD.md#L1-L254)
- [DATABASE_SCHEMA.md:1-292](file://docs/database/DATABASE_SCHEMA.md#L1-L292)
- [DATABASE_DESIGN.md:1-91](file://docs/database/DATABASE_DESIGN.md#L1-L91)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:1-61](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L1-L61)

**Section sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [encounter.py (schemas):1-189](file://backend/app/schemas/encounter.py#L1-L189)
- [emergency.py (schemas):1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [ERD.md:1-254](file://docs/database/ERD.md#L1-L254)
- [DATABASE_SCHEMA.md:1-292](file://docs/database/DATABASE_SCHEMA.md#L1-L292)
- [DATABASE_DESIGN.md:1-91](file://docs/database/DATABASE_DESIGN.md#L1-L91)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:1-61](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L1-L61)

## Performance Considerations
- Indexing strategy:
  - Single-column indexes on frequently filtered columns (patient_id, status, arrival_at, visit_id, recorded_at).
  - Composite indexes for dashboard and queue queries (e.g., status + priority_score, visit_id + recorded_at).
- Query optimization:
  - Use views to simplify dashboard reads (e.g., v_ed_dashboard).
  - Prefer indexed lookups for latest predictions and decisions per visit.
- Scalability recommendations:
  - Partition high-volume tables (vital_signs, symptoms, audit_logs) by time (e.g., monthly or weekly) to improve maintenance and query performance.
  - Archive historical data to cold storage after defined retention periods.
  - Monitor index bloat and rebuild as needed under heavy write loads.
- Concurrency:
  - Use transactions around multi-step workflows (assessment creation + vitals + readiness update).
  - Enforce unique constraints to prevent duplicate queue entries and active bed assignments.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and mitigations:
- Incomplete or invalid vital signs:
  - Symptoms: API returns validation errors if ranges are violated or if diastolic >= systolic.
  - Mitigation: Ensure all required vitals are present and valid before triggering AI inference.
- AI readiness not set:
  - Cause: Missing or invalid vital signs; readiness computed server-side.
  - Mitigation: Verify at least one complete and valid vital-sign snapshot exists.
- Duplicate queue entries:
  - Cause: Attempting to enqueue the same visit multiple times.
  - Mitigation: Rely on unique constraint on queue_entry.visit_id; handle conflicts gracefully.
- Bed assignment conflicts:
  - Cause: Multiple active assignments to the same bed or visit.
  - Mitigation: Enforce partial unique indexes for active assignments; release beds properly.
- Timezone inconsistencies:
  - Cause: Using naive timestamps.
  - Mitigation: Always use TIMESTAMPTZ and UTC in application code.

**Section sources**
- [encounter.py (schemas):31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [emergency.py (schemas):141-183](file://backend/app/schemas/emergency.py#L141-L183)
- [001_initial_ed_schema.sql:112-149](file://database/migrations/001_initial_ed_schema.sql#L112-L149)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:36-61](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L36-L61)

## Conclusion
The data model centers on a clear separation between patient identity, encounter lifecycle, clinical measurements, AI triage outputs, and operational resources. Normalization to 3NF ensures data integrity and flexibility, while targeted indexes and constraints optimize performance and enforce business rules. API-level validations complement database constraints to maintain high data quality. For scale, partitioning and archival strategies should be applied to high-volume tables, and robust auditing supports compliance and continuous improvement.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Appendix A: Key Business Rules Summary
- ESI values restricted to 1–5 across predictions and decisions.
- Disposition allowed only for completed visits.
- One active bed assignment per visit and per bed.
- Queue priority dynamically computed using policy weights.
- Audit logs capture all significant actions with before/after states.

**Section sources**
- [001_initial_ed_schema.sql:50-110](file://database/migrations/001_initial_ed_schema.sql#L50-L110)
- [001_initial_ed_schema.sql:112-149](file://database/migrations/001_initial_ed_schema.sql#L112-L149)
- [entities.py:180-204](file://backend/app/models/entities.py#L180-L204)
- [PROJECT_SPEC_FOR_DATABASE.md:338-379](file://PROJECT_SPEC_FOR_DATABASE.md#L338-L379)