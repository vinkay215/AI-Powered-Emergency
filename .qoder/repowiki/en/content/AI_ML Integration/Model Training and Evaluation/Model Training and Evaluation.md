# Model Training and Evaluation

<cite>
**Referenced Files in This Document**
- [ai/README.md](file://ai/README.md)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/api/v1/endpoints/encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [backend/app/models/encounter.py](file://backend/app/models/encounter.py)
- [database/migrations/db.sql](file://database/migrations/db.sql)
- [database/migrations/001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [docs/database/DATABASE_SCHEMA.md](file://docs/database/DATABASE_SCHEMA.md)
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
This document describes the machine learning model training and evaluation framework for Emergency Department triage prediction (ESI). It covers data preparation, feature extraction, training workflows, hyperparameter tuning, evaluation metrics (accuracy, precision, recall, F1), cross-validation strategies, train/test splits, baseline comparisons, dataset quality validation, handling class imbalance, retraining schedules, performance monitoring, and drift detection. The backend provides the runtime integration points where predictions are stored and served to clinical workflows.

## Project Structure
The AI/ML components are organized under ai with clear separation of concerns:
- data: raw and processed datasets
- preprocessing: feature engineering scripts
- training: training pipelines (e.g., scikit-learn, XGBoost, LightGBM, CatBoost)
- evaluation: metrics, comparison, SHAP/XAI
- models: serialized artifacts (.joblib, etc.)
- notebooks: exploratory analysis

The backend exposes REST endpoints that integrate with the ML pipeline via services and persist predictions into the database.

```mermaid
graph TB
subgraph "AI/ML"
A["data/"]
B["preprocessing/"]
C["training/"]
D["evaluation/"]
E["models/"]
N["notebooks/"]
end
subgraph "Backend API"
M["FastAPI App<br/>main.py"]
R["Encounters Endpoints<br/>endpoints/encounters.py"]
end
subgraph "Database"
DB["PostgreSQL<br/>migrations/db.sql"]
end
A --> B --> C --> D --> E
M --> R
R --> DB
D --> DB
```

**Diagram sources**
- [ai/README.md:5-14](file://ai/README.md#L5-L14)
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)
- [backend/app/api/v1/endpoints/encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)

**Section sources**
- [ai/README.md:5-14](file://ai/README.md#L5-L14)
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)

## Core Components
- Data layer: Raw and processed datasets used for feature engineering and modeling.
- Preprocessing: Feature engineering scripts transforming raw ED encounter data into model-ready features.
- Training: Pipelines implementing classifiers (e.g., XGBoost, LightGBM, CatBoost) with hyperparameter search and cross-validation.
- Evaluation: Metrics computation (accuracy, precision, recall, F1), baseline comparisons, and explainability (SHAP).
- Models: Serialized artifacts persisted for deployment and versioning.
- Backend integration: FastAPI endpoints orchestrate inference readiness checks and store predictions.

Key entities relevant to ML:
- EmergencyVisit: represents an ED encounter; includes a flag indicating readiness for inference.
- VitalSigns: time-series vital measurements used as features.
- TriagePrediction: stores predicted ESI, confidence, model version, and SHAP explanations.

**Section sources**
- [backend/app/models/encounter.py:43-74](file://backend/app/models/encounter.py#L43-L74)
- [backend/app/models/encounter.py:85-105](file://backend/app/models/encounter.py#L85-L105)
- [backend/app/models/encounter.py:119-130](file://backend/app/models/encounter.py#L119-L130)
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)
- [docs/database/DATABASE_SCHEMA.md:140-151](file://docs/database/DATABASE_SCHEMA.md#L140-L151)

## Architecture Overview
The ML lifecycle integrates with the backend through a predictable flow:
- Inference readiness is determined per encounter using available vitals and symptoms.
- When ready, the backend triggers model inference (via services or external ML service).
- Predictions (ESI, confidence, model version, SHAP features) are persisted.
- Frontend displays predictions and explanations to clinicians.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "FastAPI App"
participant EP as "Encounters Endpoint"
participant SVC as "Encounter Service"
participant ML as "ML Pipeline"
participant DB as "PostgreSQL"
Client->>API : POST /encounters
API->>EP : Route request
EP->>SVC : create_patient_encounter(data)
SVC->>DB : Insert encounter + vitals/symptoms
SVC->>SVC : Check is_ready_for_inference
alt Ready
SVC->>ML : Run inference (features -> ESI, confidence, SHAP)
ML-->>SVC : Prediction result
SVC->>DB : Persist triage_predictions
else Not Ready
SVC-->>EP : Return created encounter
end
EP-->>Client : EncounterResponse
```

**Diagram sources**
- [backend/app/api/v1/endpoints/encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [backend/app/models/encounter.py:43-74](file://backend/app/models/encounter.py#L43-L74)
- [backend/app/models/encounter.py:119-130](file://backend/app/models/encounter.py#L119-L130)
- [database/migrations/db.sql:88-96](file://database/migrations/db.sql#L88-L96)

## Detailed Component Analysis

### Data Preparation and Quality Validation
- Source data: emergency visits, vital signs, symptoms.
- Quality checks:
  - Completeness: required fields present (e.g., arrival_at, vitals).
  - Consistency: ranges for vitals (e.g., heart rate, SpO2), valid ESI range (1–5).
  - Temporal ordering: recorded_at timestamps increasing per visit.
  - Missingness strategy: imputation rules or exclusion criteria documented in preprocessing.
- Output: cleaned, normalized features suitable for modeling.

**Section sources**
- [backend/app/models/encounter.py:43-74](file://backend/app/models/encounter.py#L43-L74)
- [backend/app/models/encounter.py:85-105](file://backend/app/models/encounter.py#L85-L105)
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)

### Feature Extraction
- Features derived from:
  - Demographics (age, gender)
  - Vitals (heart_rate, respiratory_rate, systolic/diastolic BP, spo2, temperature, pain_score)
  - Symptoms (text severity or encoded categories)
  - Temporal signals (time since arrival, latest vs. rolling averages)
- Engineering steps:
  - Scaling/normalization
  - Encoding categorical variables
  - Handling missing values consistently across train/validation/test
  - Time-based feature aggregation (e.g., last N vitals)

[No sources needed since this section explains general feature engineering practices]

### Model Training Workflows
- Algorithms: tree-based ensembles (XGBoost, LightGBM, CatBoost) and classical baselines (logistic regression, random forest).
- Cross-validation: stratified k-fold to preserve class distribution.
- Train/validation/test split: temporal or patient-level split to avoid leakage.
- Hyperparameter tuning: grid/random search or Bayesian optimization with nested CV.
- Class imbalance: class weights, resampling (SMOTE/undersampling), threshold tuning.
- Artifacts: serialized models saved under models/.

**Section sources**
- [ai/README.md:11-14](file://ai/README.md#L11-L14)

### Evaluation Metrics and Baselines
- Metrics:
  - Accuracy, Precision, Recall, F1-score (macro and weighted)
  - Calibration (reliability plots)
  - Confusion matrix and ROC-AUC (if applicable)
- Baselines:
  - Rule-based triage heuristics
  - Simple logistic regression
- Comparison:
  - Statistical tests (e.g., DeLong for AUC)
  - Confidence intervals via bootstrapping

[No sources needed since this section outlines standard evaluation practices]

### Cross-Validation and Train/Test Split Methodologies
- Stratified k-fold CV aligned with ESI classes.
- Patient-wise splitting to prevent data leakage across folds.
- Temporal holdout set for realistic performance estimation.

[No sources needed since this section outlines standard methodology]

### Handling Imbalanced Classes
- Techniques:
  - Class weighting in loss functions
  - Resampling strategies (oversample minority, undersample majority)
  - Threshold moving based on PR curves
  - Cost-sensitive learning

[No sources needed since this section outlines standard techniques]

### Dataset Preparation Guidelines
- Ensure consistent schema alignment with database tables (emergency_visits, vital_signs, symptoms).
- Validate constraints (e.g., ESI 1–5) and types.
- Maintain auditability by recording data versions and preprocessing steps.

**Section sources**
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)
- [docs/database/DATABASE_SCHEMA.md:140-151](file://docs/database/DATABASE_SCHEMA.md#L140-L151)

### Model Retraining Schedules
- Scheduled retraining cadence:
  - Weekly or monthly refresh with new encounters
  - Triggered by data volume thresholds or performance drops
- Versioning:
  - Track model_version in predictions
  - Archive previous models for rollback

**Section sources**
- [backend/app/models/encounter.py:119-130](file://backend/app/models/encounter.py#L119-L130)
- [database/migrations/db.sql:88-96](file://database/migrations/db.sql#L88-L96)

### Performance Monitoring and Drift Detection
- Monitoring:
  - Track prediction distributions over time
  - Alert on significant shifts in ESI distribution or confidence scores
- Drift detection:
  - Feature drift (PSI/KS tests)
  - Label drift (when ground truth becomes available)
- Feedback loop:
  - Capture clinician overrides to measure real-world effectiveness

**Section sources**
- [PROJECT_SPEC_FOR_DATABASE.md:37-47](file://PROJECT_SPEC_FOR_DATABASE.md#L37-L47)

### Backend Integration Points
- Inference readiness flag controls when to run predictions.
- Encounters endpoint orchestrates creation/update flows and can trigger inference.
- Predictions persisted with model_version and SHAP features for explainability.

```mermaid
flowchart TD
Start(["Encounter Created"]) --> CheckReady{"is_ready_for_inference?"}
CheckReady --> |Yes| Infer["Run ML Inference"]
CheckReady --> |No| Skip["Return without prediction"]
Infer --> Persist["Persist triage_predictions"]
Persist --> Done(["Done"])
Skip --> Done
```

**Diagram sources**
- [backend/app/models/encounter.py:43-74](file://backend/app/models/encounter.py#L43-L74)
- [backend/app/api/v1/endpoints/encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [backend/app/models/encounter.py:119-130](file://backend/app/models/encounter.py#L119-L130)

## Dependency Analysis
- The FastAPI app wires routers and middleware, exposing health and v1 endpoints.
- Encounters endpoints depend on services and database sessions.
- Database schema defines core tables used by both backend and ML pipelines.

```mermaid
graph LR
Main["FastAPI App<br/>main.py"] --> Router["v1 Router"]
Router --> Encounters["Encounters Endpoints"]
Encounters --> DB["PostgreSQL<br/>db.sql"]
Encounters --> ModelsORM["ORM Models<br/>encounter.py"]
```

**Diagram sources**
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)
- [backend/app/api/v1/endpoints/encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [backend/app/models/encounter.py:43-74](file://backend/app/models/encounter.py#L43-L74)
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)

**Section sources**
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)
- [backend/app/api/v1/endpoints/encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [backend/app/models/encounter.py:43-74](file://backend/app/models/encounter.py#L43-L74)
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)

## Performance Considerations
- Use efficient feature pipelines (vectorized operations, minimal object conversions).
- Prefer tree-based models for tabular ED data; tune depth and regularization to control overfitting.
- Cache frequent computations (e.g., scaling parameters) and reuse across folds.
- Optimize I/O by reading only necessary columns and batching writes for predictions.
- Monitor latency and throughput during inference; consider async processing for non-blocking calls.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Inference not triggered: verify is_ready_for_inference logic and presence of required vitals/symptoms.
- Missing predictions: ensure triage_predictions table exists and schema matches ORM definitions.
- Data integrity errors: validate constraints (e.g., ESI range) and timestamp ordering.
- API errors: check exception handlers for resource not found, conflicts, invalid state, and database errors.

**Section sources**
- [backend/app/models/encounter.py:43-74](file://backend/app/models/encounter.py#L43-L74)
- [backend/app/models/encounter.py:119-130](file://backend/app/models/encounter.py#L119-L130)
- [database/migrations/db.sql:88-96](file://database/migrations/db.sql#L88-L96)
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)

## Conclusion
The framework provides a robust foundation for building, evaluating, and deploying ML models for ED triage prediction. With clear data schemas, structured training and evaluation processes, and backend integration points, it supports continuous improvement through scheduled retraining, monitoring, and drift detection. Clinicians benefit from interpretable predictions via SHAP, while operational reliability is ensured through comprehensive error handling and database constraints.

## Appendices

### Key Entities and Relationships
```mermaid
erDiagram
EMERGENCY_VISITS {
uuid id PK
uuid patient_id FK
datetime arrival_at
boolean is_ready_for_inference
}
VITAL_SIGNS {
uuid id PK
uuid visit_id FK
smallint heart_rate
smallint respiratory_rate
smallint systolic_bp
smallint diastolic_bp
smallint spo2
decimal temperature
smallint pain_score
datetime recorded_at
}
TRIAGE_PREDICTIONS {
uuid id PK
uuid visit_id FK
smallint predicted_esi
decimal confidence_score
varchar model_version
jsonb shap_features
datetime predicted_at
}
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "has many"
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "has many"
```

**Diagram sources**
- [database/migrations/db.sql:67-98](file://database/migrations/db.sql#L67-L98)
- [docs/database/DATABASE_SCHEMA.md:140-151](file://docs/database/DATABASE_SCHEMA.md#L140-L151)