# Nurse Interface

<cite>
**Referenced Files in This Document**
- [page.tsx](file://frontend/src/app/nurse/page.tsx)
- [dashboard/page.tsx](file://frontend/src/app/nurse/dashboard/page.tsx)
- [beds/page.tsx](file://frontend/src/app/nurse/beds/page.tsx)
- [patients/new/page.tsx](file://frontend/src/app/nurse/patients/new/page.tsx)
- [triage/page.tsx](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx)
- [patient-intake-form.tsx](file://frontend/src/components/nurse/patient-intake-form.tsx)
- [VitalSignsSection.tsx](file://frontend/src/components/intake/VitalSignsSection.tsx)
- [SymptomsMedicalHistorySection.tsx](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [triage-schema.ts](file://frontend/src/lib/triage-schema.ts)
- [mock-data.ts](file://frontend/src/lib/mock-data.ts)
- [entities.py](file://backend/app/models/entities.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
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
This document explains the nurse interface for emergency department workflows, focusing on patient intake and care coordination. It covers:
- Patient registration with demographic data collection
- Vital signs entry forms and clinical validation
- Initial triage assessment tools and AI-powered ESI scoring integration
- Bed management for tracking availability and assigning patients to beds
- Real-time alerts for critical updates and status changes
- Patient search and encounter history viewing
- Care team collaboration features
- Form validation patterns, clinical data entry workflows, and error handling
- Common nursing workflows from admission through discharge preparation

## Project Structure
The nurse interface is implemented as a Next.js client application with reusable components and a local bed/patient store. The backend defines validated schemas and database entities that underpin ED visits, triage assessments, vital signs, bed assignments, alerts, and notifications.

```mermaid
graph TB
subgraph "Frontend (Nurse)"
NPage["Nurse Intake Page"]
NDash["Nurse Dashboard"]
NBeds["Bed Management Page"]
NNew["New Patient Page"]
NTriage["Triage & Vitals Page"]
NForm["Patient Intake Form"]
NVitals["Vital Signs Section"]
NSymptoms["Symptoms & History Section"]
NStore["Bed/Patient Store"]
NAlerts["Realtime Alerts"]
end
subgraph "Backend"
Schemas["API Schemas"]
Entities["DB Models"]
end
NPage --> NStore
NDash --> NStore
NBeds --> NStore
NNew --> NStore
NTriage --> NStore
NForm --> Schemas
NVitals --> Schemas
NSymptoms --> Schemas
NAlerts --> Schemas
Schemas --> Entities
```

**Diagram sources**
- [page.tsx:1-210](file://frontend/src/app/nurse/page.tsx#L1-L210)
- [dashboard/page.tsx:1-103](file://frontend/src/app/nurse/dashboard/page.tsx#L1-L103)
- [beds/page.tsx:1-133](file://frontend/src/app/nurse/beds/page.tsx#L1-L133)
- [patients/new/page.tsx:1-90](file://frontend/src/app/nurse/patients/new/page.tsx#L1-L90)
- [triage/page.tsx:1-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L1-L219)
- [patient-intake-form.tsx:1-218](file://frontend/src/components/nurse/patient-intake-form.tsx#L1-L218)
- [VitalSignsSection.tsx:1-191](file://frontend/src/components/intake/VitalSignsSection.tsx#L1-L191)
- [SymptomsMedicalHistorySection.tsx:1-106](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx#L1-L106)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)

**Section sources**
- [page.tsx:1-210](file://frontend/src/app/nurse/page.tsx#L1-L210)
- [dashboard/page.tsx:1-103](file://frontend/src/app/nurse/dashboard/page.tsx#L1-L103)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)

## Core Components
- Nurse intake page: collects demographics, symptoms, medical history, and vitals; prepares payload for AI triage submission.
- New patient page: registers a new patient with basic demographics and routes to triage.
- Triage & vitals page: validates and submits chief complaint and vital signs to trigger AI ESI scoring.
- Bed management page: selects unassigned active patients and available beds, then assigns beds with validation feedback.
- Bed/patient store: maintains in-memory state of patients and beds, enforces assignment rules, updates ESI, and completes visits.
- Realtime alerts: listens to WebSocket events for new alerts and prediction readiness, shows toast notifications, and invalidates queries.

**Section sources**
- [page.tsx:1-210](file://frontend/src/app/nurse/page.tsx#L1-L210)
- [patients/new/page.tsx:1-90](file://frontend/src/app/nurse/patients/new/page.tsx#L1-L90)
- [triage/page.tsx:1-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L1-L219)
- [beds/page.tsx:1-133](file://frontend/src/app/nurse/beds/page.tsx#L1-L133)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

## Architecture Overview
The nurse workflow integrates UI forms, validation schemas, local state management, and backend contracts.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant Store as "Bed/Patient Store"
participant Schema as "Validation Schemas"
participant Backend as "Backend API"
participant DB as "Database"
Nurse->>Schema : Validate intake/vitals
Schema-->>Nurse : Errors or valid payload
Nurse->>Store : addPatient() / assignBed() / updateEsi()
Store-->>Nurse : Result + updated state
Nurse->>Backend : Submit triage assessment (vitals + complaint)
Backend->>DB : Persist assessment, vitals, queue, alerts
Backend-->>Nurse : Prediction requested / queued
Backend-->>Nurse : Realtime event (prediction ready)
Nurse->>Nurse : Show alert + refresh lists
```

**Diagram sources**
- [triage/page.tsx:1-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L1-L219)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

## Detailed Component Analysis

### Patient Registration Workflow
- Demographics: name, age, gender, arrival time captured via form with Zod validation.
- On submit: creates a new patient record in local store with default vitals and AI ESI placeholders, then navigates to triage.
- Validation: required fields enforced; errors displayed inline.

```mermaid
flowchart TD
Start(["Open New Patient"]) --> Fill["Enter Name, Age, Gender, Symptoms"]
Fill --> Validate{"Valid?"}
Validate -- No --> ShowErr["Show field errors"]
Validate -- Yes --> Add["addPatient() in store"]
Add --> Navigate["Navigate to triage page"]
Navigate --> End(["Complete"])
```

**Diagram sources**
- [patients/new/page.tsx:1-90](file://frontend/src/app/nurse/patients/new/page.tsx#L1-L90)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)

**Section sources**
- [patients/new/page.tsx:1-90](file://frontend/src/app/nurse/patients/new/page.tsx#L1-L90)
- [bed-store.tsx:102-115](file://frontend/src/lib/bed-store.tsx#L102-L115)

### Vital Signs Entry and Clinical Validation
- Fields: HR, RR, SpO₂, SBP, DBP, temperature, optional pain score and mental status.
- Validation: numeric ranges enforced; cross-field checks (e.g., SBP ≥ DBP).
- Warnings: out-of-range values highlight critical thresholds (e.g., low SpO₂, extreme HR/RR).

```mermaid
flowchart TD
Enter["Enter Vitals"] --> RangeCheck["Range checks per field"]
RangeCheck --> CrossField{"SBP >= DBP?"}
CrossField -- No --> ErrorBP["Show BP validation error"]
CrossField -- Yes --> CriticalWarn["Critical value warnings"]
CriticalWarn --> Ready{"All required present?"}
Ready -- No --> PromptMissing["Prompt missing fields"]
Ready -- Yes --> Submit["Submit for AI triage"]
```

**Diagram sources**
- [VitalSignsSection.tsx:1-191](file://frontend/src/components/intake/VitalSignsSection.tsx#L1-L191)
- [emergency.py:141-183](file://backend/app/schemas/emergency.py#L141-L183)

**Section sources**
- [VitalSignsSection.tsx:1-191](file://frontend/src/components/intake/VitalSignsSection.tsx#L1-L191)
- [emergency.py:141-183](file://backend/app/schemas/emergency.py#L141-L183)

### Initial Triage Assessment and AI ESI Integration
- Chief complaint and symptom description collected; medical history optional.
- Submission triggers AI triage; frontend shows processing feedback and redirects to bed assignment.
- Backend schema ensures completeness and validity before inference readiness.

```mermaid
sequenceDiagram
participant Nurse as "Nurse Triage Page"
participant Store as "Bed/Patient Store"
participant Backend as "Backend API"
participant RT as "Realtime Alerts"
Nurse->>Backend : Submit triage assessment (complaint + vitals)
Backend-->>Nurse : Success + queued
Nurse->>Store : Update ESI placeholder / status
Backend-->>RT : Emit prediction_ready
RT-->>Nurse : Toast + query refresh
```

**Diagram sources**
- [triage/page.tsx:1-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L1-L219)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [emergency.py:191-233](file://backend/app/schemas/emergency.py#L191-L233)

**Section sources**
- [triage/page.tsx:1-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L1-L219)
- [emergency.py:191-233](file://backend/app/schemas/emergency.py#L191-L233)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

### Bed Management Interface
- Lists active patients without beds and available beds.
- Assignment enforces: bed exists, not occupied by another patient, patient still active, and avoids duplicate assignment.
- Updates both patient and bed records; transitions patient status to treatment when assigned.

```mermaid
flowchart TD
SelectP["Select patient needing bed"] --> SelectB["Select available bed"]
SelectB --> Assign{"assignBed()"}
Assign --> |Valid| Update["Update bed status -> occupied<br/>Update patient bedId & status"]
Assign --> |Invalid| Err["Show error (occupied, inactive, etc.)"]
Update --> Done(["Assignment complete"])
Err --> Done
```

**Diagram sources**
- [beds/page.tsx:1-133](file://frontend/src/app/nurse/beds/page.tsx#L1-L133)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)

**Section sources**
- [beds/page.tsx:1-133](file://frontend/src/app/nurse/beds/page.tsx#L1-L133)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)

### Real-Time Alerts System
- Listens for new alerts and prediction-ready events.
- Displays severity-appropriate toasts and invalidates cached queries to keep dashboards current.

```mermaid
sequenceDiagram
participant WS as "WebSocket"
participant RA as "RealtimeAlerts"
participant Q as "Query Client"
WS-->>RA : alert : new
RA-->>RA : classifyAlert()
RA-->>RA : toast.error/warning
RA-->>Q : invalidateQueries()
WS-->>RA : ai : prediction_ready
RA-->>RA : toast.success + describePrediction()
RA-->>Q : invalidateQueries()
```

**Diagram sources**
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

**Section sources**
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

### Patient Search and Encounter History
- Dashboard provides quick actions to search patients and view waiting cases.
- Encounter details include visit ID, chief complaint, ESI, and bed assignment.

```mermaid
flowchart TD
Dash["Nurse Dashboard"] --> Search["Search Patients"]
Dash --> Waiting["View Waiting Cases"]
Waiting --> Detail["Visit ID, Complaint, ESI, Bed"]
```

**Diagram sources**
- [dashboard/page.tsx:1-103](file://frontend/src/app/nurse/dashboard/page.tsx#L1-L103)

**Section sources**
- [dashboard/page.tsx:1-103](file://frontend/src/app/nurse/dashboard/page.tsx#L1-L103)

### Care Team Collaboration
- Shared bed/patient store enables consistent state across pages.
- Realtime alerts notify all roles of critical updates and prediction results.
- Disposition selection supports coordinated handoff at discharge.

**Section sources**
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

### Data Models and Backend Contracts
- Frontend schemas validate inputs; backend schemas enforce business rules and readiness for inference.
- Database models define persistent structures for patients, visits, triage assessments, vitals, bed assignments, alerts, and notifications.

```mermaid
classDiagram
class TriageAssessmentCreate {
+chief_complaint
+symptom_description
+medical_history
+pain_score
+consciousness_level
+initial_esi
+vital_signs[]
}
class VitalSignCreate {
+measured_at
+temperature_c
+heart_rate_bpm
+respiratory_rate_bpm
+spo2_percent
+systolic_bp_mmhg
+diastolic_bp_mmhg
+validation_status
}
class BedAssignmentCreate {
+visit_id
+assigned_by
+status
}
TriageAssessmentCreate --> VitalSignCreate : "contains"
```

**Diagram sources**
- [emergency.py:141-233](file://backend/app/schemas/emergency.py#L141-L233)

**Section sources**
- [emergency.py:141-233](file://backend/app/schemas/emergency.py#L141-L233)
- [entities.py:64-274](file://backend/app/models/entities.py#L64-L274)

## Dependency Analysis
- UI components depend on shared store for patient/bed state and on validation schemas for input integrity.
- Realtime alerts depend on WebSocket hooks and query invalidation to reflect server-side changes.
- Backend schemas depend on database model types and constraints to ensure data consistency.

```mermaid
graph LR
UI["Nurse UI Pages"] --> Store["Bed/Patient Store"]
UI --> Schemas["Zod/Pydantic Schemas"]
Store --> Mock["Mock Data"]
UI --> Alerts["Realtime Alerts"]
Schemas --> Models["DB Models"]
```

**Diagram sources**
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [triage-schema.ts:1-25](file://frontend/src/lib/triage-schema.ts#L1-L25)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)

**Section sources**
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [triage-schema.ts:1-25](file://frontend/src/lib/triage-schema.ts#L1-L25)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)

## Performance Considerations
- Local store operations are synchronous and fast; avoid unnecessary re-renders by memoizing derived lists (active patients).
- Use targeted query invalidation on realtime events to minimize full-page reloads.
- Keep vital sign ranges strict to reduce downstream processing and prevent invalid inference requests.

## Troubleshooting Guide
- Missing chief complaint: form prevents submission until required fields are provided.
- Invalid vitals: range and cross-field validations show immediate feedback; critical thresholds highlighted.
- Bed assignment failures: common causes include selecting an occupied bed, inactive patient, or non-existent bed; errors surfaced via toast.
- Realtime alerts not showing: ensure Toaster is mounted and WebSocket connection is active; check event listeners and query invalidation.

**Section sources**
- [page.tsx:55-67](file://frontend/src/app/nurse/page.tsx#L55-L67)
- [VitalSignsSection.tsx:72-94](file://frontend/src/components/intake/VitalSignsSection.tsx#L72-L94)
- [beds/page.tsx:23-36](file://frontend/src/app/nurse/beds/page.tsx#L23-L36)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

## Conclusion
The nurse interface streamlines emergency department intake and care coordination through robust forms, real-time collaboration, and AI-assisted triage. Validated data entry, clear error messaging, and responsive alerts support efficient workflows from admission to discharge preparation.