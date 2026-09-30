# Doctor Interface

<cite>
**Referenced Files in This Document**
- [page.tsx](file://frontend/src/app/doctor/page.tsx)
- [dashboard/page.tsx](file://frontend/src/app/doctor/dashboard/page.tsx)
- [ed-stays/[stayId]/page.tsx](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx)
- [patient-care-panel.tsx](file://frontend/src/components/patient-care-panel.tsx)
- [shap-waterfall.tsx](file://frontend/src/components/xai/shap-waterfall.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [index.ts](file://frontend/src/types/index.ts)
- [mock-data.ts](file://frontend/src/lib/mock-data.ts)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [encounter.py](file://backend/app/models/encounter.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
- [entities.py](file://backend/app/models/entities.py)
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
This document explains the doctor interface for clinical decision-making and patient management in an Emergency Department (ED) system. It covers:
- Patient dashboard for reviewing assigned cases, AI predictions, and clinical data summaries
- Patient care panel for bed assignment, ESI triage updates, and disposition planning
- AI prediction review with SHAP explanations and confidence scoring visualization
- Disposition planning for discharge, admission, or transfer decisions
- Diagnostic tools, medication ordering, and order entry workflows
- Clinical decision support integration, evidence-based practice guidance, and doctor-nurse collaboration features
- Override capabilities for AI recommendations and integration of clinical judgment

## Project Structure
The doctor-facing experience is implemented as a Next.js frontend with shared components and a state store, backed by a FastAPI backend that exposes encounter and triage APIs and persists data to PostgreSQL.

```mermaid
graph TB
subgraph "Frontend"
D["Doctor Dashboard<br/>/doctor/dashboard"]
P["Doctor Stay Detail<br/>/doctor/ed-stays/[stayId]"]
PCP["Patient Care Panel<br/>/components/patient-care-panel.tsx"]
XAI["SHAP Waterfall<br/>/components/xai/shap-waterfall.tsx"]
Store["Bed Store<br/>/lib/bed-store.tsx"]
end
subgraph "Backend"
API["Encounters API<br/>/api/v1/endpoints/encounters.py"]
SVC["Encounter Service<br/>/services/encounter_service.py"]
ORM["ORM Models<br/>/models/encounter.py"]
SCHEM["Schemas<br/>/schemas/emergency.py"]
DB["PostgreSQL"]
end
D --> Store
P --> Store
PCP --> Store
Store --> API
API --> SVC
SVC --> ORM
ORM --> DB
P --> XAI
```

**Diagram sources**
- [dashboard/page.tsx:1-125](file://frontend/src/app/doctor/dashboard/page.tsx#L1-L125)
- [ed-stays/[stayId]/page.tsx:1-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L1-L210)
- [patient-care-panel.tsx:1-307](file://frontend/src/components/patient-care-panel.tsx#L1-L307)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)

**Section sources**
- [dashboard/page.tsx:1-125](file://frontend/src/app/doctor/dashboard/page.tsx#L1-L125)
- [ed-stays/[stayId]/page.tsx:1-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L1-L210)
- [patient-care-panel.tsx:1-307](file://frontend/src/components/patient-care-panel.tsx#L1-L307)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)

## Core Components
- Doctor Dashboard: Displays a prioritized queue of active patients sorted by ESI and wait time; provides quick actions to open detailed examination and XAI views.
- Doctor Stay Detail: Shows patient vitals, AI-predicted ESI with confidence, SHAP waterfall explanation, and override controls to confirm or adjust ESI.
- Patient Care Panel: Central hub for bed assignment/release, ESI updates, and completing ED visits with disposition selection.
- Bed Store: Client-side state for beds and patients, including validation and transitions for assignments, releases, ESI updates, and visit completion.
- SHAP Waterfall: Visualizes feature contributions to the AI prediction with cumulative bars and confidence display.
- Backend Encounters API: Provides endpoints to create, read, and update encounters, persisting vital signs, symptoms, and inference readiness.

**Section sources**
- [dashboard/page.tsx:1-125](file://frontend/src/app/doctor/dashboard/page.tsx#L1-L125)
- [ed-stays/[stayId]/page.tsx:1-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L1-L210)
- [patient-care-panel.tsx:1-307](file://frontend/src/components/patient-care-panel.tsx#L1-L307)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)

## Architecture Overview
The doctor interface integrates real-time patient queues, AI-driven triage, explainability, and disposition workflows. The frontend uses a local state store for responsiveness and communicates with the backend via REST endpoints for persistent operations.

```mermaid
sequenceDiagram
participant Doc as "Doctor UI"
participant Store as "Bed Store"
participant API as "Encounters API"
participant Svc as "Encounter Service"
participant ORM as "ORM Models"
participant DB as "PostgreSQL"
Doc->>Store : Select patient / view details
Store-->>Doc : Vitals, AI ESI, SHAP, Queue
Doc->>Store : Update ESI / Assign Bed / Complete Visit
Store->>API : POST/PATCH encounters (if needed)
API->>Svc : Create/Update Encounter
Svc->>ORM : Persist changes
ORM->>DB : Write records
DB-->>ORM : Ack
ORM-->>Svc : Entity
Svc-->>API : Response
API-->>Store : Success/Failure
Store-->>Doc : Updated UI state
```

**Diagram sources**
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)

## Detailed Component Analysis

### Doctor Dashboard
- Presents a prioritized list of active patients based on current ESI and waiting time.
- Each row shows patient identifiers, chief complaint, wait time, bed location, AI ESI badge, and an action to open the stay detail for examination and XAI review.
- Critical cases (ESI 1–2) are visually highlighted to draw attention.

```mermaid
flowchart TD
Start(["Open Doctor Dashboard"]) --> LoadQueue["Load Active Patients"]
LoadQueue --> Sort["Sort by ESI then Wait Time"]
Sort --> Render["Render Queue Table"]
Render --> Action{"Click 'Examine & View XAI'?"}
Action --> |Yes| Navigate["Navigate to Stay Detail"]
Action --> |No| End(["Idle"])
Navigate --> End
```

**Diagram sources**
- [dashboard/page.tsx:1-125](file://frontend/src/app/doctor/dashboard/page.tsx#L1-L125)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)

**Section sources**
- [dashboard/page.tsx:1-125](file://frontend/src/app/doctor/dashboard/page.tsx#L1-L125)

### Doctor Stay Detail (Examination and AI Review)
- Displays patient demographics, vitals, AI-predicted ESI, and confidence score.
- Includes a SHAP waterfall to explain feature contributions toward the predicted ESI.
- Allows overriding the AI ESI with a required reason when different from the AI suggestion; confirms and navigates back to the queue.

```mermaid
sequenceDiagram
participant UI as "Stay Detail UI"
participant Store as "Bed Store"
participant XAI as "SHAP Waterfall"
UI->>Store : Fetch selected patient
Store-->>UI : Patient record (vitals, aiEsi, shap, confidence)
UI->>XAI : Render SHAP features + confidence
UI->>Store : Confirm ESI (override or accept)
Store-->>UI : Success toast + navigate back
```

**Diagram sources**
- [ed-stays/[stayId]/page.tsx:1-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L1-L210)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)

**Section sources**
- [ed-stays/[stayId]/page.tsx:1-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L1-L210)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)

### Patient Care Panel (Bed Management, ESI Updates, Disposition)
- Selects an active patient and assigns/releases ED beds with validation.
- Updates ESI levels per clinical status.
- Completes ED visits with a disposition choice (discharged home, admitted, transferred, left AMA, deceased).

```mermaid
flowchart TD
A["Select Patient"] --> B{"Assign Bed?"}
B --> |Yes| C["Validate Bed Availability"]
C --> D["Set Bed Status = Occupied"]
D --> E["Update Patient.bedId"]
B --> |No| F{"Release Bed?"}
F --> |Yes| G["Set Bed Status = Available"]
G --> H["Clear Patient.bedId"]
F --> |No| I{"Update ESI?"}
I --> |Yes| J["Set Confirmed ESI"]
I --> |No| K{"Complete Visit?"}
K --> |Yes| L["Set Status = Completed<br/>Record Disposition"]
K --> |No| M["End"]
```

**Diagram sources**
- [patient-care-panel.tsx:1-307](file://frontend/src/components/patient-care-panel.tsx#L1-L307)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)

**Section sources**
- [patient-care-panel.tsx:1-307](file://frontend/src/components/patient-care-panel.tsx#L1-L307)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)

### AI Prediction Review with SHAP Explanations
- SHAP waterfall visualizes cumulative impact of features driving the predicted ESI.
- Confidence percentage is shown alongside the prediction to aid risk assessment.
- Supports empty-state messaging when no SHAP data is available.

```mermaid
classDiagram
class ShapWaterfall {
+features : ShapFeature[]
+predictedEsi : EsiLevel
+confidence? : number
+render()
}
class ShapFeature {
+feature : string
+impact : number
}
ShapWaterfall --> ShapFeature : "consumes"
```

**Diagram sources**
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)

**Section sources**
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)

### Diagnostic Tools, Medication Ordering, and Order Entry Workflows
- Encounter creation and updates allow recording chief complaints, symptoms, and vital signs, which form the basis for diagnostic reasoning and subsequent orders.
- Inference readiness is derived from complete, valid vital sign snapshots, ensuring safe model input.
- While specific medication order screens are not present in the analyzed files, the encounter model supports appending symptom notes and vital sign histories that can feed downstream order entry systems.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant API as "Encounters API"
participant Svc as "Encounter Service"
participant ORM as "ORM Models"
participant DB as "PostgreSQL"
Nurse->>API : POST /encounters (create)
API->>Svc : create_patient_encounter
Svc->>ORM : Save Patient + Visit + Symptoms + Vitals
ORM->>DB : Commit
DB-->>ORM : OK
ORM-->>Svc : Encounter
Svc-->>API : EncounterResponse
API-->>Nurse : Created encounter
```

**Diagram sources**
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)

**Section sources**
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)

### Clinical Decision Support Integration and Evidence-Based Guidance
- AI triage predicts ESI with confidence scores and SHAP explanations to guide clinicians.
- Backend enforces inference readiness rules requiring complete, valid vital signs before predictions.
- Clinical reviews capture final ESI decisions and override reasons, enabling auditability and continuous learning.

```mermaid
flowchart TD
VS["Vital Signs Snapshot"] --> Check{"All Required Fields Valid?"}
Check --> |No| Hold["Hold Inference"]
Check --> |Yes| Predict["Generate AI Prediction"]
Predict --> XAI["Compute SHAP Explanation"]
XAI --> Present["Present to Doctor with Confidence"]
Present --> Review{"Confirm or Override?"}
Review --> |Confirm| FinalA["Final ESI = AI"]
Review --> |Override| FinalB["Final ESI = Clinician Choice<br/>Log Reason"]
```

**Diagram sources**
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)

**Section sources**
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)

### Doctor-Nurse Collaboration Features
- Nurses create encounters and enter vital signs; doctors review, adjust ESI, and manage disposition.
- Shared state (bed assignments, ESI levels) ensures consistent situational awareness across roles.
- Audit trails and structured dispositions enable traceable handoffs.

**Section sources**
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)

### Override Capabilities and Clinical Judgment Integration
- Doctors can override AI-predicted ESI with a mandatory reason when differing from the AI suggestion.
- Overrides are persisted through clinical review mechanisms and reflected in the effective ESI used for queue prioritization.
- Reset-to-AI functionality allows reverting to the model’s recommendation.

**Section sources**
- [ed-stays/[stayId]/page.tsx:1-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L1-L210)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)

## Dependency Analysis
- Frontend components depend on the Bed Store for state and actions; the store encapsulates business rules for bed assignment, ESI updates, and visit completion.
- Backend services enforce validation and persistence using Pydantic schemas and SQLAlchemy models.
- Types define shared enums and labels for dispositions and statuses, ensuring consistency across UI and API layers.

```mermaid
graph LR
UI_Dashboard["Dashboard Page"] --> Store["Bed Store"]
UI_Detail["Stay Detail Page"] --> Store
UI_Panel["Patient Care Panel"] --> Store
Store --> API["Encounters API"]
API --> Service["Encounter Service"]
Service --> Models["ORM Models"]
Models --> DB["PostgreSQL"]
Types["Shared Types"] --> UI_Dashboard
Types --> UI_Detail
Types --> UI_Panel
```

**Diagram sources**
- [dashboard/page.tsx:1-125](file://frontend/src/app/doctor/dashboard/page.tsx#L1-L125)
- [ed-stays/[stayId]/page.tsx:1-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L1-L210)
- [patient-care-panel.tsx:1-307](file://frontend/src/components/patient-care-panel.tsx#L1-L307)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)

**Section sources**
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)

## Performance Considerations
- Local state management via Bed Store reduces server round-trips for routine actions like ESI updates and bed assignments, improving responsiveness.
- Sorting by ESI and wait time keeps critical patients visible at the top of the queue.
- SHAP rendering is lightweight and CSS-based, avoiding heavy chart libraries.
- Backend validation prevents unnecessary inference calls until vital signs are complete and valid.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Cannot assign bed: Ensure the target bed is available and belongs to the correct patient; check error messages returned by the store.
- Cannot update ESI: Verify the patient is still active in the ED; completed visits cannot be modified.
- No SHAP data: If SHAP features are missing, the component displays a message indicating no explanation is available for the case.
- Encounter errors: Backend returns explicit error details for invalid inputs or database issues; consult logs and schema validations.

**Section sources**
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)

## Conclusion
The doctor interface provides a cohesive workflow for reviewing assigned cases, interpreting AI predictions with SHAP explanations, managing beds and dispositions, and integrating clinical judgment through override capabilities. The architecture balances responsive local state with robust backend validation and persistence, supporting safe, auditable, and collaborative emergency care.

[No sources needed since this section summarizes without analyzing specific files]