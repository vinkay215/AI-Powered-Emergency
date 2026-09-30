# Explainable AI (XAI)

<cite>
**Referenced Files in This Document**
- [ai/README.md](file://ai/README.md)
- [backend/app/models/entities.py](file://backend/app/models/entities.py)
- [backend/app/services/encounter_service.py](file://backend/app/services/encounter_service.py)
- [backend/app/api/v1/endpoints/encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [frontend/src/components/xai/shap-waterfall.tsx](file://frontend/src/components/xai/shap-waterfall.tsx)
- [frontend/tests/shap-waterfall.test.tsx](file://frontend/tests/shap-waterfall.test.tsx)
- [frontend/src/types/index.ts](file://frontend/src/types/index.ts)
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
This document explains the Explainable AI (XAI) features that provide model interpretability and clinical validation for emergency triage. It focuses on SHAP (SHapley Additive exPlanations) integration, how feature importance scores are generated and stored, and how explanations are visualized to support clinician review and override decisions. It also covers notebook-based exploration tools used for debugging and explanation analysis, and provides guidelines for validating explanations against clinical expertise while maintaining transparency and regulatory compliance.

## Project Structure
The XAI capability spans three layers:
- AI layer: notebooks and evaluation scripts that compute SHAP values and produce explanation artifacts.
- Backend layer: data models and services that persist predictions and their explanations, and expose encounter data to the frontend.
- Frontend layer: a React component that renders SHAP waterfall plots to help doctors understand individual patient explanations.

```mermaid
graph TB
subgraph "AI Layer"
NB["Notebooks<br/>Feature engineering & SHAP"]
EVAL["Evaluation & Metrics"]
end
subgraph "Backend"
API["Encounters API"]
SVC["Encounter Service"]
DB["PostgreSQL<br/>ai_predictions.xai_explanation"]
end
subgraph "Frontend"
UI["ShapWaterfall Component"]
TYPES["Shared Types"]
end
NB --> EVAL
EVAL --> DB
API --> SVC
SVC --> DB
API --> UI
UI --> TYPES
```

**Diagram sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)
- [backend/app/models/entities.py:151-167](file://backend/app/models/entities.py#L151-L167)
- [backend/app/api/v1/endpoints/encounters.py:17-43](file://backend/app/api/v1/endpoints/encounters.py#L17-L43)
- [backend/app/services/encounter_service.py:67-76](file://backend/app/services/encounter_service.py#L67-L76)
- [frontend/src/components/xai/shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [frontend/src/types/index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)

**Section sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)
- [backend/app/models/entities.py:151-167](file://backend/app/models/entities.py#L151-L167)
- [backend/app/api/v1/endpoints/encounters.py:17-43](file://backend/app/api/v1/endpoints/encounters.py#L17-L43)
- [backend/app/services/encounter_service.py:67-76](file://backend/app/services/encounter_service.py#L67-L76)
- [frontend/src/components/xai/shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [frontend/src/types/index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)

## Core Components
- SHAP computation and storage: The AI layer computes SHAP feature contributions and stores them in the ai_predictions table under xai_explanation JSONB. Predictions include predicted_esi, confidence, class_probabilities, input_snapshot, latency, and error metadata.
- Encounter service: Loads encounters with related predictions and vital signs, enabling downstream components to access both clinical data and AI outputs.
- Frontend SHAP visualization: A pure CSS/SVG-free waterfall chart that renders per-patient SHAP contributions, showing base value, cumulative impact per feature, and total contribution leading to the predicted ESI level.

Key responsibilities:
- Generate and persist SHAP explanations alongside predictions.
- Expose encounter details including predictions and vital signs.
- Render interpretable visualizations for clinicians.

**Section sources**
- [backend/app/models/entities.py:151-167](file://backend/app/models/entities.py#L151-L167)
- [backend/app/services/encounter_service.py:67-76](file://backend/app/services/encounter_service.py#L67-L76)
- [frontend/src/components/xai/shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)

## Architecture Overview
The XAI flow integrates model inference, explanation generation, persistence, and clinician-facing visualization:

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant API as "Encounters API"
participant Svc as "EncounterService"
participant DB as "PostgreSQL"
participant AI as "AI Pipeline / Notebooks"
participant FE as "ShapWaterfall"
Nurse->>API : Create/update encounter
API->>Svc : create_patient_encounter / update_encounter
Svc->>DB : Persist encounter, vitals, flags
Svc-->>API : Encounter with is_ready_for_inference
API-->>Nurse : Encounter response
Note over AI,DB : When ready, AI pipeline runs and writes prediction + SHAP
AI->>DB : Insert ai_predictions (predicted_esi, confidence, xai_explanation)
Nurse->>API : GET encounter by id
API->>Svc : get_encounter_by_id
Svc->>DB : Load encounter + predictions
DB-->>Svc : Encounter + predictions
Svc-->>API : EncounterResponse
API-->>FE : Encounter payload (includes predictions)
FE->>FE : Render ShapWaterfall from xai_explanation
```

**Diagram sources**
- [backend/app/api/v1/endpoints/encounters.py:17-43](file://backend/app/api/v1/endpoints/encounters.py#L17-L43)
- [backend/app/services/encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [backend/app/services/encounter_service.py:152-160](file://backend/app/services/encounter_service.py#L152-L160)
- [backend/app/models/entities.py:151-167](file://backend/app/models/entities.py#L151-L167)
- [frontend/src/components/xai/shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)

## Detailed Component Analysis

### SHAP Waterfall Visualization (Frontend)
The ShapWaterfall component renders an interpretable waterfall plot of SHAP contributions for a single patient. It accepts a list of features with numeric impacts, the predicted ESI level, and optional confidence. It builds rows representing base value, each feature’s contribution, and the total, then draws bars proportional to cumulative SHAP values. Positive impacts push toward higher urgency; negative impacts reduce urgency.

```mermaid
flowchart TD
Start(["Render ShapWaterfall"]) --> CheckFeatures{"features length > 0?"}
CheckFeatures -- "No" --> ShowEmpty["Show 'No SHAP explanation yet' message"]
CheckFeatures -- "Yes" --> BuildRows["Build rows:<br/>base, features, total"]
BuildRows --> ComputeScale["Compute min/max and zero line"]
ComputeScale --> DrawBars["Draw bars per row<br/>positive/negative color"]
DrawBars --> ShowSummary["Display predicted ESI and confidence"]
ShowSummary --> End(["Component rendered"])
```

**Diagram sources**
- [frontend/src/components/xai/shap-waterfall.tsx:16-48](file://frontend/src/components/xai/shap-waterfall.tsx#L16-L48)
- [frontend/src/components/xai/shap-waterfall.tsx:61-181](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L181)

Usage notes:
- Input format: array of { feature: string, impact: number }.
- Output: visual waterfall plus textual summary indicating predicted ESI and confidence if provided.
- Empty state: displays a user-friendly message when no SHAP data is available.

Validation:
- Tests verify empty-state messaging, header rendering with predicted ESI and confidence, and presence of base value, feature labels, and total contribution.

**Section sources**
- [frontend/src/components/xai/shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [frontend/tests/shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)

### Data Model for Predictions and Explanations
Predictions and their explanations are persisted in the ai_predictions table. Key fields relevant to XAI:
- predicted_esi: integer ESI level predicted by the model.
- confidence: decimal confidence score.
- xai_explanation: JSONB containing SHAP feature contributions and metadata.
- input_snapshot: JSONB capturing the inputs used for the prediction.
- class_probabilities: JSONB with per-class probabilities.
- latency_ms, error_code, error_message: operational metadata.

Clinical review linkage:
- The clinical_reviews table records doctor decisions, final ESI, and override reasons tied to a specific prediction.

**Section sources**
- [backend/app/models/entities.py:151-178](file://backend/app/models/entities.py#L151-L178)

### Backend Encounters API and Service
The encounters API exposes endpoints to create, retrieve, and update emergency encounters. The service:
- Creates encounters and links patients, symptoms, and vital signs.
- Marks encounters as ready for inference when vital signs are complete.
- Retrieves encounters with eager-loaded predictions and queue entries.

These capabilities enable the frontend to present both clinical context and AI outputs together.

**Section sources**
- [backend/app/api/v1/endpoints/encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [backend/app/services/encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [backend/app/services/encounter_service.py:152-160](file://backend/app/services/encounter_service.py#L152-L160)

### Shared Types and UI Integration
The frontend uses shared types to represent ESI levels and roles, ensuring consistent typing across components and services. These types support rendering and logic around triage states and user roles.

**Section sources**
- [frontend/src/types/index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)

## Dependency Analysis
The XAI subsystem depends on:
- AI notebooks and evaluation scripts to generate SHAP explanations and store them in the database.
- Backend models and services to persist and serve encounter data along with predictions.
- Frontend components to visualize SHAP outputs for clinician review.

```mermaid
graph LR
NB["AI Notebooks"] --> DB["ai_predictions.xai_explanation"]
API["Encounters API"] --> SVC["EncounterService"]
SVC --> DB
API --> FE["ShapWaterfall"]
FE --> TYPES["Shared Types"]
```

**Diagram sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)
- [backend/app/models/entities.py:151-167](file://backend/app/models/entities.py#L151-L167)
- [backend/app/api/v1/endpoints/encounters.py:17-43](file://backend/app/api/v1/endpoints/encounters.py#L17-L43)
- [backend/app/services/encounter_service.py:67-76](file://backend/app/services/encounter_service.py#L67-L76)
- [frontend/src/components/xai/shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [frontend/src/types/index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)

**Section sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)
- [backend/app/models/entities.py:151-167](file://backend/app/models/entities.py#L151-L167)
- [backend/app/api/v1/endpoints/encounters.py:17-43](file://backend/app/api/v1/endpoints/encounters.py#L17-L43)
- [backend/app/services/encounter_service.py:67-76](file://backend/app/services/encounter_service.py#L67-L76)
- [frontend/src/components/xai/shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [frontend/src/types/index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)

## Performance Considerations
- SHAP computation can be expensive; ensure it runs asynchronously or off the critical path for encounter creation.
- Cache or paginate large explanation payloads if needed.
- Use minimal payloads in the frontend; only render necessary features for the current view.
- Monitor latency_ms and error fields in predictions to detect performance regressions or failures.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- No SHAP explanation displayed:
  - Verify that xai_explanation exists for the prediction and contains expected feature keys.
  - Ensure the encounter is marked ready for inference and that the AI pipeline has run.
- Incorrect or missing confidence:
  - Confirm that confidence is populated in ai_predictions and passed through to the frontend.
- Rendering errors in waterfall:
  - Validate that features array is non-empty and each item includes a numeric impact.
  - Check tests to confirm expected behavior for empty and populated states.

Operational checks:
- Inspect ai_predictions.error_code and error_message for pipeline failures.
- Review encounter updates to ensure vital signs completeness triggers inference readiness.

**Section sources**
- [backend/app/models/entities.py:151-167](file://backend/app/models/entities.py#L151-L167)
- [backend/app/services/encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [frontend/tests/shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)

## Conclusion
The XAI system integrates SHAP-based explanations into the emergency triage workflow. Predictions and SHAP outputs are persisted in the database and surfaced to clinicians via a clear waterfall visualization. This supports transparent decision-making, enables doctor review and override, and provides a foundation for ongoing validation and compliance. Notebook-based tools facilitate debugging and explanation analysis, while robust backend models and services ensure reliable data flow from AI to frontend.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Guidelines for Validating Explanations Against Clinical Expertise
- Establish a review process where clinicians evaluate SHAP explanations for plausibility and consistency with medical knowledge.
- Track overrides in clinical_reviews with explicit reasons to build an audit trail.
- Periodically sample cases to assess whether top SHAP features align with clinical reasoning.
- Maintain versioned model artifacts and explanations to enable reproducibility and traceability.

[No sources needed since this section provides general guidance]

### Regulatory Compliance and Transparency
- Store input snapshots and explanations to support audits and post-hoc reviews.
- Log latency and errors to demonstrate reliability and performance.
- Provide clinicians with clear UI cues about prediction confidence and explanation availability.
- Ensure role-based access controls protect sensitive health information.

[No sources needed since this section provides general guidance]

### Notebook-Based Exploration Tools
- Use notebooks in the AI layer to explore feature distributions, train models, compute SHAP values, and evaluate metrics.
- Save explanation artifacts to the database for production use and further analysis.
- Leverage evaluation scripts to compare models and track improvements in accuracy and explainability.

**Section sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)