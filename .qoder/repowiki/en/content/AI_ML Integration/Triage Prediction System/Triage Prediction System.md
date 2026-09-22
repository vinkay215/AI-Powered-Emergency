# Triage Prediction System

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [entities.py](file://backend/app/models/entities.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
- [encounter.py](file://backend/app/schemas/encounter.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [DATABASE_SCHEMA.md](file://docs/database/DATABASE_SCHEMA.md)
- [triage-schema.ts](file://frontend/src/lib/triage-schema.ts)
- [README.md](file://ai/README.md)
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
This document describes the AI-powered triage prediction system that classifies emergency patients into Emergency Severity Index (ESI) levels 1–5. It explains the end-to-end pipeline from clinical data intake to severity classification output, including feature engineering for vital signs, symptom categorization, and medical history processing. It also documents model versioning, storage, and update patterns in the database schema, as well as integration points with the backend API and frontend intake forms.

## Project Structure
The system is organized into:
- Frontend intake UI that collects patient demographics, chief complaint, symptoms, medical history, and vital signs.
- Backend FastAPI service exposing endpoints to create and update encounters, persist clinical data, and expose readiness flags for inference.
- Database schema defining entities for visits, vital signs, symptoms, predictions, decisions, queue entries, beds, and audit logs.
- AI/ML workspace for preprocessing, training, evaluation, and model artifacts.

```mermaid
graph TB
FE["Frontend Intake<br/>Patient + Vitals + Symptoms"] --> API["FastAPI Endpoints<br/>/encounters"]
API --> SVC["EncounterService<br/>Business Logic"]
SVC --> DB["PostgreSQL<br/>Visits, Vitals, Predictions"]
SVC --> |Readiness flag| API
API --> FE
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [001_initial_ed_schema.sql:37-98](file://database/migrations/001_initial_ed_schema.sql#L37-L98)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [001_initial_ed_schema.sql:37-98](file://database/migrations/001_initial_ed_schema.sql#L37-L98)

## Core Components
- API layer: FastAPI router for encounter creation and updates, with role-based access and validation.
- Service layer: Transactional logic to create/update encounters, persist vital signs and symptoms, and compute inference readiness based on complete vital sign snapshots.
- Data models and schemas: Pydantic contracts for input/output validation; SQLAlchemy ORM mappings for the PostgreSQL schema.
- Database: Schema includes tables for visits, vital signs, symptoms, predictions, decisions, queue entries, beds, and audit logs.
- AI/ML workspace: Preprocessing, training, evaluation, and model artifacts directory structure.

Key responsibilities:
- Validate and normalize intake data (vital signs ranges, blood pressure consistency).
- Persist clinical data with timestamps and user attribution.
- Track whether an encounter is ready for AI inference based on completeness and validity of vital signs.
- Store model versions and predictions with confidence scores and explainability artifacts.

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:26-64](file://backend/app/services/encounter_service.py#L26-L64)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [emergency.py:141-183](file://backend/app/schemas/emergency.py#L141-L183)
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [entities.py:120-166](file://backend/app/models/entities.py#L120-L166)
- [001_initial_ed_schema.sql:67-98](file://database/migrations/001_initial_ed_schema.sql#L67-L98)

## Architecture Overview
The prediction pipeline integrates clinical intake with AI inference readiness and model execution:

```mermaid
sequenceDiagram
participant UI as "Frontend"
participant API as "FastAPI /encounters"
participant SVC as "EncounterService"
participant DB as "PostgreSQL"
participant ML as "AI Model"
UI->>API : POST /encounters {patient, chief_complaint, symptoms, vitals}
API->>SVC : create_patient_encounter(data, nurse_id)
SVC->>DB : Insert Patient, Visit, Symptom(s), VitalSign(s)
SVC->>SVC : Compute is_ready_for_inference
SVC-->>API : EncounterResponse (includes readiness)
API-->>UI : Created encounter + readiness flag
Note over UI,ML : When readiness is true, trigger inference
UI->>API : Request inference for visit
API->>SVC : Prepare features from latest vitals + symptoms + history
SVC->>ML : Run model with validated snapshot
ML-->>SVC : ESI 1-5, confidence, probabilities, XAI
SVC->>DB : Persist AiPrediction (model_version, confidence, xai)
SVC-->>API : Prediction result
API-->>UI : Display predicted ESI + confidence
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [emergency.py:252-283](file://backend/app/schemas/emergency.py#L252-L283)
- [entities.py:136-166](file://backend/app/models/entities.py#L136-L166)

## Detailed Component Analysis

### Feature Engineering and Inference Readiness
- Vital signs analysis: The service normalizes and validates vital sign snapshots, ensuring required fields are present and consistent (e.g., diastolic < systolic). Completeness determines if a snapshot is safe for inference.
- Symptom categorization: Symptoms are stored per encounter; they contribute to feature sets used by the model.
- Medical history processing: Chronic comorbidities and other historical notes are persisted and can be included in model inputs.

```mermaid
flowchart TD
Start(["Vital Signs Input"]) --> Validate["Validate Ranges & BP Consistency"]
Validate --> Complete{"All Required Fields Present?"}
Complete --> |No| MarkIncomplete["Mark Not Ready for Inference"]
Complete --> |Yes| Snapshot["Create Vital Sign Snapshot"]
Snapshot --> Append["Append to Encounter"]
Append --> SetFlag["Set is_ready_for_inference = True"]
MarkIncomplete --> End(["End"])
SetFlag --> End
```

**Diagram sources**
- [encounter_service.py:26-64](file://backend/app/services/encounter_service.py#L26-L64)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [emergency.py:141-183](file://backend/app/schemas/emergency.py#L141-L183)

**Section sources**
- [encounter_service.py:26-64](file://backend/app/services/encounter_service.py#L26-L64)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [emergency.py:141-183](file://backend/app/schemas/emergency.py#L141-L183)

### Machine Learning Algorithms and Model Selection
- Algorithm options: The AI workspace references scikit-learn, XGBoost, LightGBM, CatBoost, and SHAP for explainability.
- Model selection criteria: While specific metrics are not defined in code, best practices include cross-validation, calibration, and interpretability via SHAP.
- Performance optimization techniques: Feature normalization, handling missing values, hyperparameter tuning, and ensemble methods where appropriate.

Note: Actual algorithm implementation resides in the AI workspace; this section summarizes capabilities indicated by dependencies and documentation.

**Section sources**
- [README.md:1-23](file://ai/README.md#L1-L23)

### API Integration Patterns
- Create encounter: POST /encounters accepts patient details, chief complaint, symptoms, and optional vital signs. Returns created encounter with inference readiness.
- Update encounter: PATCH/PUT /encounters/{id} allows adding symptoms, updating chief complaint, chronic comorbidities, and vital signs. Updates readiness flag when new vitals are complete.
- Role-based access: Nurse/admin roles for creation; doctor/nurse/admin for updates.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Router as "/encounters"
participant Service as "EncounterService"
participant DB as "PostgreSQL"
Client->>Router : POST /encounters
Router->>Service : create_patient_encounter(data, nurse_id)
Service->>DB : Insert patient, visit, symptoms, vitals
Service-->>Router : EncounterResponse
Router-->>Client : 201 Created
Client->>Router : PATCH /encounters/{id}
Router->>Service : update_encounter(id, data, user_id)
Service->>DB : Append symptoms/vitals, update readiness
Service-->>Router : EncounterResponse
Router-->>Client : 200 OK
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)

### Prediction Storage, Versioning, and Updates
- Model versions: Stored with metadata including algorithm, dataset, artifact URI, SHA256 checksum, and status (draft/validated/active/retired/failed).
- Predictions: Persisted with assessment linkage, model version, predicted ESI (1–5), confidence score, input snapshot, class probabilities, XAI explanation, latency, and error tracking.
- Legacy schema compatibility: The initial migration defines triage_predictions and triage_decisions tables aligned with early design; newer ORM models map to extended schema with ai_predictions and model_versions.

```mermaid
classDiagram
class ModelVersion {
+UUID model_version_id
+string model_name
+string version
+string algorithm
+string training_dataset
+string dataset_version
+string artifact_uri
+string artifact_sha256
+string status
+datetime activated_at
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
+jsonb input_snapshot
+jsonb class_probabilities
+jsonb xai_explanation
+int latency_ms
+string error_code
+string error_message
}
ModelVersion "1" -- "*" AiPrediction : "produces"
```

**Diagram sources**
- [entities.py:136-166](file://backend/app/models/entities.py#L136-L166)
- [emergency.py:235-283](file://backend/app/schemas/emergency.py#L235-L283)

**Section sources**
- [entities.py:136-166](file://backend/app/models/entities.py#L136-L166)
- [emergency.py:235-283](file://backend/app/schemas/emergency.py#L235-L283)
- [001_initial_ed_schema.sql:88-110](file://database/migrations/001_initial_ed_schema.sql#L88-L110)

### Input Data Formats and Outputs
- Frontend intake schema: Validates patient name, age, gender, arrival time, chief complaint, vital signs (heart rate, respiratory rate, SpO2, systolic/diastolic BP, temperature), pain score, mental status, and medical history.
- Backend encounter schemas: Define strict ranges and constraints for vital signs and encounter updates; ensure data integrity before persistence.
- Prediction outputs: Include predicted ESI level (1–5), confidence score, model version, input snapshot, class probabilities, and XAI explanation.

Examples of expected fields:
- Input: patient demographics, chief complaint, symptom text, vital signs snapshot.
- Output: encounter response with is_ready_for_inference; prediction response with ESI and confidence.

**Section sources**
- [triage-schema.ts:1-25](file://frontend/src/lib/triage-schema.ts#L1-L25)
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [encounter.py:101-124](file://backend/app/schemas/encounter.py#L101-L124)
- [encounter.py:152-161](file://backend/app/schemas/encounter.py#L152-L161)
- [emergency.py:252-283](file://backend/app/schemas/emergency.py#L252-L283)

## Dependency Analysis
The system exhibits clear separation between API, service, and data layers:
- API depends on services for business logic.
- Services depend on SQLAlchemy models and database migrations.
- Schemas enforce input/output contracts across frontend and backend.

```mermaid
graph LR
FE["Frontend Schema<br/>triage-schema.ts"] --> API["FastAPI Endpoints<br/>encounters.py"]
API --> SVC["EncounterService<br/>encounter_service.py"]
SVC --> ORM["SQLAlchemy Models<br/>entities.py"]
ORM --> DB["PostgreSQL Migrations<br/>001_initial_ed_schema.sql"]
API --> SCHEMAS["Pydantic Schemas<br/>encounter.py, emergency.py"]
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [entities.py:120-166](file://backend/app/models/entities.py#L120-L166)
- [001_initial_ed_schema.sql:67-98](file://database/migrations/001_initial_ed_schema.sql#L67-L98)
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [emergency.py:141-183](file://backend/app/schemas/emergency.py#L141-L183)

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [entities.py:120-166](file://backend/app/models/entities.py#L120-L166)
- [001_initial_ed_schema.sql:67-98](file://database/migrations/001_initial_ed_schema.sql#L67-L98)
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [emergency.py:141-183](file://backend/app/schemas/emergency.py#L141-L183)

## Performance Considerations
- Validation at boundaries: Pydantic validators prevent invalid or unsafe vital sign inputs from reaching downstream logic.
- Minimal queries: Service uses eager loading to reduce N+1 queries when returning encounter details.
- Indexes: Database indexes on frequently queried columns (visit status, arrival time, queue priority) improve dashboard and lookup performance.
- Asynchronous inference: Consider decoupling prediction calls from request/response cycles to avoid blocking; store predictions asynchronously and poll or notify clients.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid vital signs: Ensure ranges and BP consistency; validators will reject inconsistent inputs.
- Missing required fields: Complete vital sign snapshots are required for inference readiness; incomplete data will keep readiness false.
- Database errors: Global exception handler returns 503 for temporary unavailability; retry with backoff.
- Model version mismatches: Verify model_version_id and status; only active/validated models should be used for inference.

**Section sources**
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [emergency.py:141-183](file://backend/app/schemas/emergency.py#L141-L183)
- [entities.py:136-166](file://backend/app/models/entities.py#L136-L166)

## Conclusion
The triage prediction system integrates structured clinical intake with robust validation, transactional persistence, and model versioning to deliver ESI classifications with confidence and explainability. The API exposes clear endpoints for creating and updating encounters, while the database schema supports comprehensive tracking of predictions, decisions, and operational state. Future enhancements may include asynchronous inference pipelines, advanced feature engineering, and continuous model evaluation.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Database Schema Reference
- Core tables: emergency_visits, vital_signs, symptoms, triage_predictions, triage_decisions, queue_entries, beds, bed_assignments, notifications, audit_logs.
- Dashboard view: v_ed_dashboard aggregates current ESI, AI ESI, confidence, bed assignment, and queue position for active visits.

**Section sources**
- [001_initial_ed_schema.sql:37-211](file://database/migrations/001_initial_ed_schema.sql#L37-L211)
- [DATABASE_SCHEMA.md:63-292](file://docs/database/DATABASE_SCHEMA.md#L63-L292)