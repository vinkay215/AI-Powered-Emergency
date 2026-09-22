# Model Evaluation and Performance Metrics

<cite>
**Referenced Files in This Document**
- [ai/README.md](file://ai/README.md)
- [backend/app/validators/inference_readiness.py](file://backend/app/validators/inference_readiness.py)
- [backend/tests/test_inference_readiness.py](file://backend/tests/test_inference_readiness.py)
- [backend/app/schemas/emergency.py](file://backend/app/schemas/emergency.py)
- [backend/app/models/entities.py](file://backend/app/models/entities.py)
- [backend/app/repositories/emergency.py](file://backend/app/repositories/emergency.py)
- [backend/tests/test_patient_triage_flow.py](file://backend/tests/test_patient_triage_flow.py)
- [PROJECT_SPEC_FOR_DATABASE.md](file://PROJECT_SPEC_FOR_DATABASE.md)
- [frontend/src/components/xai/shap-waterfall.tsx](file://frontend/src/components/xai/shap-waterfall.tsx)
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
This document defines the model evaluation framework and performance metrics for triage prediction (ESI classification). It specifies how to compute accuracy, precision, recall, F1-score, and AUC-ROC; outlines cross-validation and train/test split strategies; describes statistical significance testing; establishes benchmarking against baselines and industry standards; and provides guidelines for fairness, bias detection, and clinical validity assessment. It also details continuous evaluation processes, drift detection mechanisms, and automated retraining triggers based on performance degradation. The repository’s AI pipeline structure and inference readiness validation provide the foundation for these practices.

## Project Structure
The AI/ML components are organized under ai/, with directories for data, preprocessing, training, evaluation, notebooks, and models. The backend stores predictions, probabilities, and XAI artifacts, enabling post-hoc evaluation and monitoring. Inference readiness validation ensures only complete, valid vital-sign snapshots trigger model calls.

```mermaid
graph TB
subgraph "AI/ML"
DATA["data/"]
PRE["preprocessing/"]
TRAIN["training/"]
EVAL["evaluation/"]
NOTEBOOKS["notebooks/"]
MODELS["models/"]
end
subgraph "Backend"
SCHEMA["schemas/emergency.py"]
ENTITY["models/entities.py"]
REPO["repositories/emergency.py"]
VALIDATOR["validators/inference_readiness.py"]
end
subgraph "Frontend"
XAI["xai/shap-waterfall.tsx"]
end
DATA --> PRE --> TRAIN --> EVAL --> MODELS
VALIDATOR --> REPO
REPO --> ENTITY
ENTITY --> SCHEMA
XAI --> ENTITY
```

**Diagram sources**
- [ai/README.md:5-14](file://ai/README.md#L5-L14)
- [backend/app/schemas/emergency.py:252-283](file://backend/app/schemas/emergency.py#L252-L283)
- [backend/app/models/entities.py:151-166](file://backend/app/models/entities.py#L151-L166)
- [backend/app/repositories/emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [backend/app/validators/inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)
- [frontend/src/components/xai/shap-waterfall.tsx:160-180](file://frontend/src/components/xai/shap-waterfall.tsx#L160-L180)

**Section sources**
- [ai/README.md:5-14](file://ai/README.md#L5-L14)

## Core Components
- Inference Readiness Validator: Ensures assessments have required fields and a valid, complete latest vital-sign snapshot before invoking models.
- Prediction Storage Schema and Entity: Captures predicted ESI, confidence, class probabilities, input snapshots, XAI explanations, latency, and error metadata for auditability and evaluation.
- Repository Logic: Persists predictions after validating assessment readiness and model version existence; audits outcomes.
- Frontend XAI Visualization: Renders SHAP-based explanations to support interpretability and clinical review.

These components collectively enable robust evaluation by guaranteeing high-quality inputs, capturing rich outputs, and supporting explainability.

**Section sources**
- [backend/app/validators/inference_readiness.py:13-64](file://backend/app/validators/inference_readiness.py#L13-L64)
- [backend/app/schemas/emergency.py:252-283](file://backend/app/schemas/emergency.py#L252-L283)
- [backend/app/models/entities.py:151-166](file://backend/app/models/entities.py#L151-L166)
- [backend/app/repositories/emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [frontend/src/components/xai/shap-waterfall.tsx:160-180](file://frontend/src/components/xai/shap-waterfall.tsx#L160-L180)

## Architecture Overview
The evaluation architecture integrates inference gating, model execution, result persistence, and explainability.

```mermaid
sequenceDiagram
participant Clin as "Clinician UI"
participant API as "Backend API"
participant Val as "InferenceReadiness"
participant Repo as "EmergencyRepository"
participant DB as "Database"
participant Model as "Model Service"
participant XAI as "XAI Renderer"
Clin->>API : Submit triage assessment
API->>Val : evaluate_inference_readiness(assessment)
Val-->>API : ready? reasons?
alt Ready
API->>Repo : create_prediction(payload)
Repo->>DB : persist AiPrediction
Repo-->>API : saved prediction
API->>Model : run inference (optional)
Model-->>API : predicted_esi, confidence, probabilities
API->>DB : update probabilities/XAI/latency
API-->>Clin : return prediction
Clin->>XAI : render SHAP waterfall
else Not Ready
API-->>Clin : reject with reasons
end
```

**Diagram sources**
- [backend/app/validators/inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)
- [backend/app/repositories/emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [backend/app/schemas/emergency.py:252-283](file://backend/app/schemas/emergency.py#L252-L283)
- [backend/app/models/entities.py:151-166](file://backend/app/models/entities.py#L151-L166)
- [frontend/src/components/xai/shap-waterfall.tsx:160-180](file://frontend/src/components/xai/shap-waterfall.tsx#L160-L180)

## Detailed Component Analysis

### Inference Readiness Validation
- Purpose: Gate model calls until the assessment contains a complete, valid, and recent vital-sign snapshot and required text fields.
- Key checks:
  - Chief complaint must be non-blank.
  - Latest vital sign must exist and not be marked invalid or incomplete.
  - All required vital fields must be present.
- Output: A readiness flag and a list of reasons when not ready.

```mermaid
flowchart TD
Start(["Assessment Received"]) --> CheckCC["Check chief_complaint is non-blank"]
CheckCC --> |Blank| AddReason1["Add 'chief_complaint_missing'"]
CheckCC --> |Present| GetLatest["Get latest vital_sign by measured_at"]
GetLatest --> HasVitals{"Vitals present?"}
HasVitals --> |No| AddReason2["Add 'vital_signs_missing'"] --> EndNotReady["Return ready=False"]
HasVitals --> |Yes| CheckStatus["Check validation_status"]
CheckStatus --> Invalid{"invalid or incomplete?"}
Invalid --> |Yes| AddReason3["Add 'vital_signs_invalid'/'vital_signs_incomplete'"]
Invalid --> |No| CheckFields["Check all required vital fields present"]
CheckFields --> Missing{"Any missing?"}
Missing --> |Yes| AddReason4["Add field-specific '_missing' reasons"]
Missing --> |No| EndReady["Return ready=True"]
AddReason1 --> EndNotReady
AddReason2 --> EndNotReady
AddReason3 --> EndNotReady
AddReason4 --> EndNotReady
```

**Diagram sources**
- [backend/app/validators/inference_readiness.py:13-64](file://backend/app/validators/inference_readiness.py#L13-L64)

**Section sources**
- [backend/app/validators/inference_readiness.py:13-64](file://backend/app/validators/inference_readiness.py#L13-L64)
- [backend/tests/test_inference_readiness.py:49-117](file://backend/tests/test_inference_readiness.py#L49-L117)

### Prediction Persistence and Auditability
- Schemas capture: predicted ESI, confidence, input snapshot, class probabilities, XAI explanation, latency, timestamps, and errors.
- Entities map these fields to database columns, including JSONB for probabilities and explanations.
- Repository enforces:
  - Assessment exists and is ready for inference.
  - Model version exists.
  - Persists prediction and updates assessment state.
  - Audits outcome with key fields.

```mermaid
classDiagram
class AiPredictionCreate {
+UUID model_version_id
+int predicted_esi
+Decimal confidence
+dict input_snapshot
+dict class_probabilities
+dict xai_explanation
+int latency_ms
+datetime completed_at
}
class AiPrediction {
+UUID prediction_id
+UUID assessment_id
+UUID model_version_id
+string status
+datetime requested_at
+datetime completed_at
+int predicted_esi
+Decimal confidence
+JSONB input_snapshot
+JSONB class_probabilities
+JSONB xai_explanation
+int latency_ms
+string error_code
+string error_message
}
class EmergencyRepository {
+create_prediction(assessment_id, payload) AiPrediction
}
EmergencyRepository --> AiPrediction : "persists"
AiPredictionCreate --> AiPrediction : "maps to"
```

**Diagram sources**
- [backend/app/schemas/emergency.py:252-283](file://backend/app/schemas/emergency.py#L252-L283)
- [backend/app/models/entities.py:151-166](file://backend/app/models/entities.py#L151-L166)
- [backend/app/repositories/emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)

**Section sources**
- [backend/app/schemas/emergency.py:252-283](file://backend/app/schemas/emergency.py#L252-L283)
- [backend/app/models/entities.py:151-166](file://backend/app/models/entities.py#L151-L166)
- [backend/app/repositories/emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)

### Explainability and Clinical Review Support
- XAI visualization renders SHAP contributions to show feature impact on predicted ESI, aiding clinician understanding and review.
- Predictions store XAI explanations alongside probabilities and latencies for retrospective analysis.

```mermaid
graph LR
PRED["AiPrediction (probabilities, xai_explanation)"] --> RENDER["SHAP Waterfall Renderer"]
RENDER --> CLINICIAN["Clinician Review"]
```

**Diagram sources**
- [backend/app/schemas/emergency.py:252-283](file://backend/app/schemas/emergency.py#L252-L283)
- [backend/app/models/entities.py:151-166](file://backend/app/models/entities.py#L151-166)
- [frontend/src/components/xai/shap-waterfall.tsx:160-180](file://frontend/src/components/xai/shap-waterfall.tsx#L160-L180)

**Section sources**
- [frontend/src/components/xai/shap-waterfall.tsx:160-180](file://frontend/src/components/xai/shap-waterfall.tsx#L160-L180)

## Dependency Analysis
- Backend dependencies:
  - Validators depend on schemas to validate assessment inputs.
  - Repositories depend on entities and schemas to persist predictions and enforce business rules.
  - Frontend depends on stored XAI artifacts to render explanations.
- External references:
  - Database schema documents describe expected tables and fields for AI predictions and related entities.

```mermaid
graph TB
VAL["validators/inference_readiness.py"] --> SCH["schemas/emergency.py"]
REPO["repositories/emergency.py"] --> ENT["models/entities.py"]
REPO --> SCH
FRONT["xai/shap-waterfall.tsx"] --> ENT
```

**Diagram sources**
- [backend/app/validators/inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)
- [backend/app/schemas/emergency.py:252-283](file://backend/app/schemas/emergency.py#L252-L283)
- [backend/app/models/entities.py:151-166](file://backend/app/models/entities.py#L151-L166)
- [backend/app/repositories/emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [frontend/src/components/xai/shap-waterfall.tsx:160-180](file://frontend/src/components/xai/shap-waterfall.tsx#L160-L180)

**Section sources**
- [PROJECT_SPEC_FOR_DATABASE.md:207-221](file://PROJECT_SPEC_FOR_DATABASE.md#L207-L221)

## Performance Considerations
- Input quality gates:
  - Enforce inference readiness to avoid costly model calls on invalid or incomplete data.
- Latency tracking:
  - Persist inference latency per prediction to monitor throughput and responsiveness.
- Data integrity:
  - Store immutable input snapshots to ensure reproducible evaluations and audits.
- Explainability overhead:
  - Compute XAI asynchronously where possible; cache results to reduce repeated computation.
- Evaluation efficiency:
  - Use stratified sampling for multi-class ESI to maintain class distributions during splits and CV.
  - Prefer nested cross-validation for hyperparameter tuning to avoid leakage.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Inference rejected due to missing or invalid vitals:
  - Ensure all required vital fields are present and the latest snapshot is marked valid.
  - Validate that chief complaint is non-blank.
- No prediction persisted:
  - Confirm assessment exists and is ready for inference.
  - Verify model version exists and is active.
- XAI not rendering:
  - Ensure xai_explanation is stored with the prediction and accessible to the frontend renderer.

Operational checks:
- Use tests to validate readiness logic and end-to-end triage flow.
- Inspect stored predictions for completeness: probabilities, confidence, latency, and XAI.

**Section sources**
- [backend/tests/test_inference_readiness.py:49-117](file://backend/tests/test_inference_readiness.py#L49-L117)
- [backend/tests/test_patient_triage_flow.py:54-123](file://backend/tests/test_patient_triage_flow.py#L54-L123)
- [backend/app/repositories/emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)

## Conclusion
The system implements strong safeguards for model invocation through inference readiness validation and captures comprehensive prediction artifacts for evaluation and explainability. These foundations support rigorous performance measurement (accuracy, precision, recall, F1, AUC-ROC), robust validation strategies (cross-validation, train/test splits), statistical testing, benchmarking, fairness and bias assessments, and continuous monitoring with drift detection and automated retraining triggers.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Evaluation Methodology for Triage Prediction
- Metrics:
  - Accuracy: proportion of correct ESI predictions across all classes.
  - Precision per class: ratio of true positives to predicted positives for each ESI level.
  - Recall per class: ratio of true positives to actual positives for each ESI level.
  - F1-score per class: harmonic mean of precision and recall; macro/micro averages recommended for imbalanced ESI distributions.
  - AUC-ROC: one-vs-rest ROC curves per class; report macro-average AUC-ROC.
- Cross-validation:
  - Stratified k-fold CV to preserve ESI class ratios; use nested CV for hyperparameter selection.
- Train/test split:
  - Temporal split if data has time dependency; otherwise stratified random split.
- Statistical significance:
  - Compare models using paired tests (e.g., DeLong for AUC-ROC; McNemar for binary thresholds; bootstrap CIs for F1).
- Benchmarking:
  - Baselines: rule-based triage heuristics, logistic regression, naive majority class.
  - Industry standards: compare against published ESI prediction studies reporting similar metrics.

[No sources needed since this section provides general guidance]

### Fairness, Bias Detection, and Clinical Validity
- Fairness:
  - Disaggregate metrics by protected attributes (e.g., age groups, sex) to detect disparities.
  - Use calibration checks across subgroups to ensure equal reliability.
- Bias detection:
  - Analyze feature importance and SHAP values for proxy variables that may encode sensitive attributes.
- Clinical validity:
  - Align predictions with clinical guidelines; require human-in-the-loop review for critical cases.
  - Track override rates and reasons to assess model trustworthiness.

[No sources needed since this section provides general guidance]

### Continuous Evaluation, Drift Detection, and Retraining Triggers
- Continuous evaluation:
  - Monitor real-time metrics (precision, recall, F1, AUC-ROC) via dashboards; track latency and error rates.
- Drift detection:
  - Feature drift: population statistics tests (e.g., PSI, KS test) on vital signs and demographics.
  - Concept drift: performance decay on holdout windows; threshold-based alerts.
- Automated retraining:
  - Trigger retraining when:
    - AUC-ROC or macro-F1 drops below predefined thresholds over rolling windows.
    - PSI exceeds feature drift thresholds.
    - Error rate or latency degrades beyond acceptable bounds.
  - Versioned models and rollback procedures should be enforced.

[No sources needed since this section provides general guidance]