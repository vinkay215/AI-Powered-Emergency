# Model Architecture

<cite>
**Referenced Files in This Document**
- [ai/README.md](file://ai/README.md)
- [SPRINT_0.md](file://docs/sprints/SPRINT_0.md)
- [PROJECT_SPEC_FOR_DATABASE.md](file://PROJECT_SPEC_FOR_DATABASE.md)
- [DATABASE_SCHEMA.md](file://docs/database/DATABASE_SCHEMA.md)
- [routes.py](file://backend/app/api/routes.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [encounter.py](file://backend/app/models/encounter.py)
- [entities.py](file://backend/app/models/entities.py)
- [002_patient_encounter_api.sql](file://database/migrations/002_patient_encounter_api.sql)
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
This document describes the machine learning model architecture and integration for Emergency Severity Index (ESI) triage prediction. It covers model selection criteria, algorithm choices, architectural decisions for handling emergency department data, feature engineering processes, training procedures, validation strategies, performance metrics, model versioning, A/B testing capabilities, retraining pipelines, and how predictions include confidence scores and explainability features.

The system is designed as a decision support tool: AI predicts ESI severity from intake data (vital signs, symptoms, medical history), provides confidence scores and SHAP-based explanations, and allows clinicians to confirm or override predictions with documented reasons.

**Section sources**
- [SPRINT_0.md:81-89](file://docs/sprints/SPRINT_0.md#L81-L89)
- [PROJECT_SPEC_FOR_DATABASE.md:37-47](file://PROJECT_SPEC_FOR_DATABASE.md#L37-L47)

## Project Structure
The ML-related components are organized under ai/, while production integration lives in backend/. The ai/ directory defines the intended pipeline structure and dependencies; the backend exposes APIs to create assessments, persist model versions, store predictions with confidence and explanations, and record clinical reviews.

```mermaid
graph TB
subgraph "AI/ML"
A["ai/preprocessing/"]
B["ai/training/"]
C["ai/evaluation/"]
D["ai/models/"]
R["ai/README.md"]
end
subgraph "Backend API"
E["backend/app/api/routes.py"]
F["backend/app/repositories/emergency.py"]
G["backend/app/models/encounter.py"]
H["backend/app/models/entities.py"]
end
subgraph "Database"
I["migrations/002_patient_encounter_api.sql"]
J["docs/database/DATABASE_SCHEMA.md"]
end
R --> A
R --> B
R --> C
R --> D
E --> F
F --> G
F --> H
G --> I
H --> I
J --> G
J --> H
```

**Diagram sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)
- [routes.py:216-251](file://backend/app/api/routes.py#L216-L251)
- [emergency.py:297-339](file://backend/app/repositories/emergency.py#L297-L339)
- [encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)
- [002_patient_encounter_api.sql:1-19](file://database/migrations/002_patient_encounter_api.sql#L1-L19)
- [DATABASE_SCHEMA.md:140-185](file://docs/database/DATABASE_SCHEMA.md#L140-L185)

**Section sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)
- [routes.py:216-251](file://backend/app/api/routes.py#L216-L251)
- [emergency.py:297-339](file://backend/app/repositories/emergency.py#L297-L339)
- [encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)
- [002_patient_encounter_api.sql:1-19](file://database/migrations/002_patient_encounter_api.sql#L1-L19)
- [DATABASE_SCHEMA.md:140-185](file://docs/database/DATABASE_SCHEMA.md#L140-L185)

## Core Components
- Triage assessment and readiness gating: Assessments capture vital signs and symptoms; inference is allowed only when the assessment is marked ready.
- Model version registry: Model versions are persisted before inference to ensure traceability and enable A/B testing by routing requests to specific versions.
- Prediction persistence: Predictions store predicted ESI, confidence score, class probabilities, SHAP explanations, and latency.
- Clinical review: Clinicians can confirm or override AI predictions with structured reasons, enabling feedback loops for retraining.
- Queue integration: Effective ESI influences queue priority scoring, combining ESI and wait time.

Key implementation points:
- Endpoints to create model versions and AI predictions exist under /api/v1.
- Repository enforces state checks (assessment readiness, model version existence) and records audit events.
- Models define both legacy and current schemas for predictions and related entities.

**Section sources**
- [routes.py:216-251](file://backend/app/api/routes.py#L216-L251)
- [emergency.py:297-339](file://backend/app/repositories/emergency.py#L297-L339)
- [encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)

## Architecture Overview
The system integrates an external ML pipeline with a FastAPI backend that persists and serves triage workflows. The ML pipeline prepares features, trains models, evaluates them, and serializes artifacts. The backend exposes endpoints to register model versions, run inference (by persisting results), and record clinical decisions.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant API as "FastAPI Routes"
participant Repo as "EmergencyRepository"
participant DB as "PostgreSQL"
participant ML as "ML Pipeline"
Nurse->>API : POST /triage-assessments
API->>Repo : create_assessment()
Repo->>DB : Insert assessment + vitals
DB-->>Repo : Assessment ID
Repo-->>API : Assessment created
Note over Nurse,API : When vitals complete, assessment.is_ready_for_inference = true
Nurse->>API : POST /model-versions
API->>Repo : create_model_version()
Repo->>DB : Persist model version
Nurse->>API : POST /triage-assessments/{id}/ai-predictions
API->>Repo : create_prediction(assessment_id, payload)
Repo->>DB : Validate assessment readiness & model version
Repo->>ML : Run inference with model version
ML-->>Repo : {predicted_esi, confidence, probabilities, shap, latency}
Repo->>DB : Save AiPrediction + audit log
Repo-->>API : Prediction saved
API-->>Nurse : Prediction result
```

**Diagram sources**
- [routes.py:170-251](file://backend/app/api/routes.py#L170-L251)
- [emergency.py:240-339](file://backend/app/repositories/emergency.py#L240-L339)
- [encounter.py:56-71](file://backend/app/models/encounter.py#L56-L71)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)

## Detailed Component Analysis

### Feature Engineering and Data Inputs
- Vital signs normalization: Vitals are captured per encounter with timestamps and normalized on ingestion (e.g., rounding temperature, converting pain scale). This ensures consistent inputs for modeling.
- Symptom categorization: Symptoms are stored as text with optional severity and timestamped entries; they can be encoded into categorical or textual features during preprocessing.
- Medical history encoding: Patient chronic comorbidities are stored as free text and can be transformed into binary flags or embeddings during preprocessing.

Implementation references:
- Vital sign snapshotting and rounding logic.
- Encounter and symptom relationships with recorded_at ordering.
- Migration adding indexes for efficient retrieval of latest vitals and symptoms.

**Section sources**
- [encounter_service.py:22-47](file://backend/app/services/encounter_service.py#L22-L47)
- [encounter.py:60-83](file://backend/app/models/encounter.py#L60-L83)
- [encounter.py:85-105](file://backend/app/models/encounter.py#L85-L105)
- [002_patient_encounter_api.sql:1-19](file://database/migrations/002_patient_encounter_api.sql#L1-L19)

### Model Selection Criteria and Algorithm Choices
- Candidate algorithms include tree-based classifiers such as XGBoost, LightGBM, CatBoost, and Random Forest, as indicated by project documentation and suggested dependencies.
- Selection criteria emphasize:
  - Strong performance on imbalanced classes (especially ESI 1–2 identification).
  - Interpretability via SHAP values for clinician trust.
  - Latency constraints for real-time ED use.
  - Robustness to missing or noisy vital signs.

Training and evaluation scaffolding exists under ai/training and ai/evaluation, with notebooks for exploration.

**Section sources**
- [ai/README.md:16-20](file://ai/README.md#L16-L20)
- [SPRINT_0.md:81-89](file://docs/sprints/SPRINT_0.md#L81-L89)

### Training Procedures and Validation Strategies
- Training pipelines are organized under ai/training; evaluation under ai/evaluation.
- Suggested stack includes scikit-learn, XGBoost, LightGBM, CatBoost, SHAP, and joblib for serialization.
- Validation strategy should include:
  - Temporal split to avoid leakage across ED visits.
  - Stratified sampling by ESI class to preserve rare high-acuity cases.
  - Cross-validation within training folds.
  - Metrics focused on sensitivity/recall for ESI 1–2, precision for lower acuity, and calibration for confidence scores.

**Section sources**
- [ai/README.md:16-20](file://ai/README.md#L16-L20)

### Model Versioning and A/B Testing Capabilities
- Model versions are registered via a dedicated endpoint and persisted in the database.
- Predictions reference a specific model version, enabling:
  - Rollback to previous versions.
  - A/B testing by routing subsets of traffic to new versions and comparing outcomes.
  - Auditability of which model produced each prediction.

**Section sources**
- [routes.py:216-225](file://backend/app/api/routes.py#L216-L225)
- [emergency.py:297-304](file://backend/app/repositories/emergency.py#L297-L304)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)

### Retraining Pipelines
- The repository supports recording clinical reviews (confirm or override) with reasons, providing labeled ground truth for retraining.
- A retraining loop can:
  - Aggregate recent assessments, predictions, and clinical decisions.
  - Retrain candidate models using updated labels.
  - Evaluate against holdout sets and promote winners via model version registration.

**Section sources**
- [routes.py:241-251](file://backend/app/api/routes.py#L241-L251)
- [emergency.py:341-373](file://backend/app/repositories/emergency.py#L341-L373)

### Predictions, Confidence Scores, and Explainability
- Predictions include:
  - Predicted ESI (1–5).
  - Confidence score (probability of the predicted class).
  - Class probabilities (distribution across ESI classes).
  - SHAP-based explanations (feature impacts).
  - Inference latency for monitoring.
- These fields are stored in both legacy and current entity schemas, ensuring compatibility across deployments.

**Section sources**
- [PROJECT_SPEC_FOR_DATABASE.md:207-222](file://PROJECT_SPEC_FOR_DATABASE.md#L207-L222)
- [DATABASE_SCHEMA.md:140-151](file://docs/database/DATABASE_SCHEMA.md#L140-L151)
- [encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)

### Integration with Queue and Bed Management
- Effective ESI influences queue priority scoring, combining ESI and waiting time according to policy weights.
- Bed assignments and status transitions are tracked separately but informed by triage outcomes.

**Section sources**
- [emergency.py:375-419](file://backend/app/repositories/emergency.py#L375-L419)
- [encounter.py:133-145](file://backend/app/models/encounter.py#L133-L145)

## Dependency Analysis
The backend’s API layer depends on repositories for transactional operations, which depend on ORM models and database migrations. The ML pipeline is decoupled but integrated via explicit model versioning and prediction persistence.

```mermaid
graph LR
API["FastAPI Routes<br/>routes.py"] --> Repo["EmergencyRepository<br/>emergency.py"]
Repo --> ORM1["Encounter Models<br/>encounter.py"]
Repo --> ORM2["Entities Models<br/>entities.py"]
Repo --> DB["PostgreSQL<br/>migrations/002...sql"]
Repo --> ML["ML Pipeline<br/>ai/training, ai/evaluation"]
ML --> Artifacts["Model Artifacts<br/>ai/models/"]
```

**Diagram sources**
- [routes.py:216-251](file://backend/app/api/routes.py#L216-L251)
- [emergency.py:297-339](file://backend/app/repositories/emergency.py#L297-L339)
- [encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)
- [002_patient_encounter_api.sql:1-19](file://database/migrations/002_patient_encounter_api.sql#L1-L19)

**Section sources**
- [routes.py:216-251](file://backend/app/api/routes.py#L216-L251)
- [emergency.py:297-339](file://backend/app/repositories/emergency.py#L297-L339)
- [encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)
- [002_patient_encounter_api.sql:1-19](file://database/migrations/002_patient_encounter_api.sql#L1-L19)

## Performance Considerations
- Inference latency is recorded per prediction to monitor SLAs and detect regressions.
- Tree-based models (XGBoost/LightGBM/CatBoost) typically offer low-latency inference suitable for ED workflows.
- Database indexes on visit_id and recorded_at optimize retrieval of latest vitals and symptoms for feature construction.
- Calibration of confidence scores (e.g., Platt scaling or isotonic regression) can improve reliability for threshold-based alerts.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and mitigations:
- Missing or incomplete vital signs: The repository enforces assessment readiness before allowing inference; ensure all required vitals are present and marked ready.
- Invalid model version: Ensure a valid model version is registered prior to inference; otherwise, creation will fail.
- State errors on clinical review: Confirmations must match AI ESI; overrides must change it. Violations raise invalid state errors.
- Audit and observability: All critical actions are audited; use audit logs to trace failures and decisions.

Operational checks:
- Verify assessment.is_ready_for_inference is true before calling prediction endpoint.
- Confirm model version exists in the registry.
- Review error codes and messages returned by the repository layer.

**Section sources**
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [emergency.py:341-373](file://backend/app/repositories/emergency.py#L341-L373)

## Conclusion
The ESI triage prediction system combines a modular ML pipeline with a robust backend that enforces data integrity, version control, and clinical oversight. Features are engineered from standardized vital signs, symptoms, and medical history. Predictions include confidence scores and SHAP explanations to support clinician trust and decision-making. Model versioning enables A/B testing and safe rollouts, while clinical reviews provide feedback for continuous retraining.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Data Flow for Triage Prediction
```mermaid
flowchart TD
Start(["Intake Complete"]) --> CheckReady{"Assessment Ready?"}
CheckReady --> |No| WaitVitals["Collect Remaining Vitals"]
CheckReady --> |Yes| RegisterVersion["Register Model Version"]
RegisterVersion --> RunInference["Run ML Inference"]
RunInference --> SavePrediction["Save Prediction + SHAP + Latency"]
SavePrediction --> ClinicalReview["Clinician Confirms or Overrides"]
ClinicalReview --> QueueUpdate["Update Queue Priority"]
QueueUpdate --> End(["Care Continues"])
WaitVitals --> CheckReady
```

**Diagram sources**
- [routes.py:170-251](file://backend/app/api/routes.py#L170-L251)
- [emergency.py:240-339](file://backend/app/repositories/emergency.py#L240-L339)
- [emergency.py:375-419](file://backend/app/repositories/emergency.py#L375-L419)