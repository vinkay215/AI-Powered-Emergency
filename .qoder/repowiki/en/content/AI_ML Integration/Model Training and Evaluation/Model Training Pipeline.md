# Model Training Pipeline

<cite>
**Referenced Files in This Document**
- [ai/README.md](file://ai/README.md)
- [backend/app/api/v1/endpoints/encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [backend/app/services/encounter_service.py](file://backend/app/services/encounter_service.py)
- [backend/app/models/encounter.py](file://backend/app/models/encounter.py)
- [backend/app/schemas/encounter.py](file://backend/app/schemas/encounter.py)
- [backend/app/validators/inference_readiness.py](file://backend/app/validators/inference_readiness.py)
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
This document describes the model training pipeline and workflows for Emergency Severity Index (ESI) prediction within the AI-Powered Emergency system. It explains how training data is prepared, how models are trained and evaluated, and how predictions are integrated into the backend API for serving. It also covers experiment tracking, model versioning, reproducibility, performance monitoring during training, early stopping strategies, and deployment considerations for both classification and regression tasks used in triage prediction.

The repository provides a clear separation between AI artifacts (data, preprocessing, training, evaluation, models) and the production backend that serves encounters and stores predictions. The backend enforces inference readiness based on clinical data completeness and persists model versions alongside predictions to ensure traceability.

## Project Structure
The AI-related code and assets are organized under ai/, while the production API and persistence layer live under backend/. The key directories and their roles:
- ai/data: Raw and processed datasets for ESI prediction
- ai/notebooks: Exploratory analysis and prototyping
- ai/preprocessing: Feature engineering scripts
- ai/training: Training pipelines (e.g., scikit-learn, XGBoost, LightGBM, CatBoost)
- ai/evaluation: Metrics, model comparison, SHAP/XAI
- ai/models: Serialized model artifacts (e.g., .joblib)
- backend/app: FastAPI application with endpoints, services, schemas, models, and validators

```mermaid
graph TB
subgraph "AI"
A_data["ai/data"]
A_prep["ai/preprocessing"]
A_train["ai/training"]
A_eval["ai/evaluation"]
A_models["ai/models"]
end
subgraph "Backend"
B_api["backend/app/api"]
B_svc["backend/app/services"]
B_sch["backend/app/schemas"]
B_mod["backend/app/models"]
B_val["backend/app/validators"]
end
A_data --> A_prep --> A_train --> A_eval --> A_models
A_models --> B_api
B_api --> B_svc --> B_mod
B_svc --> B_sch
B_svc --> B_val
```

**Diagram sources**
- [ai/README.md:5-14](file://ai/README.md#L5-L14)
- [backend/app/api/v1/endpoints/encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [backend/app/services/encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)
- [backend/app/models/encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [backend/app/schemas/encounter.py:1-189](file://backend/app/schemas/encounter.py#L1-L189)
- [backend/app/validators/inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)

**Section sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)

## Core Components
- Inference readiness validation: Ensures required vital signs and chief complaint are present and valid before allowing AI inference.
- Encounter service: Manages creation and updates of emergency visits, tracks whether an encounter is ready for inference, and records audit logs.
- Data models: Define patients, emergency visits, vital signs, symptoms, triage predictions, queue entries, and audit logs.
- Schemas: Validate input payloads and define response structures, including fields for predicted ESI, confidence, model version, and SHAP features.
- Endpoints: Expose REST APIs to create, retrieve, and update encounters.

Key responsibilities:
- Enforce data completeness for inference via schemas and validators.
- Persist model version and explainability metadata with each prediction.
- Maintain audit trails for all changes to encounters.

**Section sources**
- [backend/app/validators/inference_readiness.py:13-65](file://backend/app/validators/inference_readiness.py#L13-L65)
- [backend/app/services/encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [backend/app/models/encounter.py:43-131](file://backend/app/models/encounter.py#L43-L131)
- [backend/app/schemas/encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [backend/app/api/v1/endpoints/encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)

## Architecture Overview
The training-to-serving flow connects AI artifacts with the backend API:
- Training pipelines produce serialized models stored under ai/models.
- Backend endpoints accept encounter data, validate it, and persist it.
- When an encounter has complete vital signs, it is marked ready for inference.
- Predictions (including model version and SHAP features) are persisted and returned via responses.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Encounters Endpoint"
participant Service as "EncounterService"
participant DB as "Database Models"
participant Validator as "InferenceReadiness"
participant AI as "Model Artifacts"
Client->>API : POST /encounters
API->>Service : create_patient_encounter(data)
Service->>Validator : evaluate_inference_readiness(assessment)
alt Ready for inference
Service->>DB : Save encounter + vitals + audit log
Service->>AI : Load model by version and predict
AI-->>Service : {predicted_esi, confidence, shap_features}
Service->>DB : Persist TriagePrediction(model_version, ...)
Service-->>API : EncounterResponse
API-->>Client : 201 Created + Response
else Not ready
Service->>DB : Save encounter + vitals + audit log
Service-->>API : EncounterResponse (is_ready_for_inference=false)
API-->>Client : 201 Created + Response
end
```

**Diagram sources**
- [backend/app/api/v1/endpoints/encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [backend/app/services/encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [backend/app/validators/inference_readiness.py:35-65](file://backend/app/validators/inference_readiness.py#L35-L65)
- [backend/app/models/encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)

## Detailed Component Analysis

### Inference Readiness Validation
The system determines whether an assessment contains sufficient data for safe AI inference. It checks:
- Chief complaint presence
- Latest vital signs availability and validity
- Presence of required vital sign fields

```mermaid
flowchart TD
Start(["Assessment Input"]) --> CheckCC["Check chief_complaint"]
CheckCC --> CCOK{"Chief complaint present?"}
CCOK --> |No| ReasonsCC["Add reason: chief_complaint_missing"]
CCOK --> |Yes| GetVitals["Get latest vital_signs"]
GetVitals --> VitalsOK{"Vital signs present?"}
VitalsOK --> |No| ReasonsVS["Add reason: vital_signs_missing"]
VitalsOK --> |Yes| CheckFields["Check required vital fields"]
CheckFields --> Missing{"Any missing fields?"}
Missing --> |Yes| ReasonsField["Add reasons: field_missing"]
Missing --> |No| Ready["Ready = true"]
ReasonsCC --> End(["Return InferenceReadiness"])
ReasonsVS --> End
ReasonsField --> End
Ready --> End
```

**Diagram sources**
- [backend/app/validators/inference_readiness.py:35-65](file://backend/app/validators/inference_readiness.py#L35-L65)

**Section sources**
- [backend/app/validators/inference_readiness.py:13-65](file://backend/app/validators/inference_readiness.py#L13-L65)

### Encounter Service and Data Flow
The service handles creating and updating encounters, computing inference readiness from the latest vital signs snapshot, and recording audit logs. It ensures:
- Patient record creation or update
- Encounter creation with status and timestamps
- Vital signs snapshots with normalization and rounding
- Setting is_ready_for_inference based on completeness
- Audit logging of actions

```mermaid
sequenceDiagram
participant API as "Encounters Endpoint"
participant Service as "EncounterService"
participant DB as "ORM Models"
participant Schema as "Schemas"
API->>Service : create_patient_encounter(data)
Service->>Schema : Validate EncounterCreate/VitalSignsInput
Service->>DB : Upsert Patient
Service->>DB : Create EmergencyVisit
Service->>DB : Append Symptom(s)
Service->>DB : Append VitalSign snapshot
Service->>Service : Compute is_ready_for_inference
Service->>DB : Add AuditLog
Service->>DB : Commit transaction
Service-->>API : EncounterResponse
```

**Diagram sources**
- [backend/app/api/v1/endpoints/encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [backend/app/services/encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [backend/app/schemas/encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [backend/app/models/encounter.py:43-131](file://backend/app/models/encounter.py#L43-L131)

**Section sources**
- [backend/app/services/encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [backend/app/schemas/encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [backend/app/models/encounter.py:43-131](file://backend/app/models/encounter.py#L43-L131)

### Data Models and Prediction Persistence
The ORM defines entities for patients, emergency visits, vital signs, symptoms, triage predictions, queue entries, and audit logs. TriagePrediction includes:
- predicted_esi
- confidence_score
- model_version
- shap_features
- predicted_at

These fields enable model versioning and explainability storage per prediction.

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
datetime created_at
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
datetime created_at
datetime updated_at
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
numeric temperature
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
numeric confidence_score
string model_version
json shap_features
datetime predicted_at
}
QUEUE_ENTRIES {
uuid id PK
uuid visit_id FK
decimal priority_score
int queue_position
string status
datetime enqueued_at
datetime updated_at
}
AUDIT_LOGS {
uuid id PK
uuid user_id
string action
string entity_type
uuid entity_id
json payload
datetime created_at
}
PATIENTS ||--o{ EMERGENCY_VISITS : "has many"
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "has many"
EMERGENCY_VISITS ||--o{ SYMPTOMS : "has many"
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "has many"
EMERGENCY_VISITS ||--o| QUEUE_ENTRIES : "has one"
AUDIT_LOGS }o--|| EMERGENCY_VISITS : "audits"
```

**Diagram sources**
- [backend/app/models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

**Section sources**
- [backend/app/models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

### Backend API Integration for Serving
Endpoints expose operations to create, retrieve, and update encounters. Responses include encounter details, vital signs history, predictions, and queue entry information when available.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Router as "Encounters Router"
participant Service as "EncounterService"
participant DB as "Database"
Client->>Router : POST /encounters
Router->>Service : create_patient_encounter(...)
Service->>DB : Persist encounter + vitals + audit
Service-->>Router : EncounterResponse
Router-->>Client : 201 Created + JSON
Client->>Router : GET /encounters/{id}
Router->>Service : get_encounter_by_id(...)
Service->>DB : Query with relationships
Service-->>Router : EncounterResponse
Router-->>Client : 200 OK + JSON
```

**Diagram sources**
- [backend/app/api/v1/endpoints/encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [backend/app/services/encounter_service.py:78-160](file://backend/app/services/encounter_service.py#L78-L160)

**Section sources**
- [backend/app/api/v1/endpoints/encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [backend/app/services/encounter_service.py:78-160](file://backend/app/services/encounter_service.py#L78-L160)

## Dependency Analysis
The following diagram shows how components depend on each other across AI and backend layers:

```mermaid
graph LR
A_data["ai/data"] --> A_prep["ai/preprocessing"]
A_prep --> A_train["ai/training"]
A_train --> A_eval["ai/evaluation"]
A_eval --> A_models["ai/models"]
A_models --> B_api["backend/app/api/v1/endpoints/encounters.py"]
B_api --> B_svc["backend/app/services/encounter_service.py"]
B_svc --> B_mod["backend/app/models/encounter.py"]
B_svc --> B_sch["backend/app/schemas/encounter.py"]
B_svc --> B_val["backend/app/validators/inference_readiness.py"]
```

**Diagram sources**
- [ai/README.md:5-14](file://ai/README.md#L5-L14)
- [backend/app/api/v1/endpoints/encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [backend/app/services/encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)
- [backend/app/models/encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [backend/app/schemas/encounter.py:1-189](file://backend/app/schemas/encounter.py#L1-L189)
- [backend/app/validators/inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)

**Section sources**
- [ai/README.md:5-14](file://ai/README.md#L5-L14)
- [backend/app/api/v1/endpoints/encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [backend/app/services/encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)
- [backend/app/models/encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [backend/app/schemas/encounter.py:1-189](file://backend/app/schemas/encounter.py#L1-L189)
- [backend/app/validators/inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)

## Performance Considerations
- Batch processing: Use vectorized feature transformations and batched model inference to reduce latency during high-throughput scenarios.
- Distributed training: For large datasets, leverage distributed frameworks (e.g., Dask, Ray, or cloud ML platforms) to parallelize preprocessing and training steps.
- Early stopping: Implement early stopping based on validation metrics (e.g., AUC, F1, RMSE) to prevent overfitting and reduce training time.
- Model caching: Cache loaded models in memory at startup to avoid repeated disk I/O on inference requests.
- Database queries: Ensure efficient querying with appropriate indexes and eager loading patterns to minimize N+1 query issues.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Incomplete vital signs: If is_ready_for_inference remains false, verify that all required vital fields are provided and valid.
- Validation errors: Check schema constraints (e.g., blood pressure relationships, ranges) and correct input values.
- Transaction failures: On database errors, the service rolls back and returns an internal server error; inspect logs for root causes.
- Missing model version: Ensure predictions include a stable model_version field for traceability and rollback capability.

**Section sources**
- [backend/app/services/encounter_service.py:144-150](file://backend/app/services/encounter_service.py#L144-L150)
- [backend/app/services/encounter_service.py:207-213](file://backend/app/services/encounter_service.py#L207-L213)
- [backend/app/schemas/encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [backend/app/validators/inference_readiness.py:35-65](file://backend/app/validators/inference_readiness.py#L35-L65)

## Conclusion
The system integrates a robust training pipeline with a production-ready backend for ESI prediction. Inference readiness is enforced through strict validation, and predictions are persisted with model versions and explainability metadata. The architecture supports scalable training, reproducible experiments, and reliable serving via a well-defined API.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Training Data Preparation
- Source data resides under ai/data; preprocessing scripts transform raw inputs into model-ready features.
- Ensure consistent handling of missing values, outliers, and categorical encodings.
- Version datasets alongside models to maintain reproducibility.

**Section sources**
- [ai/README.md:5-14](file://ai/README.md#L5-L14)

### Model Selection Criteria
- Choose models based on task type:
  - Classification: Logistic Regression, Random Forest, XGBoost, LightGBM, CatBoost
  - Regression: Linear models, Tree-based regressors, Neural networks
- Evaluate using cross-validation and metrics aligned with triage goals (e.g., AUC-ROC, F1-score, RMSE).

[No sources needed since this section provides general guidance]

### Hyperparameter Tuning Strategies
- Use grid search, random search, or Bayesian optimization to tune hyperparameters.
- Employ nested cross-validation to avoid data leakage and obtain unbiased performance estimates.
- Track experiments with metadata (hyperparameters, metrics, dataset versions) for reproducibility.

[No sources needed since this section provides general guidance]

### Cross-Validation Methodologies
- Stratified k-fold CV for classification to preserve class distribution.
- Time-based splits if temporal leakage is a concern.
- Report mean and variance of metrics across folds.

[No sources needed since this section provides general guidance]

### Experiment Tracking and Reproducibility
- Log hyperparameters, metrics, and artifacts (models, preprocessing pipelines).
- Pin dependencies and environment configurations.
- Store model artifacts under ai/models with semantic versioning.

**Section sources**
- [ai/README.md:16-22](file://ai/README.md#L16-L22)

### Performance Monitoring During Training
- Monitor loss curves, validation metrics, and convergence behavior.
- Set up alerts for anomalies (e.g., sudden metric drops).
- Record resource utilization (CPU/GPU, memory) to optimize scaling.

[No sources needed since this section provides general guidance]

### Early Stopping Mechanisms
- Stop training when validation metric stops improving beyond a patience threshold.
- Save the best model checkpoint based on the chosen metric.
- Combine with learning rate scheduling for improved convergence.

[No sources needed since this section provides general guidance]

### Backend Integration and Deployment Considerations
- Serve models via the backend API; load models at startup and cache them.
- Persist predictions with model_version and SHAP features for traceability.
- Ensure secure access controls and audit logging for all modifications.
- Containerize services and use orchestration for scalability and reliability.

**Section sources**
- [backend/app/api/v1/endpoints/encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [backend/app/services/encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [backend/app/models/encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)