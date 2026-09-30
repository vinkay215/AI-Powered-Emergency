# AI/ML Integration

<cite>
**Referenced Files in This Document**
- [ai/README.md](file://ai/README.md)
- [PROJECT_SPEC_FOR_DATABASE.md](file://PROJECT_SPEC_FOR_DATABASE.md)
- [sprint0.md](file://sprint0.md)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/api/v1/endpoints/encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [backend/app/services/encounter_service.py](file://backend/app/services/encounter_service.py)
- [backend/app/models/entities.py](file://backend/app/models/entities.py)
- [backend/app/schemas/emergency.py](file://backend/app/schemas/emergency.py)
- [backend/app/repositories/emergency.py](file://backend/app/repositories/emergency.py)
- [backend/app/validators/inference_readiness.py](file://backend/app/validators/inference_readiness.py)
- [frontend/src/components/xai/shap-waterfall.tsx](file://frontend/src/components/xai/shap-waterfall.tsx)
- [frontend/tests/shap-waterfall.test.tsx](file://frontend/tests/shap-waterfall.test.tsx)
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
- [.github/workflows/cd.yml](file://.github/workflows/cd.yml)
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
This document describes the AI-powered triage prediction system that supports Emergency Severity Index (ESI) classification from 1 to 5. It covers the machine learning pipeline, feature engineering from clinical data, model training and evaluation, inference integration into the backend API, explainable AI using SHAP, model versioning, A/B testing strategies, deployment pipelines, and guidelines for integrating new models and maintaining performance in production.

The system is designed as decision support: AI predicts ESI with confidence scores and explanations; clinicians review and can confirm or override predictions. The database schema and services provide robust auditability and traceability for all decisions and model usage.

**Section sources**
- [PROJECT_SPEC_FOR_DATABASE.md:37-47](file://PROJECT_SPEC_FOR_DATABASE.md#L37-L47)
- [sprint0.md:401-464](file://sprint0.md#L401-L464)

## Project Structure
The repository is organized into clear layers:
- AI/ML assets under ai/: preprocessing, training, evaluation, notebooks, and model artifacts.
- Backend FastAPI application under backend/: API endpoints, services, schemas, models, repositories, validators, and tests.
- Frontend Next.js app under frontend/: UI components including XAI visualization and tests.
- Database migrations and seed scripts under database/.
- CI/CD workflows under .github/workflows/.

```mermaid
graph TB
subgraph "AI/ML"
A["preprocessing/"]
B["training/"]
C["evaluation/"]
D["notebooks/"]
E["models/"]
end
subgraph "Backend"
F["FastAPI App<br/>main.py"]
G["Endpoints<br/>encounters.py"]
H["Service Layer<br/>encounter_service.py"]
I["Schemas & Models<br/>schemas/emergency.py<br/>models/entities.py"]
J["Repositories<br/>repositories/emergency.py"]
K["Validators<br/>inference_readiness.py"]
end
subgraph "Frontend"
L["XAI UI<br/>shap-waterfall.tsx"]
end
subgraph "CI/CD"
M["CI<br/>.github/workflows/ci.yml"]
N["CD<br/>.github/workflows/cd.yml"]
end
A --> B --> C --> E
G --> H --> I --> J
H --> K
F --> G
L --> G
M --> F
N --> F
```

**Diagram sources**
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)
- [backend/app/api/v1/endpoints/encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [backend/app/services/encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [backend/app/models/entities.py:136-167](file://backend/app/models/entities.py#L136-L167)
- [backend/app/schemas/emergency.py:247-290](file://backend/app/schemas/emergency.py#L247-L290)
- [backend/app/repositories/emergency.py:288-304](file://backend/app/repositories/emergency.py#L288-L304)
- [backend/app/validators/inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [frontend/src/components/xai/shap-waterfall.tsx:1-180](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L180)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/cd.yml:1-15](file://.github/workflows/cd.yml#L1-L15)

**Section sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)

## Core Components
- Inference readiness validation ensures assessments have complete vital signs and required fields before invoking ML inference.
- Encounter service manages patient intake, vital sign snapshots, and flags when data are ready for inference.
- Model versioning tracks algorithm, dataset lineage, artifact location, and activation status.
- AI predictions store predicted ESI, confidence, class probabilities, input snapshots, latency, and XAI explanations.
- Frontend XAI component visualizes SHAP contributions to help clinicians understand predictions.

Key responsibilities:
- Validate inputs and gate inference based on completeness.
- Persist model versions and predictions with full audit trails.
- Provide clinician-facing explanations via SHAP waterfall charts.

**Section sources**
- [backend/app/validators/inference_readiness.py:13-65](file://backend/app/validators/inference_readiness.py#L13-L65)
- [backend/app/services/encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [backend/app/models/entities.py:136-167](file://backend/app/models/entities.py#L136-L167)
- [backend/app/schemas/emergency.py:247-290](file://backend/app/schemas/emergency.py#L247-L290)
- [frontend/src/components/xai/shap-waterfall.tsx:16-48](file://frontend/src/components/xai/shap-waterfall.tsx#L16-L48)

## Architecture Overview
The system integrates clinical data capture, ML inference, and clinician review with full traceability.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant API as "FastAPI /encounters"
participant Service as "EncounterService"
participant Validator as "InferenceReadiness"
participant Repo as "Repository"
participant DB as "PostgreSQL"
participant ML as "Model Registry/Artifact Store"
participant Frontend as "Frontend XAI"
Nurse->>API : POST create/update encounter + vitals
API->>Service : create_patient_encounter / update_encounter
Service->>Validator : evaluate_inference_readiness(assessment)
alt Ready for inference
Validator-->>Service : ready=true
Service->>Repo : persist assessment, vitals, flags
Repo->>DB : INSERT/UPDATE rows
Service->>ML : run inference (model_version_id)
ML-->>Service : {predicted_esi, confidence, probabilities, xai_explanation}
Service->>Repo : save AiPrediction
Repo->>DB : INSERT ai_predictions
else Not ready
Validator-->>Service : ready=false, reasons
Service->>DB : persist with is_ready_for_inference=false
end
API-->>Nurse : EncounterResponse
Frontend->>API : GET encounter details
API-->>Frontend : includes xai_explanation
Frontend->>Frontend : render SHAP waterfall
```

**Diagram sources**
- [backend/app/api/v1/endpoints/encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [backend/app/services/encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)
- [backend/app/validators/inference_readiness.py:35-65](file://backend/app/validators/inference_readiness.py#L35-L65)
- [backend/app/models/entities.py:136-167](file://backend/app/models/entities.py#L136-L167)
- [backend/app/schemas/emergency.py:247-290](file://backend/app/schemas/emergency.py#L247-L290)
- [frontend/src/components/xai/shap-waterfall.tsx:61-180](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L180)

## Detailed Component Analysis

### Inference Readiness Validation
The validator checks whether an assessment has a chief complaint and complete vital signs required for safe inference. It returns a readiness flag and reasons for any missing or invalid fields.

```mermaid
flowchart TD
Start(["Assessment Input"]) --> CheckComplaint["Check chief_complaint present"]
CheckComplaint --> |Missing| AddReason1["Add reason: chief_complaint_missing"]
CheckComplaint --> |Present| GetVitals["Get latest vital_signs"]
GetVitals --> |None| AddReason2["Add reason: vital_signs_missing"] --> ReturnFalse["Return ready=false"]
GetVitals --> |Exists| CheckStatus["Check validation_status"]
CheckStatus --> |invalid/incomplete| AddReason3["Add reason: vital_signs_invalid/incomplete"] --> ReturnFalse
CheckStatus --> |valid| CheckFields["Check required vital fields"]
CheckFields --> |Any missing| AddReason4["Add field_missing reasons"] --> ReturnFalse
CheckFields --> |All present| ReturnTrue["Return ready=true"]
```

**Diagram sources**
- [backend/app/validators/inference_readiness.py:13-65](file://backend/app/validators/inference_readiness.py#L13-L65)

**Section sources**
- [backend/app/validators/inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)

### Encounter Service and Data Flow
The service creates encounters, persists patient and symptom data, records vital sign snapshots, and sets readiness flags. It also logs audit events for compliance.

```mermaid
sequenceDiagram
participant API as "Encounters Endpoint"
participant Svc as "EncounterService"
participant DB as "Database"
API->>Svc : create_patient_encounter(data)
Svc->>DB : upsert Patient
Svc->>DB : insert EmergencyVisit
Svc->>DB : insert Symptom
Svc->>DB : insert VitalSign snapshot
Svc->>Svc : compute is_ready_for_inference
Svc->>DB : insert AuditLog
Svc-->>API : EncounterResponse
```

**Diagram sources**
- [backend/app/api/v1/endpoints/encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [backend/app/services/encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)

**Section sources**
- [backend/app/services/encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)

### Model Versioning and Predictions
Model versions track algorithm type, dataset lineage, artifact URI, checksum, and activation state. Predictions record ESI level, confidence, probabilities, input snapshots, latency, and XAI explanations.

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
+datetime created_at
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
ModelVersion "1" -- "many" AiPrediction : "referenced by"
```

**Diagram sources**
- [backend/app/models/entities.py:136-167](file://backend/app/models/entities.py#L136-L167)
- [backend/app/schemas/emergency.py:247-290](file://backend/app/schemas/emergency.py#L247-L290)

**Section sources**
- [backend/app/models/entities.py:136-167](file://backend/app/models/entities.py#L136-L167)
- [backend/app/schemas/emergency.py:247-290](file://backend/app/schemas/emergency.py#L247-L290)
- [backend/app/repositories/emergency.py:288-304](file://backend/app/repositories/emergency.py#L288-L304)

### Explainable AI (SHAP) Visualization
The frontend renders SHAP contributions as a waterfall chart, showing base value, per-feature impacts, and total contribution leading to the predicted ESI. Tests validate rendering behavior and totals.

```mermaid
flowchart TD
Input["Features with impacts"] --> BuildRows["Build rows: base, features, total"]
BuildRows --> ComputeScale["Compute min/max scale"]
ComputeScale --> Render["Render bars and labels"]
Render --> Output["Display ESI and confidence"]
```

**Diagram sources**
- [frontend/src/components/xai/shap-waterfall.tsx:16-48](file://frontend/src/components/xai/shap-waterfall.tsx#L16-L48)
- [frontend/src/components/xai/shap-waterfall.tsx:61-180](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L180)
- [frontend/tests/shap-waterfall.test.tsx:1-42](file://frontend/tests/shap-waterfall.test.tsx#L1-L42)

**Section sources**
- [frontend/src/components/xai/shap-waterfall.tsx:1-180](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L180)
- [frontend/tests/shap-waterfall.test.tsx:1-42](file://frontend/tests/shap-waterfall.test.tsx#L1-L42)

### ESI Classification System and Prediction Targets
The system predicts ESI levels 1–5, where 1 indicates life-threatening emergencies and 5 indicates non-urgent cases. Predictions include confidence scores and SHAP-based explanations to support clinical review.

- Inputs: age, gender, systolic/diastolic BP, heart rate, respiratory rate, SpO2, temperature, pain score, mental status, medical history, chief complaint.
- Outputs: predicted ESI, confidence, probabilities across classes, latency, and SHAP explanation.

**Section sources**
- [PROJECT_SPEC_FOR_DATABASE.md:37-47](file://PROJECT_SPEC_FOR_DATABASE.md#L37-L47)
- [PROJECT_SPEC_FOR_DATABASE.md:207-223](file://PROJECT_SPEC_FOR_DATABASE.md#L207-L223)
- [sprint0.md:431-464](file://sprint0.md#L431-L464)

## Dependency Analysis
The backend orchestrates API routing, service logic, validation, persistence, and model interaction. The AI module provides preprocessing, training, evaluation, and model artifacts consumed by the backend during inference.

```mermaid
graph LR
API["/encounters endpoints"] --> SVC["EncounterService"]
SVC --> VAL["InferenceReadiness"]
SVC --> REPO["Repository"]
REPO --> DB["PostgreSQL"]
SVC --> ML["Model Artifact Store"]
ML --> DB
UI["Frontend XAI"] --> API
```

**Diagram sources**
- [backend/app/api/v1/endpoints/encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [backend/app/services/encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [backend/app/validators/inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [backend/app/repositories/emergency.py:288-304](file://backend/app/repositories/emergency.py#L288-L304)
- [backend/app/models/entities.py:136-167](file://backend/app/models/entities.py#L136-L167)

**Section sources**
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)
- [backend/app/api/v1/endpoints/encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [backend/app/services/encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [backend/app/validators/inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [backend/app/repositories/emergency.py:288-304](file://backend/app/repositories/emergency.py#L288-L304)
- [backend/app/models/entities.py:136-167](file://backend/app/models/entities.py#L136-L167)

## Performance Considerations
- Inference latency tracking: Persist latency_ms per prediction to monitor model performance and detect regressions.
- Readiness gating: Avoid unnecessary inference calls by validating completeness first.
- Batch vs real-time: For high-volume scenarios, consider batching requests and caching frequent feature transformations.
- Feature normalization: Ensure consistent scaling between preprocessing and training to reduce drift.
- Monitoring: Track confidence distributions and SHAP stability over time to detect data drift.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing vital signs or incomplete validation: Use readiness validation to identify missing fields and prompt intake completion.
- Database errors: Global exception handlers return appropriate HTTP status codes and messages; check logs for stack traces.
- Model not found or inactive: Verify model_version_id points to an active model; ensure artifact_uri is accessible.
- XAI not displayed: Ensure xai_explanation is present in prediction response; verify frontend rendering logic.

Operational checks:
- Health endpoint availability and CORS configuration.
- CI runs import checks and authentication/unit tests to catch regressions early.
- CD placeholder workflow should be extended to deploy validated artifacts.

**Section sources**
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)
- [backend/app/validators/inference_readiness.py:35-65](file://backend/app/validators/inference_readiness.py#L35-L65)
- [.github/workflows/ci.yml:9-27](file://.github/workflows/ci.yml#L9-L27)
- [.github/workflows/cd.yml:9-15](file://.github/workflows/cd.yml#L9-L15)

## Conclusion
The AI-powered triage system integrates clinical data capture, robust validation, model versioning, and explainable AI to support emergency department workflows. Predictions are stored with full provenance, and clinicians can review and override results. The architecture supports continuous improvement through structured preprocessing, training, evaluation, and monitoring pipelines.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Machine Learning Pipeline Guidelines
- Preprocessing: Standardize and encode features consistently; handle missing values deterministically.
- Training: Compare multiple algorithms (e.g., Logistic Regression, Random Forest, XGBoost, LightGBM, CatBoost); select best performer based on metrics.
- Evaluation: Use accuracy, precision, recall, F1, ROC-AUC; emphasize detection of critical ESI 1–2 cases.
- XAI: Generate SHAP explanations per prediction; store JSONB for reproducibility and visualization.
- Versioning: Record model_name, version, algorithm, dataset lineage, artifact URI, checksum; activate only after passing validation gates.
- A/B Testing: Route traffic to candidate models via model_version_id; compare outcomes and safety metrics; rollback if thresholds breached.
- Deployment: Extend CD pipeline to promote validated models; enforce artifact integrity checks; maintain audit logs for all deployments.

**Section sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)
- [sprint0.md:401-464](file://sprint0.md#L401-L464)
- [PROJECT_SPEC_FOR_DATABASE.md:207-223](file://PROJECT_SPEC_FOR_DATABASE.md#L207-L223)
- [backend/app/models/entities.py:136-167](file://backend/app/models/entities.py#L136-L167)
- [backend/app/schemas/emergency.py:247-290](file://backend/app/schemas/emergency.py#L247-L290)
- [.github/workflows/ci.yml:9-27](file://.github/workflows/ci.yml#L9-L27)
- [.github/workflows/cd.yml:9-15](file://.github/workflows/cd.yml#L9-L15)