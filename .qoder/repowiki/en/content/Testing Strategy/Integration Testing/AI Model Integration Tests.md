# AI Model Integration Tests

<cite>
**Referenced Files in This Document**
- [inference_readiness.py](file://backend/app/validators/inference_readiness.py)
- [test_inference_readiness.py](file://backend/tests/test_inference_readiness.py)
- [emergency.py (schemas)](file://backend/app/schemas/emergency.py)
- [entities.py](file://backend/app/models/entities.py)
- [emergency.py (repository)](file://backend/app/repositories/emergency.py)
- [shap-waterfall.tsx](file://frontend/src/components/xai/shap-waterfall.tsx)
- [shap-waterfall.test.tsx](file://frontend/tests/shap-waterfall.test.tsx)
- [test_patient_triage_flow.py](file://backend/tests/test_patient_triage_flow.py)
- [conftest.py](file://backend/tests/conftest.py)
- [ci.yml](file://.github/workflows/ci.yml)
- [README.md (AI module)](file://ai/README.md)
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
This document provides comprehensive guidance for integration testing AI model features in the Emergency Department triage system. It focuses on:
- Inference readiness validation to ensure safe, complete inputs before model inference
- Prediction accuracy and confidence scoring validation
- Explainability testing with SHAP-based feature contributions
- Model versioning, A/B testing scenarios, and performance monitoring
- Utilities for model loading, inference pipeline validation, and error handling
- Guidelines for detecting model degradation, triggering retraining, and rolling back models

The repository includes backend validators, schemas, repositories, and tests that gate AI inference behind robust data quality checks, as well as a frontend component that visualizes SHAP explanations for clinical decision support.

## Project Structure
The AI-related testing surface spans:
- Backend validators and schemas that enforce inference readiness and define prediction contracts
- Repository logic that gates predictions against assessment readiness and model versions
- Frontend SHAP visualization and its unit tests
- CI configuration that runs key backend tests including inference readiness
- AI module documentation describing training, evaluation, and SHAP/XAI tooling

```mermaid
graph TB
subgraph "Backend"
V["Validators<br/>inference_readiness.py"]
S["Schemas<br/>emergency.py"]
R["Repository<br/>emergency.py"]
M["Models<br/>entities.py"]
end
subgraph "Frontend"
X["SHAP Waterfall<br/>shap-waterfall.tsx"]
XT["SHAP Tests<br/>shap-waterfall.test.tsx"]
end
subgraph "CI"
C["CI Pipeline<br/>ci.yml"]
end
subgraph "AI"
A["AI Module Docs<br/>ai/README.md"]
end
V --> R
S --> R
R --> M
X --> XT
C --> V
C --> XT
A --> R
```

**Diagram sources**
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [emergency.py (schemas):191-283](file://backend/app/schemas/emergency.py#L191-L283)
- [emergency.py (repository):306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [entities.py:136-166](file://backend/app/models/entities.py#L136-L166)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)
- [ci.yml:1-46](file://.github/workflows/ci.yml#L1-L46)
- [README.md (AI module):1-23](file://ai/README.md#L1-L23)

**Section sources**
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [emergency.py (schemas):191-283](file://backend/app/schemas/emergency.py#L191-L283)
- [emergency.py (repository):306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [entities.py:136-166](file://backend/app/models/entities.py#L136-L166)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)
- [ci.yml:1-46](file://.github/workflows/ci.yml#L1-L46)
- [README.md (AI module):1-23](file://ai/README.md#L1-L23)

## Core Components
- Inference Readiness Validator: Ensures assessments have required vital signs and valid status before allowing AI inference.
- Schemas: Define validated contracts for vital signs, triage assessments, model versions, and AI predictions, including constraints and validators.
- Repository: Enforces readiness at write time, validates model versions, persists predictions with audit trails, and guards state transitions.
- SHAP Waterfall UI: Renders cumulative feature contributions from stored explanations to support explainable clinical decisions.
- Tests: Validate readiness logic, schema constraints, repository gating, and UI rendering behavior.

Key responsibilities:
- Gate inference on data completeness and validity
- Persist predictions with confidence, probabilities, explanations, latency, and errors
- Visualize explanations for clinicians
- Provide automated test coverage across validator, schema, repository, and UI layers

**Section sources**
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [emergency.py (schemas):141-283](file://backend/app/schemas/emergency.py#L141-L283)
- [emergency.py (repository):306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [entities.py:136-166](file://backend/app/models/entities.py#L136-L166)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)

## Architecture Overview
The AI integration flow enforces strict data quality and traceability:
- Assessments must pass readiness checks before inference is allowed
- Predictions are persisted with model versioning, confidence, probabilities, explanations, and latency
- Frontend renders SHAP explanations derived from stored xai_explanation fields

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "FastAPI App"
participant Repo as "EmergencyRepository"
participant DB as "Database"
participant UI as "Frontend SHAP UI"
Client->>API : "Create triage assessment with vitals"
API->>Repo : "Persist assessment and vitals"
Repo->>DB : "Save records"
DB-->>Repo : "Success"
Repo-->>API : "Assessment ready_for_inference flag set"
Client->>API : "Request AI prediction (model_version_id)"
API->>Repo : "create_prediction(assessment_id, payload)"
Repo->>Repo : "Check assessment.ready_for_inference"
Repo->>DB : "Verify model_version exists"
Repo->>DB : "Insert ai_predictions with confidence, probabilities, xai_explanation, latency"
DB-->>Repo : "Prediction saved"
Repo-->>API : "Return prediction"
API-->>Client : "Prediction response"
Client->>UI : "Render SHAP waterfall from xai_explanation"
UI-->>Client : "Explainable ESI prediction"
```

**Diagram sources**
- [emergency.py (repository):306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [entities.py:136-166](file://backend/app/models/entities.py#L136-L166)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)

## Detailed Component Analysis

### Inference Readiness Validation
The readiness validator evaluates whether an assessment contains safe, complete inputs for AI inference by checking:
- Chief complaint presence
- Latest vital sign snapshot existence and validation status
- Required vital fields completeness

```mermaid
flowchart TD
Start(["evaluate_inference_readiness"]) --> CheckComplaint["Check chief_complaint not blank"]
CheckComplaint --> GetLatestVitals["Find latest vital_signs by measured_at"]
GetLatestVitals --> HasVitals{"Vitals present?"}
HasVitals --> |No| MarkMissing["Add 'vital_signs_missing' reason"] --> ReturnFalse["Return ready=False"]
HasVitals --> |Yes| CheckStatus["Check validation_status"]
CheckStatus --> StatusValid{"valid?"}
StatusValid --> |No| AddStatusReason["Add 'vital_signs_invalid' or 'vital_signs_incomplete'"] --> ReturnFalse
StatusValid --> |Yes| CheckFields["Check required vital fields"]
CheckFields --> AllPresent{"All fields present?"}
AllPresent --> |No| AddFieldReasons["Add missing field reasons"] --> ReturnFalse
AllPresent --> |Yes| ReturnTrue["Return ready=True"]
```

**Diagram sources**
- [inference_readiness.py:13-64](file://backend/app/validators/inference_readiness.py#L13-L64)

Testing strategies:
- Verify complete assessments return ready=True with no reasons
- Ensure client-provided readiness flags cannot override missing vitals
- Confirm invalid or incomplete snapshots block inference
- Validate that a later valid snapshot restores readiness
- Assert blank chief complaints are rejected

**Section sources**
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [test_inference_readiness.py:1-118](file://backend/tests/test_inference_readiness.py#L1-L118)

### Schema Constraints for AI Inputs and Outputs
Schemas enforce:
- Vital sign ranges and relationships (e.g., systolic >= diastolic)
- Assessment readiness properties based on vital completeness
- Model version metadata and artifact integrity
- AI prediction payloads requiring non-empty input snapshots, bounded confidence, and optional explanations/probabilities

Testing strategies:
- Validate partial or invalid vital snapshots are not considered ready
- Confirm schema rejects inconsistent blood pressure values
- Ensure AI prediction creation requires a non-empty input snapshot
- Test repository-level gating when assessments are not ready

**Section sources**
- [emergency.py (schemas):141-283](file://backend/app/schemas/emergency.py#L141-L283)
- [test_vital_signs_schema.py:46-89](file://backend/tests/test_vital_signs_schema.py#L46-L89)

### Repository Gating and Auditability
The repository enforces:
- Readiness check before creating predictions
- Existence verification of model versions
- Persistence of predictions with status, timestamps, confidence, probabilities, explanations, latency, and error fields
- Auditing of prediction saves with after-state capture

Testing strategies:
- Mock database to simulate assessments not ready and assert InvalidStateError
- Verify model version lookup occurs only after readiness check
- Confirm audit entries include predicted_esi and confidence
- Validate that ready_for_inference is updated upon successful prediction save

**Section sources**
- [emergency.py (repository):306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [entities.py:136-166](file://backend/app/models/entities.py#L136-L166)
- [test_vital_signs_schema.py:73-89](file://backend/tests/test_vital_signs_schema.py#L73-L89)

### SHAP Explanation Rendering and Testing
The frontend component renders cumulative SHAP contributions:
- Base value row
- Feature rows with positive/negative impacts
- Total contribution row
- Confidence display alongside predicted ESI

Testing strategies:
- Render empty explanation message when no features provided
- Assert predicted ESI and confidence percentage appear correctly
- Validate all expected rows render (base, features, total)
- Confirm computed totals match expected arithmetic

**Section sources**
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)

### End-to-End Triage Flow with AI Readiness
An end-to-end test demonstrates:
- Creating a patient and visit
- Submitting a triage assessment with vital signs
- Verifying response codes and stored vital sign values via a fake repository

Testing strategies:
- Use dependency overrides to isolate repository interactions
- Validate assessment_number increments and visit linkage
- Ensure vital signs are persisted and accessible for inference readiness

**Section sources**
- [test_patient_triage_flow.py:1-123](file://backend/tests/test_patient_triage_flow.py#L1-L123)
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)

## Dependency Analysis
Component coupling and cohesion:
- Validators depend on schemas for data structures
- Repositories depend on models and schemas; they enforce business rules around readiness and model versions
- Frontend SHAP component depends on stored xai_explanation structure
- CI orchestrates running critical tests including inference readiness

```mermaid
graph LR
S["Schemas<br/>emergency.py"] --> V["Validator<br/>inference_readiness.py"]
S --> R["Repository<br/>emergency.py"]
M["Models<br/>entities.py"] --> R
R --> DB[("Database")]
X["SHAP UI<br/>shap-waterfall.tsx"] --> DB
C["CI<br/>ci.yml"] --> V
C --> X
```

**Diagram sources**
- [emergency.py (schemas):191-283](file://backend/app/schemas/emergency.py#L191-L283)
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [emergency.py (repository):306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [entities.py:136-166](file://backend/app/models/entities.py#L136-L166)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [ci.yml:1-46](file://.github/workflows/ci.yml#L1-L46)

**Section sources**
- [emergency.py (schemas):191-283](file://backend/app/schemas/emergency.py#L191-L283)
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [emergency.py (repository):306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [entities.py:136-166](file://backend/app/models/entities.py#L136-L166)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [ci.yml:1-46](file://.github/workflows/ci.yml#L1-L46)

## Performance Considerations
- Keep readiness checks lightweight; rely on schema validations and minimal Python logic
- Persist latency_ms per prediction to monitor inference performance over time
- Avoid heavy computations in request paths; precompute SHAP explanations during model serving and store them
- Index frequently queried fields such as assessment_id and model_version_id for fast lookups
- Batch or queue inference jobs if model calls are expensive to prevent request timeouts

## Troubleshooting Guide
Common issues and diagnostics:
- Missing or invalid vital signs: Readiness validator returns explicit reasons; verify latest vital snapshot and validation_status
- Partial snapshots: Ensure all required vital fields are present; schema enforces ranges and relationships
- Model version not found: Repository raises resource not found; confirm model_version_id exists and is active
- Empty input snapshot: Schema validator rejects predictions without input_snapshot; ensure payload includes full feature set
- No SHAP explanation rendered: Frontend shows placeholder when features list is empty; verify xai_explanation stored in prediction

Operational checks:
- CI runs authentication and inference readiness tests; failures indicate regressions in validation or security
- Use audit logs to track prediction saves and changes to ready_for_inference

**Section sources**
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [emergency.py (schemas):141-283](file://backend/app/schemas/emergency.py#L141-L283)
- [emergency.py (repository):306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [ci.yml:1-46](file://.github/workflows/ci.yml#L1-L46)

## Conclusion
The system integrates robust AI model testing through layered validation, schema enforcement, repository gating, and frontend explainability. Readiness checks prevent unsafe inference, while predictions are fully audited with confidence, probabilities, explanations, and latency. SHAP visualization supports clinical transparency. The CI pipeline ensures continuous validation of critical components. These practices provide a strong foundation for reliable AI-powered triage in emergency care.

## Appendices

### Testing Strategies Summary
- Inference readiness: Validate completeness and validity of vital signs; assert readiness flags cannot be spoofed by clients
- Prediction accuracy and confidence: Store and validate confidence bounds; compare predicted ESI against ground truth in evaluation pipelines
- Explainability: Ensure SHAP explanations are stored and rendered; test UI behavior for empty and populated explanations
- Model versioning: Track model_name, version, algorithm, dataset, artifact URI, and SHA256; validate existence before inference
- A/B testing: Maintain multiple model versions; route traffic by model_version_id and measure outcomes per version
- Monitoring: Use latency_ms, confidence distributions, and error_code/error_message to detect degradation
- Retraining triggers: Monitor drift in confidence and accuracy; trigger retraining when thresholds breach
- Rollback procedures: Switch model_version_id to a previously validated version; revert predictions routing accordingly

**Section sources**
- [README.md (AI module):1-23](file://ai/README.md#L1-L23)
- [emergency.py (schemas):235-283](file://backend/app/schemas/emergency.py#L235-L283)
- [entities.py:136-166](file://backend/app/models/entities.py#L136-L166)
- [emergency.py (repository):306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)