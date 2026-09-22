# AI Triage Prediction Review & Override

<cite>
**Referenced Files in This Document**
- [shap-waterfall.tsx](file://frontend/src/components/xai/shap-waterfall.tsx)
- [doctor page.tsx](file://frontend/src/app/doctor/page.tsx)
- [encounters endpoint](file://backend/app/api/v1/endpoints/encounters.py)
- [emergency repository](file://backend/app/repositories/emergency.py)
- [entities models](file://backend/app/models/entities.py)
- [encounter models](file://backend/app/models/encounter.py)
- [emergency schemas](file://backend/app/schemas/emergency.py)
- [database schema docs](file://docs/database/DATABASE_SCHEMA.md)
- [patient encounter data model docs](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md)
- [project spec database](file://PROJECT_SPEC_FOR_DATABASE.md)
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

## Introduction
This document explains the AI-powered triage prediction review and override system for emergency department workflows. It focuses on how clinicians can:
- Review AI-generated Emergency Severity Index (ESI) predictions with confidence scores
- Interpret SHAP-based Explainable AI (XAI) visualizations that show which clinical factors most influenced the prediction
- Exercise clinical judgment by overriding the AI recommendation, selecting an alternative ESI level, providing a justification, and confirming changes
- Understand when to trust AI recommendations versus when to rely on clinical judgment
- Maintain audit trails for all prediction modifications

The system is designed so that AI outputs are decision support, not final decisions. The clinician always confirms or overrides the AI suggestion, and every action is audited.

## Project Structure
The feature spans frontend UI, backend services, data models, and documentation:
- Frontend: Doctor dashboard displays AI prediction, confidence, and SHAP waterfall visualization; provides override selection and confirmation controls.
- Backend: Repository layer enforces business rules for reviews, updates visit status, and records audit events. Schemas validate inputs for predictions and clinical reviews.
- Data: Models define entities for AI predictions, clinical reviews, visits, assessments, vital signs, and audit events. Database documentation describes tables including triage predictions and decisions.

```mermaid
graph TB
subgraph "Frontend"
DPage["Doctor Page"]
XAI["SHAP Waterfall"]
end
subgraph "Backend"
Repo["Emergency Repository"]
Schema["Schemas"]
Entities["Entities Models"]
end
subgraph "Data"
DBSchema["Database Schema Docs"]
EncounterModels["Encounter Models"]
end
DPage --> XAI
DPage --> Repo
Repo --> Schema
Repo --> Entities
Entities --> DBSchema
Entities --> EncounterModels
```

**Diagram sources**
- [doctor page.tsx:144-167](file://frontend/src/app/doctor/page.tsx#L144-L167)
- [shap-waterfall.tsx:50-88](file://frontend/src/components/xai/shap-waterfall.tsx#L50-L88)
- [emergency repository:341-373](file://backend/app/repositories/emergency.py#L341-L373)
- [emergency schemas:252-306](file://backend/app/schemas/emergency.py#L252-L306)
- [entities models:151-178](file://backend/app/models/entities.py#L151-L178)
- [encounter models:119-131](file://backend/app/models/encounter.py#L119-L131)
- [database schema docs:140-167](file://docs/database/DATABASE_SCHEMA.md#L140-L167)

**Section sources**
- [doctor page.tsx:144-167](file://frontend/src/app/doctor/page.tsx#L144-L167)
- [shap-waterfall.tsx:50-88](file://frontend/src/components/xai/shap-waterfall.tsx#L50-L88)
- [emergency repository:341-373](file://backend/app/repositories/emergency.py#L341-L373)
- [emergency schemas:252-306](file://backend/app/schemas/emergency.py#L252-L306)
- [entities models:151-178](file://backend/app/models/entities.py#L151-L178)
- [encounter models:119-131](file://backend/app/models/encounter.py#L119-L131)
- [database schema docs:140-167](file://docs/database/DATABASE_SCHEMA.md#L140-L167)

## Core Components
- AI Prediction storage and retrieval:
  - Predictions include predicted ESI, confidence score, model version, input snapshot, class probabilities, XAI explanation, latency, and timestamps.
  - A separate legacy table also stores triage predictions with SHAP features for visualization.
- Clinical Review and Override:
  - Clinicians submit a review with decision type (confirmed or overridden), final ESI, and optional override reason.
  - Validation ensures confirmed reviews match AI ESI and overridden reviews change it; override reasons have minimum length.
- XAI Visualization:
  - SHAP waterfall shows base value, cumulative contributions per feature, and total contribution leading to predicted ESI.
  - Positive impacts push toward higher urgency; negative impacts reduce urgency.
- Audit Trail:
  - Every significant action creates an audit event capturing actor, entity, before/after state, and timestamp.

**Section sources**
- [entities models:151-178](file://backend/app/models/entities.py#L151-L178)
- [encounter models:119-131](file://backend/app/models/encounter.py#L119-L131)
- [emergency schemas:252-306](file://backend/app/schemas/emergency.py#L252-L306)
- [shap-waterfall.tsx:50-88](file://frontend/src/components/xai/shap-waterfall.tsx#L50-L88)
- [emergency repository:341-373](file://backend/app/repositories/emergency.py#L341-L373)
- [database schema docs:140-167](file://docs/database/DATABASE_SCHEMA.md#L140-L167)

## Architecture Overview
The workflow integrates UI, API, repository, and data layers:

```mermaid
sequenceDiagram
participant Doc as "Doctor"
participant FE as "Doctor Page"
participant API as "Encounters Endpoint"
participant Repo as "Emergency Repository"
participant DB as "Database"
Doc->>FE : View AI prediction + SHAP
FE->>API : Request encounter details
API->>Repo : Load assessment/prediction
Repo->>DB : Query entities
DB-->>Repo : Visit, assessment, prediction, vitals
Repo-->>API : Encounterd response
API-->>FE : JSON with AI ESI, confidence, SHAP
FE->>Doc : Display prediction, confidence, SHAP waterfall
Doc->>FE : Select ESI (override or confirm)
FE->>API : Submit clinical review
API->>Repo : Create review (validate)
Repo->>DB : Insert clinical review + update visit status
Repo->>DB : Write audit event
DB-->>Repo : Success
Repo-->>API : Review result
API-->>FE : Confirmation message
```

**Diagram sources**
- [doctor page.tsx:144-167](file://frontend/src/app/doctor/page.tsx#L144-L167)
- [encounters endpoint:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [emergency repository:341-373](file://backend/app/repositories/emergency.py#L341-L373)
- [entities models:151-178](file://backend/app/models/entities.py#L151-L178)

## Detailed Component Analysis

### SHAP Waterfall Visualization (XAI)
- Purpose: Show how each clinical factor contributed to the AI’s predicted ESI.
- Behavior:
  - Displays base value, per-feature impact bars, and total contribution.
  - Positive impacts increase urgency; negative impacts decrease urgency.
  - If no SHAP data exists, a placeholder indicates unavailability.
- Inputs: Feature list with names and numeric impacts; predicted ESI; optional confidence.
- Output: Visual waterfall chart with labeled contributions and totals.

```mermaid
flowchart TD
Start(["Render SHAP Waterfall"]) --> CheckFeatures{"Features present?"}
CheckFeatures --> |No| Placeholder["Show 'no explanation' message"]
CheckFeatures --> |Yes| BuildRows["Build rows: base, features, total"]
BuildRows --> ComputeScale["Compute min/max and zero line"]
ComputeScale --> RenderBars["Render feature bars with direction"]
RenderBars --> ShowTotal["Display total contribution and predicted ESI"]
ShowTotal --> End(["Done"])
```

**Diagram sources**
- [shap-waterfall.tsx:16-48](file://frontend/src/components/xai/shap-waterfall.tsx#L16-L48)
- [shap-waterfall.tsx:61-88](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L88)
- [shap-waterfall.tsx:90-177](file://frontend/src/components/xai/shap-waterfall.tsx#L90-L177)

**Section sources**
- [shap-waterfall.tsx:16-48](file://frontend/src/components/xai/shap-waterfall.tsx#L16-L48)
- [shap-waterfall.tsx:50-88](file://frontend/src/components/xai/shap-waterfall.tsx#L50-L88)
- [shap-waterfall.tsx:90-177](file://frontend/src/components/xai/shap-waterfall.tsx#L90-L177)

### Doctor Dashboard Interaction
- Displays current patient queue sorted by effective ESI and wait time.
- For selected patient:
  - Shows AI-predicted ESI and confidence.
  - Renders SHAP waterfall to explain top contributing features.
  - Provides buttons to select an alternative ESI level (override) or confirm the AI suggestion.
  - Allows resetting to AI suggestion if needed.

```mermaid
sequenceDiagram
participant Doc as "Doctor"
participant FE as "Doctor Page"
participant Store as "Bed Store"
Doc->>FE : Open doctor dashboard
FE->>Store : Load active patients
Store-->>FE : Queue with AI ESI, confidence, SHAP
Doc->>FE : Select patient
FE->>FE : Render prediction + SHAP
Doc->>FE : Choose ESI level (override or confirm)
FE->>Store : Update ESI locally
Store-->>FE : Result OK or error
FE->>Doc : Show confirmation note or error
```

**Diagram sources**
- [doctor page.tsx:17-43](file://frontend/src/app/doctor/page.tsx#L17-L43)
- [doctor page.tsx:144-167](file://frontend/src/app/doctor/page.tsx#L144-L167)
- [doctor page.tsx:169-212](file://frontend/src/app/doctor/page.tsx#L169-L212)

**Section sources**
- [doctor page.tsx:17-43](file://frontend/src/app/doctor/page.tsx#L17-L43)
- [doctor page.tsx:144-167](file://frontend/src/app/doctor/page.tsx#L144-L167)
- [doctor page.tsx:169-212](file://frontend/src/app/doctor/page.tsx#L169-L212)

### Backend Review Workflow and Validation
- Creating a clinical review:
  - Validates that the associated AI prediction exists and succeeded.
  - Enforces business rules:
    - Confirmed review must keep the AI ESI.
    - Overridden review must change the AI ESI.
  - Persists the review and updates the visit status to awaiting review.
  - Writes an audit event capturing actor, entity, and after-state.
- Input validation:
  - Decision types are restricted to confirmed or overridden.
  - Final ESI must be within valid range.
  - Override reason required and validated for minimum length when overriding.

```mermaid
flowchart TD
Start(["Create Clinical Review"]) --> FindPrediction["Load AI prediction"]
FindPrediction --> ValidState{"Prediction succeeded<br/>and has ESI?"}
ValidState --> |No| ErrorInvalid["Raise invalid state error"]
ValidState --> |Yes| ValidatePayload["Validate decision and final ESI"]
ValidatePayload --> Rules{"Rules pass?"}
Rules --> |No| ErrorValidation["Raise validation error"]
Rules --> |Yes| PersistReview["Insert review + update visit status"]
PersistReview --> Audit["Write audit event"]
Audit --> Commit["Commit transaction"]
Commit --> Return["Return review"]
```

**Diagram sources**
- [emergency repository:341-373](file://backend/app/repositories/emergency.py#L341-L373)
- [emergency schemas:286-306](file://backend/app/schemas/emergency.py#L286-L306)

**Section sources**
- [emergency repository:341-373](file://backend/app/repositories/emergency.py#L341-L373)
- [emergency schemas:286-306](file://backend/app/schemas/emergency.py#L286-L306)

### Data Model Relationships
- AI predictions store model output and XAI explanations alongside confidence and latency.
- Clinical reviews link to a specific prediction and capture the clinician’s decision and final ESI.
- Visits track overall status transitions during triage and review.
- Legacy triage predictions table supports SHAP feature visualization.

```mermaid
erDiagram
ED_VISITS ||--o{ TRIAGE_ASSESSMENTS : "has"
TRIAGE_ASSESSMENTS ||--o{ VITAL_SIGNS : "records"
TRIAGE_ASSESSMENTS ||--o{ AI_PREDICTIONS : "receives"
AI_PREDICTIONS ||--|| CLINICAL_REVIEWS : "reviewed_by"
ED_VISITS ||--o{ QUEUE_ENTRIES : "queued"
```

**Diagram sources**
- [entities models:88-118](file://backend/app/models/entities.py#L88-L118)
- [entities models:151-178](file://backend/app/models/entities.py#L151-L178)
- [encounter models:43-75](file://backend/app/models/encounter.py#L43-L75)
- [encounter models:85-145](file://backend/app/models/encounter.py#L85-L145)

**Section sources**
- [entities models:88-118](file://backend/app/models/entities.py#L88-L118)
- [entities models:151-178](file://backend/app/models/entities.py#L151-L178)
- [encounter models:43-75](file://backend/app/models/encounter.py#L43-L75)
- [encounter models:85-145](file://backend/app/models/encounter.py#L85-L145)

## Dependency Analysis
- Frontend depends on:
  - SHAP component for XAI visualization
  - Bed store for local state management of ESI and patient queue
- Backend depends on:
  - Repository for transactional operations and validation
  - Schemas for request/response contracts
  - Entities for ORM mappings
- Data layer depends on:
  - PostgreSQL schema definitions and migrations
  - Audit logging for compliance and traceability

```mermaid
graph LR
FE["Doctor Page"] --> XAI["SHAP Waterfall"]
FE --> Repo["Emergency Repository"]
Repo --> Schema["Schemas"]
Repo --> Entities["Entities Models"]
Entities --> DBDocs["Database Schema Docs"]
```

**Diagram sources**
- [doctor page.tsx:144-167](file://frontend/src/app/doctor/page.tsx#L144-L167)
- [shap-waterfall.tsx:50-88](file://frontend/src/components/xai/shap-waterfall.tsx#L50-L88)
- [emergency repository:341-373](file://backend/app/repositories/emergency.py#L341-L373)
- [emergency schemas:252-306](file://backend/app/schemas/emergency.py#L252-L306)
- [entities models:151-178](file://backend/app/models/entities.py#L151-L178)

**Section sources**
- [doctor page.tsx:144-167](file://frontend/src/app/doctor/page.tsx#L144-L167)
- [shap-waterfall.tsx:50-88](file://frontend/src/components/xai/shap-waterfall.tsx#L50-L88)
- [emergency repository:341-373](file://backend/app/repositories/emergency.py#L341-L373)
- [emergency schemas:252-306](file://backend/app/schemas/emergency.py#L252-L306)
- [entities models:151-178](file://backend/app/models/entities.py#L151-L178)

## Performance Considerations
- Inference readiness:
  - Predictions require complete and valid vital sign snapshots; incomplete data prevents inference.
- Latency tracking:
  - Predictions record inference latency to monitor performance.
- UI responsiveness:
  - SHAP rendering uses lightweight components without heavy chart libraries to maintain performance.
- Transaction safety:
  - Reviews and audits are committed atomically to ensure consistency.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- No SHAP explanation available:
  - The UI will display a placeholder indicating no explanation for the case. Ensure the prediction includes XAI explanation data.
- Invalid review submission:
  - Confirmed review must match AI ESI; overridden review must change AI ESI. Adjust final ESI accordingly.
  - Override reason must meet minimum length requirements when overriding.
- Prediction not ready:
  - Ensure vital signs are complete and marked valid before creating a prediction.
- Audit visibility:
  - Confirm that audit events are written for reviews and other critical actions.

**Section sources**
- [shap-waterfall.tsx:72-83](file://frontend/src/components/xai/shap-waterfall.tsx#L72-L83)
- [emergency schemas:286-306](file://backend/app/schemas/emergency.py#L286-L306)
- [emergency repository:341-373](file://backend/app/repositories/emergency.py#L341-L373)
- [patient encounter data model docs:36-60](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L36-L60)

## Conclusion
The AI-powered triage prediction review and override system provides clinicians with transparent decision support through confidence scores and SHAP-based explanations. It enforces safe, auditable workflows where doctors can confirm or override AI suggestions with clear justifications. The architecture separates concerns across frontend visualization, backend validation, and persistent data, ensuring reliability, transparency, and compliance.

[No sources needed since this section summarizes without analyzing specific files]