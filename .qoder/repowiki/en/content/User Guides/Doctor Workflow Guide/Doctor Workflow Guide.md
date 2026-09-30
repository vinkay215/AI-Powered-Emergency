# Doctor Workflow Guide

<cite>
**Referenced Files in This Document**
- [page.tsx](file://frontend/src/app/doctor/dashboard/page.tsx)
- [page.tsx](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx)
- [patient-care-panel.tsx](file://frontend/src/components/patient-care-panel.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [index.ts](file://frontend/src/types/index.ts)
- [encounter.py](file://backend/app/models/encounter.py)
- [encounter.py](file://backend/app/schemas/encounter.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [README.md](file://backend/README.md)
- [ERD.md](file://docs/database/ERD.md)
- [PATIENT_ENCOUNTER_DATA_MODEL.md](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md)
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
This guide documents the doctor workflow for patient review and treatment planning in the Emergency Department (ED). It covers:
- Accessing the doctor dashboard to view assigned patients and AI-powered triage predictions
- Reviewing patient details, vital signs, and SHAP-based explainability
- Overriding AI ESI with clinical justification
- Managing care workflows including bed assignment, status transitions, and disposition decisions
- Collaborating with nursing staff during intake and ongoing care
- Efficiency tips, common scenarios, and compliance considerations for documentation

## Project Structure
The ED workflow spans a Next.js frontend and a FastAPI backend with PostgreSQL. The frontend provides role-based pages for doctors, nurses, and managers. The backend exposes encounter endpoints and enforces validation and audit logging.

```mermaid
graph TB
subgraph "Frontend"
D["Doctor Dashboard"]
S["Stay Detail (AI & Override)"]
P["Patient Care Panel"]
B["Bed Store (state)"]
end
subgraph "Backend"
E["Encounters API"]
SVC["Encounter Service"]
DB["PostgreSQL"]
end
D --> S
D --> P
P --> B
S --> B
B --> E
E --> SVC
SVC --> DB
```

**Diagram sources**
- [page.tsx:12-125](file://frontend/src/app/doctor/dashboard/page.tsx#L12-L125)
- [page.tsx:18-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L210)
- [patient-care-panel.tsx:15-307](file://frontend/src/components/patient-care-panel.tsx#L15-L307)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)

**Section sources**
- [page.tsx:12-125](file://frontend/src/app/doctor/dashboard/page.tsx#L12-L125)
- [page.tsx:18-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L210)
- [patient-care-panel.tsx:15-307](file://frontend/src/components/patient-care-panel.tsx#L15-L307)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)

## Core Components
- Doctor Dashboard: Displays prioritized queue sorted by ESI and wait time; links to stay detail for review and override.
- Stay Detail: Shows patient demographics, vitals, chief complaint, AI ESI, confidence, and SHAP features; supports ESI override with reason capture.
- Patient Care Panel: Bed assignment/release, ESI adjustment, and visit completion with disposition selection.
- Bed Store: Client-side state for beds and patients; enforces rules for assignment, release, ESI updates, and completion.
- Backend Encounters API: Creates, reads, and updates encounters; validates vital signs; records audit logs.
- Data Models and Schemas: Define entities like patients, emergency visits, vital signs, symptoms, triage predictions, queue entries, and audit logs; enforce constraints and completeness checks.

**Section sources**
- [page.tsx:12-125](file://frontend/src/app/doctor/dashboard/page.tsx#L12-L125)
- [page.tsx:18-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L210)
- [patient-care-panel.tsx:15-307](file://frontend/src/components/patient-care-panel.tsx#L15-L307)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [encounter.py:31-189](file://backend/app/schemas/encounter.py#L31-L189)

## Architecture Overview
The system integrates front-end UI components with back-end services and database models to support ED workflows. Doctors interact with the dashboard and stay detail views to review AI triage outputs and manage care. Nurses create and update encounters with vital signs and symptoms. The service layer ensures data integrity and auditability.

```mermaid
sequenceDiagram
participant Doc as "Doctor UI"
participant Store as "Bed Store"
participant API as "Encounters API"
participant Svc as "Encounter Service"
participant DB as "PostgreSQL"
Doc->>Store : View active patients and ESI
Store-->>Doc : Queue sorted by ESI + wait time
Doc->>Store : Open stay detail
Store-->>Doc : Patient, vitals, AI ESI, SHAP
Doc->>Store : Override ESI + reason
Store-->>Doc : Update confirmed ESI locally
Doc->>API : PATCH/PUT encounter (status, vitals, notes)
API->>Svc : Validate and persist changes
Svc->>DB : Write encounter updates + audit log
DB-->>Svc : Success
Svc-->>API : Updated encounter
API-->>Doc : Confirmation
```

**Diagram sources**
- [page.tsx:12-125](file://frontend/src/app/doctor/dashboard/page.tsx#L12-L125)
- [page.tsx:18-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L210)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)

## Detailed Component Analysis

### Doctor Dashboard
- Presents a prioritized list of active patients based on ESI level and wait time.
- Provides quick access to the stay detail page for each patient to review AI triage and proceed with confirmation or override.
- Integrates real-time panel for bed coordination and ESI management.

```mermaid
flowchart TD
Start(["Open Doctor Dashboard"]) --> Load["Load active patients from Bed Store"]
Load --> Sort["Sort by ESI then wait minutes"]
Sort --> Render["Render table with patient info, vitals summary, ESI badge"]
Render --> Action{"Click 'Review'?"}
Action --> |Yes| Navigate["Navigate to stay detail"]
Action --> |No| End(["End"])
```

**Diagram sources**
- [page.tsx:12-125](file://frontend/src/app/doctor/dashboard/page.tsx#L12-L125)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)

**Section sources**
- [page.tsx:12-125](file://frontend/src/app/doctor/dashboard/page.tsx#L12-L125)

### Stay Detail and AI Triage Review
- Displays patient identifiers, arrival time, bed, wait time, and current vitals.
- Shows AI-predicted ESI and confidence along with SHAP feature contributions for explainability.
- Allows ESI override with a required reason field when deviating from AI suggestion; confirms and navigates back to queue.

```mermaid
sequenceDiagram
participant Doc as "Doctor UI"
participant Store as "Bed Store"
participant Panel as "Patient Care Panel"
Doc->>Store : Select stay
Store-->>Doc : Show vitals, AI ESI, SHAP
Doc->>Store : Choose new ESI level
Store-->>Doc : Update confirmed ESI locally
Doc->>Panel : Confirm ESI and complete actions
Panel-->>Doc : Feedback and navigation
```

**Diagram sources**
- [page.tsx:18-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L210)
- [patient-care-panel.tsx:15-307](file://frontend/src/components/patient-care-panel.tsx#L15-L307)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)

**Section sources**
- [page.tsx:18-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L210)

### Bed Assignment, Status Transitions, and Disposition
- Bed assignment enforces availability and occupancy rules; updates patient status to in-treatment when appropriate.
- Release bed clears assignment and frees resources.
- Visit completion sets disposition and marks the visit as completed; prevents direct status completion via general update endpoint.

```mermaid
flowchart TD
A["Select patient"] --> B{"Assign bed?"}
B --> |Yes| C["Validate bed availability"]
C --> D{"Valid?"}
D --> |No| E["Show error"]
D --> |Yes| F["Update patient bed and status"]
B --> |No| G["Release bed if assigned"]
F --> H{"Complete visit?"}
G --> H
H --> |Yes| I["Select disposition"]
I --> J["Mark visit completed and free bed"]
H --> |No| K["Continue care workflow"]
```

**Diagram sources**
- [patient-care-panel.tsx:15-307](file://frontend/src/components/patient-care-panel.tsx#L15-L307)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)

**Section sources**
- [patient-care-panel.tsx:15-307](file://frontend/src/components/patient-care-panel.tsx#L15-L307)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)

### Backend Encounter Management
- Create encounter: Registers patient and visit, captures chief complaint and symptoms, optional initial vitals; sets readiness for inference based on completeness.
- Read encounter: Retrieves full encounter with related vitals, symptoms, predictions, and queue entry.
- Update encounter: Updates chief complaint, symptoms, chronic comorbidities, vitals snapshot, and status; blocks direct completion via this endpoint to enforce disposition process; records audit log.

```mermaid
classDiagram
class Patient {
+id
+patient_code
+full_name
+age
+gender
+phone
+chronic_comorbidities
}
class EmergencyVisit {
+id
+visit_code
+patient_id
+chief_complaint
+arrival_at
+departed_at
+status
+disposition
+is_ready_for_inference
}
class VitalSign {
+id
+visit_id
+heart_rate
+respiratory_rate
+systolic_bp
+diastolic_bp
+spo2
+temperature
+pain_score
+recorded_at
}
class Symptom {
+id
+visit_id
+symptom_text
+severity
+recorded_at
}
class TriagePrediction {
+id
+visit_id
+predicted_esi
+confidence_score
+model_version
+shap_features
+predicted_at
}
class QueueEntry {
+id
+visit_id
+priority_score
+queue_position
+status
+enqueued_at
+updated_at
}
class AuditLog {
+id
+user_id
+action
+entity_type
+entity_id
+payload
+created_at
}
EmergencyVisit --> Patient : "belongs to"
EmergencyVisit --> VitalSign : "has many"
EmergencyVisit --> Symptom : "has many"
EmergencyVisit --> TriagePrediction : "has many"
EmergencyVisit --> QueueEntry : "has one"
AuditLog --> EmergencyVisit : "logs"
```

**Diagram sources**
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

**Section sources**
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

### Validation and Completeness Rules
- Vitals must be within physiological ranges; diastolic BP must be less than systolic BP.
- Inference readiness is determined by presence of all seven vital signs; partial snapshots are accepted at intake.
- Encounter updates preserve history by appending symptom entries and vital snapshots rather than overwriting.

**Section sources**
- [encounter.py:31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [encounter_service.py:26-65](file://backend/app/services/encounter_service.py#L26-L65)

## Dependency Analysis
- Frontend components depend on Bed Store for local state and interactions; they render dashboards and detail views.
- Bed Store encapsulates business rules for bed assignment, ESI updates, and visit completion.
- Backend endpoints delegate to Encounter Service, which interacts with SQLAlchemy models and persists changes with audit logs.
- Database schema defines relationships between patients, visits, vitals, symptoms, predictions, queue entries, and audit logs.

```mermaid
graph LR
Dashboard["Doctor Dashboard"] --> StayDetail["Stay Detail"]
StayDetail --> CarePanel["Patient Care Panel"]
CarePanel --> BedStore["Bed Store"]
BedStore --> API["Encounters API"]
API --> Service["Encounter Service"]
Service --> Models["ORM Models"]
Models --> DB["PostgreSQL"]
```

**Diagram sources**
- [page.tsx:12-125](file://frontend/src/app/doctor/dashboard/page.tsx#L12-L125)
- [page.tsx:18-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L210)
- [patient-care-panel.tsx:15-307](file://frontend/src/components/patient-care-panel.tsx#L15-L307)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

**Section sources**
- [page.tsx:12-125](file://frontend/src/app/doctor/dashboard/page.tsx#L12-L125)
- [page.tsx:18-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L210)
- [patient-care-panel.tsx:15-307](file://frontend/src/components/patient-care-panel.tsx#L15-L307)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

## Performance Considerations
- Prefer batching updates to minimize round trips; use the update endpoint to append vitals and symptoms without overwriting history.
- Ensure vital signs completeness to enable AI inference and reduce repeated reprocessing.
- Use the dashboard’s sorting to prioritize high-acuity patients and reduce cognitive load.
- Avoid excessive client-side state mutations; rely on Bed Store validations to prevent invalid states.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Cannot assign bed: Verify bed availability and that the patient is still active in ED; check for duplicate assignments.
- ESI override not applied: Ensure the patient is active and select a valid ESI level; confirm reason capture when overriding AI.
- Encounter update fails: Check vital sign ranges and that diastolic BP is less than systolic BP; ensure required fields are present.
- Cannot mark completed via update: Use the disposition flow to complete the visit; direct completion is blocked to enforce process compliance.
- Missing patient or stay: Confirm the stay ID exists and has not been completed; navigate back to the dashboard if necessary.

**Section sources**
- [bed-store.tsx:117-318](file://frontend/src/lib/bed-store.tsx#L117-L318)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [encounter.py:31-189](file://backend/app/schemas/encounter.py#L31-L189)

## Conclusion
The doctor workflow integrates AI-powered triage with clinical oversight to streamline ED care. Doctors can review patient queues, examine AI explanations, override ESI with justification, and manage care through bed assignment and disposition. The system enforces robust validation and auditability while supporting collaboration with nursing staff. Following the outlined steps and guidelines improves efficiency, safety, and compliance in emergency care documentation.

[No sources needed since this section summarizes without analyzing specific files]