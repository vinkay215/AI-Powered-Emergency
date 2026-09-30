# Triage Assessment and ESI Scoring

<cite>
**Referenced Files in This Document**
- [entities.py](file://backend/app/models/entities.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
- [emergency_repo.py](file://backend/app/repositories/emergency.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [encounters_api.py](file://backend/app/api/v1/endpoints/encounters.py)
- [triage_schema.ts](file://frontend/src/lib/triage-schema.ts)
- [vital_signs_section.tsx](file://frontend/src/components/intake/VitalSignsSection.tsx)
- [patient_intake_form.tsx](file://frontend/src/components/nurse/patient-intake-form.tsx)
- [nurse_triage_page.tsx](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx)
- [shap_waterfall.tsx](file://frontend/src/components/xai/shap-waterfall.tsx)
- [esi_badge.tsx](file://frontend/src/components/esi-badge.tsx)
- [api_client.ts](file://frontend/src/services/api.ts)
- [doctor_dashboard.tsx](file://frontend/src/app/doctor/page.tsx)
- [intake_validations.ts](file://frontend/src/lib/validations/intake.ts)
- [sequence_diagram.md](file://docs/architecture/SEQUENCE_DIAGRAM.md)
- [project_spec_database.md](file://PROJECT_SPEC_FOR_DATABASE.md)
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
This document explains the end-to-end triage assessment process and Emergency Severity Index (ESI) scoring system implemented in the application. It covers how nurses collect clinical data, how the system validates inputs, how AI predicts ESI levels with confidence scores and SHAP-based explanations, and how doctors review and finalize triage decisions. It also documents escalation procedures for critical patients and the workflow from initial intake through final determination.

## Project Structure
The triage workflow spans frontend intake forms, backend validation and persistence, AI prediction storage, and doctor review UI:
- Frontend collects patient demographics, chief complaint, vital signs, pain score, mental status, and medical history; it provides real-time warnings for unsafe vitals and renders SHAP explanations for AI predictions.
- Backend models define persistent entities for assessments, vital signs, AI predictions, model versions, clinical reviews, queue entries, alerts, and notifications.
- Schemas enforce input constraints and readiness rules for inference.
- Repositories implement transactional operations, including creating assessments, saving AI predictions, and recording clinical reviews.
- Services provide encounter lifecycle logic and completeness checks to determine when an assessment is ready for AI inference.
- API endpoints expose REST calls for encounters and related workflows.
- Documentation diagrams describe the overall sequence across roles and systems.

```mermaid
graph TB
subgraph "Frontend"
FE_Nurse["Nurse Intake & Triage Forms"]
FE_Doctor["Doctor Review Dashboard"]
FE_XAI["SHAP Waterfall Component"]
end
subgraph "Backend"
BE_Schema["Schemas & Validation"]
BE_Models["ORM Models"]
BE_Repo["Repository Layer"]
BE_Service["Encounter Service"]
BE_API["API Endpoints"]
end
subgraph "Data"
DB["PostgreSQL"]
end
FE_Nurse --> BE_API
FE_Doctor --> BE_API
FE_XAI --> FE_Doctor
BE_API --> BE_Service
BE_Service --> BE_Repo
BE_Repo --> DB
BE_Models --> DB
BE_Schema --> BE_Repo
```

**Diagram sources**
- [entities.py:103-166](file://backend/app/models/entities.py#L103-L166)
- [emergency.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)
- [emergency_repo.py:240-339](file://backend/app/repositories/emergency.py#L240-L339)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounters_api.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [shap_waterfall.tsx:61-180](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L180)

**Section sources**
- [entities.py:103-166](file://backend/app/models/entities.py#L103-L166)
- [emergency.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)
- [emergency_repo.py:240-339](file://backend/app/repositories/emergency.py#L240-L339)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounters_api.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [shap_waterfall.tsx:61-180](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L180)

## Core Components
- TriageAssessment: Stores chief complaint, symptom description, medical history, pain score, consciousness level, initial ESI, and a server-derived readiness flag for inference.
- VitalSign: Captures measured vitals per assessment with validation status and source.
- AiPrediction: Persists predicted ESI, confidence, input snapshot, class probabilities, SHAP explanation, latency, and error details.
- ClinicalReview: Records doctor’s decision to confirm or override AI ESI, with required reasons on overrides.
- QueueEntry: Encodes effective ESI, priority score, waiting time, and reassessment due time for dynamic prioritization.
- Alert/Notification: Support critical alerts and messaging channels for escalations.

These components underpin the triage workflow and ensure auditable, validated, and explainable decisions.

**Section sources**
- [entities.py:103-166](file://backend/app/models/entities.py#L103-L166)
- [emergency.py:252-305](file://backend/app/schemas/emergency.py#L252-L305)
- [emergency_repo.py:306-373](file://backend/app/repositories/emergency.py#L306-L373)

## Architecture Overview
The triage architecture orchestrates nurse intake, AI inference, doctor review, and queue management with strong validation and audit trails.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant FE as "Frontend"
participant API as "Backend API"
participant SVC as "Encounter Service"
participant REPO as "Repository"
participant DB as "Database"
participant XAI as "SHAP Renderer"
Nurse->>FE : Enter chief complaint + vitals
FE->>FE : Validate fields (Zod schemas)
FE->>API : POST create triage assessment
API->>SVC : Create encounter + set readiness
SVC->>REPO : Persist assessment + vitals
REPO->>DB : Save records
DB-->>REPO : Success
REPO-->>SVC : Assessment created
SVC-->>API : Assessment read
API-->>FE : Assessment ready_for_inference?
alt Ready
FE->>API : Submit AI prediction (predicted_esi, confidence, xai_explanation)
API->>REPO : Save AiPrediction
REPO->>DB : Persist prediction
DB-->>REPO : Success
REPO-->>API : Prediction saved
API-->>FE : Prediction result
FE->>XAI : Render SHAP waterfall
else Not ready
FE->>Nurse : Prompt to complete vitals
end
```

**Diagram sources**
- [triage_schema.ts:3-22](file://frontend/src/lib/triage-schema.ts#L3-L22)
- [intake_validations.ts:5-40](file://frontend/src/lib/validations/intake.ts#L5-L40)
- [emergency_repo.py:240-286](file://backend/app/repositories/emergency.py#L240-L286)
- [emergency_repo.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [shap_waterfall.tsx:61-180](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L180)

## Detailed Component Analysis

### Nurse Intake and Vitals Collection
- The intake form captures name, age, gender, arrival time, chief complaint, and vital signs (heart rate, respiratory rate, SpO₂, systolic/diastolic BP, temperature), plus pain score, mental status, and medical history.
- Client-side validation enforces ranges and required fields. Real-time warnings highlight unsafe values (e.g., low SpO₂, extreme heart rate).
- The triage page collects chief complaint and key vitals for quick entry and simulates submission flow.

```mermaid
flowchart TD
Start(["Nurse opens intake"]) --> Collect["Collect demographics<br/>chief complaint<br/>vitals"]
Collect --> Validate{"Client validation passes?"}
Validate --> |No| Fix["Show field errors<br/>and safety warnings"]
Validate --> |Yes| Submit["Submit assessment"]
Submit --> ServerCheck{"Server readiness check"}
ServerCheck --> |Incomplete| Prompt["Prompt to complete vitals"]
ServerCheck --> |Complete| Proceed["Proceed to AI inference"]
```

**Diagram sources**
- [triage_schema.ts:3-22](file://frontend/src/lib/triage-schema.ts#L3-L22)
- [vital_signs_section.tsx:72-94](file://frontend/src/components/intake/VitalSignsSection.tsx#L72-L94)
- [nurse_triage_page.tsx:17-26](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L17-L26)

**Section sources**
- [triage_schema.ts:3-22](file://frontend/src/lib/triage-schema.ts#L3-L22)
- [intake_validations.ts:5-40](file://frontend/src/lib/validations/intake.ts#L5-L40)
- [vital_signs_section.tsx:67-191](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L191)
- [nurse_triage_page.tsx:31-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L31-L79)

### Backend Validation and Readiness for Inference
- Schemas validate vital sign ranges and relationships (e.g., systolic ≥ diastolic).
- A method determines if a vital snapshot is complete for inference by checking that all required fields are present and valid.
- When creating an assessment, the server computes readiness based on stored vitals rather than trusting client hints.

```mermaid
flowchart TD
VS["VitalSignCreate payload"] --> Range["Validate numeric ranges"]
Range --> BPCheck{"BP consistent?"}
BPCheck --> |No| Error["Reject request"]
BPCheck --> |Yes| Complete{"All required fields present?"}
Complete --> |No| NotReady["Not ready for inference"]
Complete --> |Yes| Ready["Mark ready_for_inference = true"]
```

**Diagram sources**
- [emergency.py:141-183](file://backend/app/schemas/emergency.py#L141-L183)
- [emergency_repo.py:240-286](file://backend/app/repositories/emergency.py#L240-L286)

**Section sources**
- [emergency.py:141-183](file://backend/app/schemas/emergency.py#L141-L183)
- [emergency_repo.py:240-286](file://backend/app/repositories/emergency.py#L240-L286)

### AI Prediction Storage and Model Versioning
- AiPrediction stores predicted ESI (1–5), confidence (0–1), input snapshot, class probabilities, SHAP explanation, latency, and error metadata.
- ModelVersion tracks algorithm, dataset, artifact URI, and activation status.
- Repository ensures only completed, valid assessments can have predictions persisted and audits the operation.

```mermaid
classDiagram
class TriageAssessment {
+assessment_id
+visit_id
+chief_complaint
+pain_score
+consciousness_level
+initial_esi
+ready_for_inference
}
class AiPrediction {
+prediction_id
+assessment_id
+model_version_id
+predicted_esi
+confidence
+input_snapshot
+class_probabilities
+xai_explanation
+latency_ms
}
class ModelVersion {
+model_version_id
+model_name
+version
+algorithm
+artifact_uri
+status
}
TriageAssessment --> AiPrediction : "has many"
ModelVersion --> AiPrediction : "produces"
```

**Diagram sources**
- [entities.py:103-166](file://backend/app/models/entities.py#L103-L166)
- [emergency_repo.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)

**Section sources**
- [entities.py:103-166](file://backend/app/models/entities.py#L103-L166)
- [emergency_repo.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)

### Doctor Review and Final Determination
- ClinicalReview records whether the doctor confirmed or overrode the AI-predicted ESI. Overrides require a reason; confirmations must match the AI value.
- On review creation, the visit status transitions to awaiting_review, enabling downstream queue placement and bed assignment.

```mermaid
sequenceDiagram
participant Doc as "Doctor UI"
participant API as "Backend API"
participant REPO as "Repository"
participant DB as "Database"
Doc->>API : POST clinical review (decision, final_esi, reason)
API->>REPO : Validate state (succeeded prediction)
REPO->>DB : Save ClinicalReview
DB-->>REPO : Success
REPO->>DB : Update visit status to awaiting_review
DB-->>REPO : Success
REPO-->>API : Review saved
API-->>Doc : Confirmation
```

**Diagram sources**
- [emergency.py:286-305](file://backend/app/schemas/emergency.py#L286-L305)
- [emergency_repo.py:341-373](file://backend/app/repositories/emergency.py#L341-L373)

**Section sources**
- [emergency.py:286-305](file://backend/app/schemas/emergency.py#L286-L305)
- [emergency_repo.py:341-373](file://backend/app/repositories/emergency.py#L341-L373)

### SHAP-Based Explanations and Confidence Display
- The SHAP waterfall component visualizes feature contributions moving from a baseline to the final prediction, with color-coded impacts (positive increases urgency, negative decreases urgency).
- It displays predicted ESI and confidence percentage, and summarizes total contribution leading to the final ESI.

```mermaid
flowchart TD
Input["Features list with impact values"] --> Build["Build rows: base, features, total"]
Build --> Render["Render bars from baseline to cumulative"]
Render --> Output["Display predicted ESI + confidence + legend"]
```

**Diagram sources**
- [shap_waterfall.tsx:16-48](file://frontend/src/components/xai/shap-waterfall.tsx#L16-L48)
- [shap_waterfall.tsx:61-180](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L180)

**Section sources**
- [shap_waterfall.tsx:61-180](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L180)
- [doctor_dashboard.tsx:144-167](file://frontend/src/app/doctor/page.tsx#L144-L167)

### ESI Level Visualization
- The ESI badge component renders standardized labels and colors for ESI levels 1–5, supporting compact display modes.

**Section sources**
- [esi_badge.tsx:1-41](file://frontend/src/components/esi-badge.tsx#L1-L41)

### Encounter Service Completeness Logic
- The service creates or updates encounters, appends symptom and vital snapshots, and sets readiness flags based on completeness of the latest vital snapshot.

**Section sources**
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)

### API Endpoints for Encounters
- REST endpoints allow creating, retrieving, and updating encounters with role-based access control.

**Section sources**
- [encounters_api.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)

### Frontend API Client and Types
- The client defines typed requests/responses for triage assessments, AI predictions, clinical reviews, queue entries, beds, and alerts.
- It includes helper functions to call backend endpoints for creating assessments, saving predictions, reviewing predictions, and managing queues.

**Section sources**
- [api_client.ts:116-144](file://frontend/src/services/api.ts#L116-L144)
- [api_client.ts:159-199](file://frontend/src/services/api.ts#L159-L199)
- [api_client.ts:265-310](file://frontend/src/services/api.ts#L265-L310)

## Dependency Analysis
Key dependencies and coupling:
- Frontend forms depend on Zod schemas for validation and render SHAP components for explanations.
- Backend schemas constrain payloads and compute readiness for inference.
- Repository layer depends on ORM models and performs transactional writes with auditing.
- Encounter service encapsulates business rules for encounter lifecycle and completeness.
- API endpoints orchestrate requests into services and repositories.

```mermaid
graph LR
FE_Forms["Frontend Forms"] --> FE_Client["API Client"]
FE_Client --> BE_API["FastAPI Endpoints"]
BE_API --> BE_Service["Encounter Service"]
BE_Service --> BE_Repo["Repository"]
BE_Repo --> DB["PostgreSQL"]
FE_Dashboard["Doctor Dashboard"] --> FE_Client
FE_XAI["SHAP Waterfall"] --> FE_Dashboard
```

**Diagram sources**
- [triage_schema.ts:3-22](file://frontend/src/lib/triage-schema.ts#L3-L22)
- [api_client.ts:116-144](file://frontend/src/services/api.ts#L116-L144)
- [encounters_api.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [emergency_repo.py:240-339](file://backend/app/repositories/emergency.py#L240-L339)

**Section sources**
- [triage_schema.ts:3-22](file://frontend/src/lib/triage-schema.ts#L3-L22)
- [api_client.ts:116-144](file://frontend/src/services/api.ts#L116-L144)
- [encounters_api.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [emergency_repo.py:240-339](file://backend/app/repositories/emergency.py#L240-L339)

## Performance Considerations
- Ensure vital sign snapshots are complete before invoking AI inference to avoid unnecessary retries and latency.
- Use schema-level validations to fail fast on invalid inputs.
- Persist SHAP explanations alongside predictions to enable efficient rendering without recomputation.
- Monitor latency_ms in predictions to detect slow inference paths and consider fallback strategies.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Incomplete vitals: If ready_for_inference is false, prompt the nurse to complete all required vital fields.
- Invalid blood pressure: Reject payloads where systolic < diastolic; guide users to correct values.
- Failed AI inference: Check error_code and error_message in AiPrediction; log and notify staff; fall back to manual triage if necessary.
- Override validation errors: Ensure override reasons meet minimum length and that confirmed reviews do not include override reasons.

**Section sources**
- [emergency.py:155-163](file://backend/app/schemas/emergency.py#L155-L163)
- [emergency.py:252-266](file://backend/app/schemas/emergency.py#L252-L266)
- [emergency.py:286-305](file://backend/app/schemas/emergency.py#L286-L305)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)

## Conclusion
The system implements a robust triage workflow combining structured clinical intake, strict validation, AI-assisted ESI prediction with SHAP explanations, and clinician-driven final determinations. Nurses capture comprehensive data, the backend ensures data integrity and readiness for inference, and doctors review AI outputs to confirm or override with documented reasoning. Alerts and queue mechanisms support timely escalation for critical patients, while audit logs preserve accountability throughout the process.

[No sources needed since this section summarizes without analyzing specific files]