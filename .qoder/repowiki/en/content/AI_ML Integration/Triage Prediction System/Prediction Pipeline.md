# Prediction Pipeline

<cite>
**Referenced Files in This Document**
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [inference_readiness.py](file://backend/app/validators/inference_readiness.py)
- [encounter.py](file://backend/app/models/encounter.py)
- [entities.py](file://backend/app/models/entities.py)
- [encounter.py (schemas)](file://backend/app/schemas/encounter.py)
- [emergency.py (schemas)](file://backend/app/schemas/emergency.py)
- [encounters.py (endpoints)](file://backend/app/api/v1/endpoints/encounters.py)
- [patient-intake-form.tsx](file://frontend/src/components/nurse/patient-intake-form.tsx)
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
This document explains the prediction pipeline that transforms clinical intake data into ESI severity predictions. It covers the end-to-end flow from vital signs collection and symptom capture to validation, feature preparation, and readiness evaluation for AI inference. It also documents how the system validates input completeness using _is_complete, handles missing values, and exposes integration points with the encounter service so downstream components can trigger predictions when data is ready.

## Project Structure
The prediction pipeline spans several layers:
- Frontend intake form captures patient demographics, chief complaint, symptoms, and vital signs.
- Backend API endpoints receive intake payloads and persist them via the encounter service.
- The encounter service enforces business rules, persists models, and computes a readiness flag based on the latest vital signs snapshot.
- Validators define inference readiness rules for triage assessments used by other workflows.
- Data models define the database schema for encounters, vitals, symptoms, and predictions.

```mermaid
graph TB
subgraph "Frontend"
Intake["Patient Intake Form"]
end
subgraph "Backend API"
Endpoints["Encounter Endpoints"]
end
subgraph "Business Logic"
Service["EncounterService"]
Validator["InferenceReadiness"]
end
subgraph "Data Layer"
Models["ORM Models"]
end
Intake --> Endpoints
Endpoints --> Service
Service --> Models
Service --> Validator
```

**Diagram sources**
- [encounters.py (endpoints):17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [inference_readiness.py:23-65](file://backend/app/validators/inference_readiness.py#L23-L65)
- [encounter.py:43-131](file://backend/app/models/encounter.py#L43-L131)

**Section sources**
- [encounters.py (endpoints):17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [inference_readiness.py:23-65](file://backend/app/validators/inference_readiness.py#L23-L65)
- [encounter.py:43-131](file://backend/app/models/encounter.py#L43-L131)

## Core Components
- EncounterService: Creates and updates emergency visits, persists vital signs snapshots, and sets is_ready_for_inference based on completeness checks.
- InferenceReadiness: Validates whether a triage assessment has complete and valid vital signs suitable for inference.
- Schemas: Define strict input contracts for vital signs and encounter data, including range validations and blood pressure consistency checks.
- ORM Models: Persist encounters, vitals, symptoms, and predictions; expose relationships and computed properties.

Key responsibilities:
- Validate inputs at the schema layer.
- Normalize and snapshot vital signs while preserving history.
- Compute readiness flags deterministically from stored data.
- Provide a stable interface for downstream prediction triggers.

**Section sources**
- [encounter_service.py:26-64](file://backend/app/services/encounter_service.py#L26-L64)
- [inference_readiness.py:13-65](file://backend/app/validators/inference_readiness.py#L13-L65)
- [encounter.py (schemas):31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [emergency.py (schemas):141-217](file://backend/app/schemas/emergency.py#L141-L217)
- [encounter.py:43-131](file://backend/app/models/encounter.py#L43-L131)

## Architecture Overview
The pipeline integrates intake UI, backend endpoints, service logic, validators, and persistence. Readiness is derived server-side from the latest vital signs snapshot. Downstream systems can poll or be notified when is_ready_for_inference becomes true to run ML inference and store results.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant API as "Encounter Endpoints"
participant SVC as "EncounterService"
participant DB as "Database Models"
participant VAL as "InferenceReadiness"
Nurse->>API : POST /encounters (intake + vitals)
API->>SVC : create_patient_encounter(data)
SVC->>DB : Create Patient, Visit, Symptoms, Vitals
SVC->>SVC : _snapshot_values(vitals)
SVC->>SVC : _is_complete(latest_vital)
SVC-->>API : EncounterResponse {is_ready_for_inference}
Note over SVC,VAL : Other flows may call evaluate_inference_readiness<br/>for triage assessments
```

**Diagram sources**
- [encounters.py (endpoints):17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [inference_readiness.py:35-65](file://backend/app/validators/inference_readiness.py#L35-L65)

## Detailed Component Analysis

### EncounterService and Readiness Flag
- On creation or update, the service builds a vital signs snapshot, normalizes units, and appends it to the visit’s history.
- After each write, it recomputes is_ready_for_inference using _is_complete on the latest vital sign record.
- If any required vital field is null, readiness remains false until all are present.

```mermaid
flowchart TD
Start(["Update/Create Encounter"]) --> Snapshot["_snapshot_values(vitals, previous)"]
Snapshot --> Persist["Persist VitalSign row"]
Persist --> Latest{"Latest Vital Sign Exists?"}
Latest -- No --> SetFalse["Set is_ready_for_inference = False"]
Latest -- Yes --> CheckComplete["_is_complete(latest)"]
CheckComplete --> Complete{"All Required Fields Present?"}
Complete -- No --> SetFalse
Complete -- Yes --> SetTrue["Set is_ready_for_inference = True"]
SetFalse --> End(["Return Encounter"])
SetTrue --> End
```

**Diagram sources**
- [encounter_service.py:26-64](file://backend/app/services/encounter_service.py#L26-L64)
- [encounter_service.py:162-206](file://backend/app/services/encounter_service.py#L162-L206)

**Section sources**
- [encounter_service.py:26-64](file://backend/app/services/encounter_service.py#L26-L64)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter_service.py:162-206](file://backend/app/services/encounter_service.py#L162-L206)

### Input Validation Rules and Missing Value Handling
- Schema-level constraints enforce ranges for heart rate, blood pressures, respiratory rate, SpO2, temperature, and pain scale.
- Blood pressure consistency is enforced: diastolic must be less than systolic.
- Partial vital signs are allowed during intake; missing fields remain null until filled.
- Readiness requires all seven vital fields to be non-null and consistent.

```mermaid
flowchart TD
A["VitalSignsInput received"] --> B["Validate ranges"]
B --> C{"BP consistent?"}
C -- No --> E["Reject request"]
C -- Yes --> D{"All fields present?"}
D -- No --> F["Accept partial snapshot<br/>is_ready_for_inference = False"]
D -- Yes --> G["Accept full snapshot<br/>is_ready_for_inference = True"]
```

**Diagram sources**
- [encounter.py (schemas):31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [encounter_service.py:50-64](file://backend/app/services/encounter_service.py#L50-L64)

**Section sources**
- [encounter.py (schemas):31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [encounter_service.py:50-64](file://backend/app/services/encounter_service.py#L50-L64)

### Triage Assessment Readiness (Alternative Workflow)
For triage assessment workflows, readiness is evaluated against the latest vital sign snapshot and required fields. Invalid or incomplete validation statuses block inference.

```mermaid
flowchart TD
Start(["Assessment"]) --> Latest["Select latest VitalSignCreate"]
Latest --> Status{"validation_status == 'valid'?"}
Status -- No --> Reasons["Collect reasons:<br/>invalid/incomplete"]
Status -- Yes --> Fields["Check required fields:<br/>temperature, HR, RR, SpO2, SBP, DBP"]
Fields --> AnyMissing{"Any missing?"}
AnyMissing -- Yes --> Reasons
AnyMissing -- No --> Ready["ready = True"]
Reasons --> End(["ready = False, reasons"])
Ready --> End
```

**Diagram sources**
- [inference_readiness.py:29-65](file://backend/app/validators/inference_readiness.py#L29-L65)
- [emergency.py (schemas):141-183](file://backend/app/schemas/emergency.py#L141-L183)

**Section sources**
- [inference_readiness.py:29-65](file://backend/app/validators/inference_readiness.py#L29-L65)
- [emergency.py (schemas):141-183](file://backend/app/schemas/emergency.py#L141-L183)

### Data Models and Relationships
The models define the entities involved in the pipeline and their relationships.

```mermaid
erDiagram
PATIENTS {
uuid id PK
string patient_code UK
string full_name
int age
string gender
string phone
text chronic_comorbidities
timestamp created_at
}
EMERGENCY_VISITS {
uuid id PK
string visit_code UK
uuid patient_id FK
uuid registered_by
text chief_complaint
datetime arrival_at
datetime departed_at
string status
string disposition
string transport_mode
boolean is_ready_for_inference
timestamp created_at
timestamp updated_at
}
VITAL_SIGNS {
uuid id PK
uuid visit_id FK
uuid recorded_by
int heart_rate
int respiratory_rate
int systolic_bp
int diastolic_bp
int spo2
decimal temperature
int pain_score
datetime recorded_at
}
SYMPTOMS {
uuid id PK
uuid visit_id FK
string symptom_text
string severity
datetime recorded_at
}
TRIAGE_PREDICTIONS {
uuid id PK
uuid visit_id FK
int predicted_esi
decimal confidence_score
string model_version
json shap_features
datetime predicted_at
}
PATIENTS ||--o{ EMERGENCY_VISITS : "has many"
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "has many"
EMERGENCY_VISITS ||--o{ SYMPTOMS : "has many"
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "has many"
```

**Diagram sources**
- [encounter.py:20-131](file://backend/app/models/encounter.py#L20-L131)

**Section sources**
- [encounter.py:20-131](file://backend/app/models/encounter.py#L20-L131)

### Integration Points and Prediction Triggers
- Encounters API: Exposes endpoints to create and update encounters, returning the current is_ready_for_inference state.
- Readiness-based triggering: Downstream consumers should check is_ready_for_inference on the encounter or use the triage assessment readiness function to decide when to invoke ML inference.
- Persistence of predictions: When inference runs, results are stored in the predictions table with model versioning and optional SHAP features.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Encounter Endpoints"
participant SVC as "EncounterService"
participant DB as "Models"
participant ML as "ML Inference"
Client->>API : GET /encounters/{id}
API->>SVC : get_encounter_by_id(id)
SVC->>DB : Load encounter + vitals + predictions
DB-->>SVC : Encounter object
SVC-->>API : EncounterResponse
API-->>Client : {is_ready_for_inference, vital_signs, predictions}
alt Ready for inference
Client->>ML : Run inference with latest vitals
ML-->>Client : {predicted_esi, confidence, shap_features}
Client->>API : Store prediction (via appropriate endpoint)
else Not ready
Client->>Client : Prompt to collect missing vitals
end
```

**Diagram sources**
- [encounters.py (endpoints):33-43](file://backend/app/api/v1/endpoints/encounters.py#L33-L43)
- [encounter_service.py:152-160](file://backend/app/services/encounter_service.py#L152-L160)
- [encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)

**Section sources**
- [encounters.py (endpoints):33-43](file://backend/app/api/v1/endpoints/encounters.py#L33-L43)
- [encounter_service.py:152-160](file://backend/app/services/encounter_service.py#L152-L160)
- [encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)

### Example Input Structures and Validation Rules
- EncounterCreate includes patient details, chief complaint, symptom text, and optional vital signs.
- VitalSignsInput allows partial entries; completeness determines readiness.
- Range and relationship constraints ensure clinically plausible values.

Example references:
- EncounterCreate structure and validators: [encounter.py (schemas):101-111](file://backend/app/schemas/encounter.py#L101-L111)
- VitalSignsInput and completeness method: [encounter.py (schemas):51-74](file://backend/app/schemas/encounter.py#L51-L74)
- Blood pressure validator: [encounter.py (schemas):42-48](file://backend/app/schemas/encounter.py#L42-L48)

**Section sources**
- [encounter.py (schemas):42-74](file://backend/app/schemas/encounter.py#L42-L74)
- [encounter.py (schemas):101-111](file://backend/app/schemas/encounter.py#L101-L111)

### Frontend Integration
The nurse intake form submits patient data and displays success messages and predictions if returned by the backend. It supports error handling and resets state after submission.

**Section sources**
- [patient-intake-form.tsx:43-85](file://frontend/src/components/nurse/patient-intake-form.tsx#L43-L85)

## Dependency Analysis
- Endpoints depend on EncounterService for transactional logic.
- EncounterService depends on ORM models for persistence and uses internal helpers for normalization and completeness checks.
- InferenceReadiness provides an independent readiness evaluation for triage assessments.
- Schemas provide strict contracts consumed by both endpoints and services.

```mermaid
graph LR
Endpoints["Encounter Endpoints"] --> Service["EncounterService"]
Service --> Models["ORM Models"]
Service --> Helpers["_snapshot_values, _is_complete"]
Endpoints --> Schemas["Encounter Schemas"]
Service --> Schemas
Validator["InferenceReadiness"] --> Schemas
```

**Diagram sources**
- [encounters.py (endpoints):17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [inference_readiness.py:23-65](file://backend/app/validators/inference_readiness.py#L23-L65)
- [encounter.py (schemas):31-111](file://backend/app/schemas/encounter.py#L31-L111)

**Section sources**
- [encounters.py (endpoints):17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [inference_readiness.py:23-65](file://backend/app/validators/inference_readiness.py#L23-L65)
- [encounter.py (schemas):31-111](file://backend/app/schemas/encounter.py#L31-L111)

## Performance Considerations
- Minimal overhead: Readiness checks operate on the latest vital sign snapshot only.
- Batch operations: Creating multiple records within a single transaction reduces round trips.
- Indexing: Visit codes, arrival timestamps, and status columns are indexed to support efficient queries.
- Avoid redundant reads: Return the full encounter with eager-loaded relations to minimize N+1 queries.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing vital signs: Ensure all seven vital fields are provided before inference readiness becomes true.
- Blood pressure inconsistency: Diastolic must be less than systolic; correct input values.
- Validation errors: Check schema constraints for ranges and required fields.
- Database errors: Encapsulated exceptions return standardized HTTP errors; inspect logs for stack traces.

**Section sources**
- [encounter_service.py:144-150](file://backend/app/services/encounter_service.py#L144-L150)
- [encounter_service.py:207-213](file://backend/app/services/encounter_service.py#L207-L213)
- [encounter.py (schemas):42-74](file://backend/app/schemas/encounter.py#L42-L74)

## Conclusion
The prediction pipeline ensures robust, validated intake data before enabling AI-driven ESI predictions. Readiness is computed deterministically from the latest vital signs snapshot, preventing premature inference. The design separates concerns across endpoints, service logic, validators, and schemas, making it straightforward to integrate downstream ML components and maintain clinical safety through explicit validation and auditability.