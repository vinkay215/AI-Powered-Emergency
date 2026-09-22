# Data Preprocessing and Feature Engineering

<cite>
**Referenced Files in This Document**
- [ai/README.md](file://ai/README.md)
- [database/migrations/db.sql](file://database/migrations/db.sql)
- [backend/app/schemas/emergency.py](file://backend/app/schemas/emergency.py)
- [backend/app/services/encounter_service.py](file://backend/app/services/encounter_service.py)
- [backend/tests/test_inference_readiness.py](file://backend/tests/test_inference_readiness.py)
- [frontend/src/lib/validations/intake.ts](file://frontend/src/lib/validations/intake.ts)
- [docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md)
- [docs/database/DATABASE_SCHEMA.md](file://docs/database/DATABASE_SCHEMA.md)
- [PROJECT_SPEC_FOR_DATABASE.md](file://PROJECT_SPEC_FOR_DATABASE.md)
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
This document describes the data preprocessing and feature engineering pipeline for emergency department patient data, focusing on:
- Data cleaning workflows (missing values, outlier detection, normalization)
- Feature extraction from clinical variables and vital signs
- Temporal feature engineering from time-series patient data
- Data validation strategies and quality checks to ensure consistency across ML training
- Handling imbalanced datasets, class weighting, and augmentation techniques for rare conditions

The repository provides a production-grade intake and validation layer for vital signs and encounter data, along with database schemas that define the canonical structure for downstream preprocessing and modeling. The AI module outlines where preprocessing scripts and training pipelines should live, enabling a clear separation between data ingestion/validation and model development.

## Project Structure
The project is organized into layers:
- Database schema defines core entities such as patients, emergency visits, vital signs, and predictions.
- Backend services validate and normalize incoming vital sign snapshots before persistence or inference.
- Frontend validations enforce clinically plausible ranges at intake.
- AI module directories are reserved for preprocessing, training, evaluation, and models.

```mermaid
graph TB
subgraph "Data Layer"
DB["PostgreSQL Schema<br/>patients, emergency_visits, vital_signs"]
end
subgraph "Backend Services"
SVC["Encounter Service<br/>snapshot normalization"]
SCH["Schemas<br/>VitalSignCreate + validators"]
end
subgraph "Frontend Intake"
UI["Intake Validation<br/>zod schemas"]
end
subgraph "AI Module"
PRE["preprocessing/<br/>feature engineering"]
TRN["training/<br/>model pipelines"]
E["evaluation/<br/>metrics & XAI"]
M["models/<br/>artifacts"]
end
UI --> SVC
SVC --> DB
SCH --> SVC
PRE --> TRN
TRN --> E
E --> M
```

**Diagram sources**
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)
- [backend/app/schemas/emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [backend/app/services/encounter_service.py:22-47](file://backend/app/services/encounter_service.py#L22-L47)
- [frontend/src/lib/validations/intake.ts:1-43](file://frontend/src/lib/validations/intake.ts#L1-L43)
- [ai/README.md:1-23](file://ai/README.md#L1-L23)

**Section sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)
- [docs/database/DATABASE_SCHEMA.md:47-90](file://docs/database/DATABASE_SCHEMA.md#L47-L90)
- [docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md:1-20](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L1-L20)

## Core Components
- Vital sign intake and validation:
  - Frontend enforces clinically plausible ranges and logical constraints (e.g., diastolic < systolic).
  - Backend schema validates ranges and sets validation_status flags; includes an “AI readiness” check to ensure only valid, complete snapshots proceed to inference.
  - Service normalizes types and rounds numeric fields consistently before storage.
- Database schema:
  - Defines vital_signs with timestamps and per-measurement attributes, enabling temporal analysis and rolling features.
  - Stores triage_predictions with confidence scores and SHAP features for explainability.
- AI module scaffolding:
  - Reserved directories for preprocessing, training, evaluation, and models, with recommended dependencies listed.

**Section sources**
- [frontend/src/lib/validations/intake.ts:1-43](file://frontend/src/lib/validations/intake.ts#L1-L43)
- [backend/app/schemas/emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [backend/app/services/encounter_service.py:22-47](file://backend/app/services/encounter_service.py#L22-L47)
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)
- [ai/README.md:1-23](file://ai/README.md#L1-L23)

## Architecture Overview
End-to-end flow from intake to ML readiness:

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant FE as "Frontend Validation"
participant BE as "Backend Service"
participant SC as "Schema Validators"
participant DB as "Database"
participant AI as "Preprocessing / Training"
Nurse->>FE : Enter vital signs
FE->>FE : Validate ranges & logic
FE-->>Nurse : Errors or success
FE->>BE : Submit snapshot
BE->>SC : Validate + set validation_status
BE->>DB : Persist normalized snapshot
AI->>DB : Query latest valid snapshots
AI->>AI : Build features (temporal, clinical)
AI-->>AI : Train/evaluate models
```

**Diagram sources**
- [frontend/src/lib/validations/intake.ts:1-43](file://frontend/src/lib/validations/intake.ts#L1-L43)
- [backend/app/schemas/emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [backend/app/services/encounter_service.py:22-47](file://backend/app/services/encounter_service.py#L22-L47)
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)

## Detailed Component Analysis

### Data Cleaning Workflow
- Missing values:
  - Use validation_status to mark incomplete or invalid measurements.
  - For inference, require a recent valid snapshot; older invalid records can be ignored or used only for history.
- Outlier detection:
  - Enforce hard bounds via frontend and backend schemas (e.g., heart rate, blood pressure, SpO2, temperature).
  - Flag implausible combinations (e.g., diastolic >= systolic) during validation.
- Normalization:
  - Backend service rounds and casts values to consistent types (integers for counts, decimals for temperature).
  - Ensure consistent units and scales across entries to support stable feature engineering.

```mermaid
flowchart TD
Start(["Incoming Vital Sign"]) --> CheckRanges["Check Clinical Ranges<br/>Frontend + Backend"]
CheckRanges --> Valid{"Valid?"}
Valid -- No --> MarkInvalid["Mark invalid/incomplete<br/>Set validation_status"]
Valid -- Yes --> Normalize["Normalize Types<br/>Round & Cast"]
Normalize --> Persist["Persist to Database"]
MarkInvalid --> Persist
Persist --> End(["Ready for Ingestion"])
```

**Diagram sources**
- [frontend/src/lib/validations/intake.ts:1-43](file://frontend/src/lib/validations/intake.ts#L1-L43)
- [backend/app/schemas/emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [backend/app/services/encounter_service.py:22-47](file://backend/app/services/encounter_service.py#L22-L47)

**Section sources**
- [frontend/src/lib/validations/intake.ts:1-43](file://frontend/src/lib/validations/intake.ts#L1-L43)
- [backend/app/schemas/emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [backend/app/services/encounter_service.py:22-47](file://backend/app/services/encounter_service.py#L22-L47)

### Feature Extraction Methods
- Clinical variables:
  - Demographics and visit metadata (e.g., age, gender, arrival/departure times, chief complaint) derived from encounter tables.
  - Symptoms and severity captured per visit.
- Vital signs processing:
  - Per-measurement fields include heart rate, respiratory rate, systolic/diastolic BP, SpO2, temperature, pain score.
  - Time-stamped entries enable trend analysis and rolling statistics.
- Temporal feature engineering:
  - Rolling means/variances over windows (e.g., last 1h, last 3h).
  - First-difference features to capture trends (e.g., change in HR or BP since baseline).
  - Baseline anchoring using earliest valid measurement per visit.
  - Aggregates like min/max/median across the ED stay for static features.

```mermaid
classDiagram
class Visit {
+id
+visit_code
+patient_id
+arrival_at
+departed_at
+status
+disposition
}
class VitalSign {
+id
+visit_id
+recorded_at
+heart_rate
+respiratory_rate
+systolic_bp
+diastolic_bp
+spo2
+temperature
+pain_score
}
Visit "1" --> "many" VitalSign : "has many measurements"
```

**Diagram sources**
- [docs/database/DATABASE_SCHEMA.md:47-90](file://docs/database/DATABASE_SCHEMA.md#L47-L90)
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)

**Section sources**
- [docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md:1-20](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L1-L20)
- [docs/database/DATABASE_SCHEMA.md:47-90](file://docs/database/DATABASE_SCHEMA.md#L47-L90)
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)

### Data Validation Strategies and Quality Checks
- Frontend validation:
  - Enforces realistic ranges and logical relationships (e.g., diastolic < systolic).
- Backend schema validation:
  - Validates ranges and sets validation_status to track validity.
  - Provides an “AI readiness” property to gate inference on complete, valid snapshots.
- Inference readiness evaluation:
  - Tests demonstrate that invalid or missing key fields prevent readiness, while a later valid snapshot can restore readiness.

```mermaid
sequenceDiagram
participant Test as "Test Suite"
participant Eval as "Inference Readiness"
participant Vitals as "Vital Signs"
Test->>Eval : evaluate(assessment)
Eval->>Vitals : inspect latest snapshot
alt Invalid or missing
Eval-->>Test : ready=False, reasons=[... ]
else Valid and complete
Eval-->>Test : ready=True
end
```

**Diagram sources**
- [backend/tests/test_inference_readiness.py:89-117](file://backend/tests/test_inference_readiness.py#L89-L117)
- [backend/app/schemas/emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)

**Section sources**
- [frontend/src/lib/validations/intake.ts:1-43](file://frontend/src/lib/validations/intake.ts#L1-L43)
- [backend/app/schemas/emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [backend/tests/test_inference_readiness.py:89-117](file://backend/tests/test_inference_readiness.py#L89-L117)

### Transformation Pipelines for ML Consistency
- Standardize units and rounding at ingestion to avoid drift between training and inference.
- Use validation_status to filter out invalid or incomplete rows prior to feature computation.
- Maintain a canonical feature set aligned with model inputs; store derived features alongside raw data for reproducibility.
- Version control preprocessing steps and artifacts; log model versions and SHAP feature mappings for traceability.

[No sources needed since this section provides general guidance]

### Handling Imbalanced Datasets and Class Weighting
- Class imbalance is common in ED outcomes (e.g., high acuity vs low acuity). Recommended strategies:
  - Class weighting in loss functions proportional to inverse class frequency.
  - Resampling techniques (oversampling minority classes, undersampling majority classes) with care to avoid leakage.
  - Threshold tuning based on ROC/PR curves to optimize for precision/recall trade-offs relevant to triage safety.
- Evaluation metrics:
  - Use PR-AUC for imbalanced settings; report sensitivity at fixed specificity thresholds for clinical utility.

[No sources needed since this section provides general guidance]

### Data Augmentation Techniques for Rare Medical Conditions
- Synthetic minority oversampling (SMOTE) for tabular features when appropriate.
- Time-series augmentation:
  - Add small noise to vital sign trajectories.
  - Time warping or window shifting to preserve local patterns.
  - Mixup-style interpolation between similar trajectories for robustness.
- Cautions:
  - Preserve physiological plausibility; avoid generating impossible combinations (e.g., negative SpO2).
  - Validate augmented samples against clinical rules before inclusion.

[No sources needed since this section provides general guidance]

## Dependency Analysis
Key dependencies and their roles:
- Frontend zod schemas depend on clinical range knowledge to guard intake.
- Backend schemas depend on domain constraints and provide validation_status and AI readiness checks.
- Service layer depends on schema outputs to normalize and persist data.
- Database schema defines the canonical structure for all downstream preprocessing and modeling.
- AI module depends on persisted, validated data to build features and train models.

```mermaid
graph LR
FE["Frontend Zod Schemas"] --> BE["Backend Schemas"]
BE --> SVC["Encounter Service"]
SVC --> DB["PostgreSQL"]
DB --> PRE["Preprocessing"]
PRE --> TRN["Training"]
TRN --> E["Evaluation"]
```

**Diagram sources**
- [frontend/src/lib/validations/intake.ts:1-43](file://frontend/src/lib/validations/intake.ts#L1-L43)
- [backend/app/schemas/emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [backend/app/services/encounter_service.py:22-47](file://backend/app/services/encounter_service.py#L22-L47)
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)

**Section sources**
- [frontend/src/lib/validations/intake.ts:1-43](file://frontend/src/lib/validations/intake.ts#L1-L43)
- [backend/app/schemas/emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [backend/app/services/encounter_service.py:22-47](file://backend/app/services/encounter_service.py#L22-L47)
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)

## Performance Considerations
- Batch ingestion:
  - Aggregate multiple vital sign updates into batches to reduce write overhead.
- Indexing:
  - Ensure indexes on visit_id and recorded_at to speed up temporal queries and rolling feature computations.
- Feature caching:
  - Cache computed aggregates (e.g., rolling means) keyed by visit_id and time windows to avoid recomputation.
- Model serving:
  - Gate inference behind AI readiness checks to minimize compute on incomplete data.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid vital signs:
  - Frontend and backend will reject out-of-range or logically inconsistent values; correct inputs and resubmit.
- Incomplete snapshots:
  - If critical fields are missing, inference readiness will fail; collect all required vitals before running models.
- Stale invalid snapshots:
  - A later valid snapshot can restore readiness; ensure timely updates.
- Data drift:
  - Monitor distribution shifts in vital signs and feature distributions; retrain models if necessary.

**Section sources**
- [frontend/src/lib/validations/intake.ts:1-43](file://frontend/src/lib/validations/intake.ts#L1-L43)
- [backend/app/schemas/emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [backend/tests/test_inference_readiness.py:89-117](file://backend/tests/test_inference_readiness.py#L89-L117)

## Conclusion
The system establishes a robust foundation for preprocessing and feature engineering through strict intake validation, consistent normalization, and a well-defined database schema. These components enable reliable temporal feature extraction and safe inference gating. With the AI module scaffolding in place, teams can implement advanced preprocessing, handle class imbalance, and apply augmentation techniques tailored to rare conditions while maintaining clinical plausibility and data integrity.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Data Model Reference
- Patients and emergency visits form the core entities; vital signs are time-stamped per visit.
- Triage predictions store model outputs and explainability artifacts.

**Section sources**
- [docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md:1-20](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L1-L20)
- [docs/database/DATABASE_SCHEMA.md:47-90](file://docs/database/DATABASE_SCHEMA.md#L47-L90)
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)

### AI Module Layout and Dependencies
- Directory structure for data, notebooks, preprocessing, training, evaluation, and models.
- Recommended Python stack for preprocessing and modeling.

**Section sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)

### Clinical Intake Specifications
- Detailed specifications for emergency visits and vital signs, including fields and semantics.

**Section sources**
- [PROJECT_SPEC_FOR_DATABASE.md:160-203](file://PROJECT_SPEC_FOR_DATABASE.md#L160-L203)
- [PROJECT_SPEC_FOR_DATABASE.md:321-337](file://PROJECT_SPEC_FOR_DATABASE.md#L321-L337)