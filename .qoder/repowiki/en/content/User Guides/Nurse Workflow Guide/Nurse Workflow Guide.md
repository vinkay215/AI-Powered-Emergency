# Nurse Workflow Guide

<cite>
**Referenced Files in This Document**
- [page.tsx](file://frontend/src/app/nurse/dashboard/page.tsx)
- [VitalSignsSection.tsx](file://frontend/src/components/intake/VitalSignsSection.tsx)
- [SymptomsMedicalHistorySection.tsx](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx)
- [page.tsx](file://frontend/src/app/nurse/patients/new/page.tsx)
- [page.tsx](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx)
- [page.tsx](file://frontend/src/app/nurse/beds/page.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [encounter.py](file://backend/app/schemas/encounter.py)
- [entities.py](file://backend/app/models/entities.py)
- [002_patient_encounter_api.sql](file://database/migrations/002_patient_encounter_api.sql)
- [api.ts](file://frontend/src/services/api.ts)
- [intake.ts](file://frontend/src/lib/validations/intake.ts)
- [index.ts](file://frontend/src/types/index.ts)
- [mock-data.ts](file://frontend/src/lib/mock-data.ts)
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
This guide documents the end-to-end nurse workflow for the AI-Powered Emergency Triage System. It covers patient registration, intake with vital signs and symptom documentation, triage assessment with ESI scoring, bed assignment, real-time monitoring, and coordination with medical staff. It also provides troubleshooting tips for common issues such as data validation errors, connection problems, and workflow bottlenecks.

## Project Structure
The nurse workflow spans frontend pages, shared components, state management, backend APIs, and database schemas:
- Frontend pages: Nurse dashboard, new patient creation, triage form, bed assignment
- Shared components: Vital signs collection and symptom/medical history capture
- State store: Bed and patient context for local prototype flow
- Backend API: Encounter endpoints for creating/updating encounters and managing queue/beds
- Database: Migrations and models for visits, assessments, vitals, predictions, beds, and alerts

```mermaid
graph TB
subgraph "Frontend"
ND["Nurse Dashboard"]
NP["New Patient Page"]
NT["Triage Form"]
NB["Bed Assignment"]
VS["VitalSignsSection"]
SMH["SymptomsMedicalHistorySection"]
RA["RealtimeAlerts"]
SI["Status Indicators"]
end
subgraph "State"
BS["Bed Store (Context)"]
end
subgraph "Backend"
EP["Encounters API"]
SC["Schemas & Models"]
end
subgraph "Database"
DB["PostgreSQL"]
end
ND --> NP
ND --> NT
ND --> NB
NT --> VS
NT --> SMH
NP --> BS
NT --> BS
NB --> BS
BS --> EP
EP --> SC
SC --> DB
RA --> ND
SI --> ND
```

**Diagram sources**
- [page.tsx:11-103](file://frontend/src/app/nurse/dashboard/page.tsx#L11-L103)
- [page.tsx:26-90](file://frontend/src/app/nurse/patients/new/page.tsx#L26-L90)
- [page.tsx:31-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L31-L219)
- [page.tsx:13-133](file://frontend/src/app/nurse/beds/page.tsx#L13-L133)
- [VitalSignsSection.tsx:67-191](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L191)
- [SymptomsMedicalHistorySection.tsx:37-106](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx#L37-L106)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter.py:31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [entities.py:88-274](file://backend/app/models/entities.py#L88-L274)

**Section sources**
- [page.tsx:11-103](file://frontend/src/app/nurse/dashboard/page.tsx#L11-L103)
- [page.tsx:26-90](file://frontend/src/app/nurse/patients/new/page.tsx#L26-L90)
- [page.tsx:31-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L31-L219)
- [page.tsx:13-133](file://frontend/src/app/nurse/beds/page.tsx#L13-L133)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter.py:31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [entities.py:88-274](file://backend/app/models/entities.py#L88-L274)

## Core Components
- Nurse Dashboard: Displays waiting patients, quick actions to create a new patient or search existing ones, and links to continue triage.
- New Patient Page: Validates basic demographics and creates a new encounter; navigates to triage.
- Triage Form: Captures chief complaint and vital signs; validates ranges and forwards to bed assignment.
- Bed Assignment: Selects an unassigned active patient and an available bed; updates status and bed occupancy.
- Realtime Alerts: Listens for critical alerts and prediction-ready events; invalidates queries to refresh UI.
- Status Indicators: Shows WebSocket and backend health status for operational awareness.

**Section sources**
- [page.tsx:11-103](file://frontend/src/app/nurse/dashboard/page.tsx#L11-L103)
- [page.tsx:26-90](file://frontend/src/app/nurse/patients/new/page.tsx#L26-L90)
- [page.tsx:31-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L31-L219)
- [page.tsx:13-133](file://frontend/src/app/nurse/beds/page.tsx#L13-L133)
- [realtime-alerts.tsx:29-77](file://frontend/src/components/realtime-alerts.tsx#L29-L77)
- [status-indicators.tsx:15-84](file://frontend/src/components/status-indicators.tsx#L15-L84)

## Architecture Overview
The nurse workflow integrates UI forms, client-side state, and backend services:
- Forms validate inputs using Zod schemas and react-hook-form
- Client state manages patients and beds locally during prototype flows
- Backend exposes REST endpoints for encounters, queue, and beds
- Database stores visits, assessments, vitals, predictions, and bed assignments
- Realtime notifications update UI via WebSocket events

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant Dash as "Dashboard"
participant NewP as "New Patient"
participant Tri as "Triage Form"
participant Beds as "Bed Assignment"
participant Store as "Bed Store"
participant API as "Encounters API"
participant DB as "Database"
Nurse->>Dash : Open dashboard
Dash->>NewP : Create new patient
NewP->>Store : addPatient()
Store-->>NewP : {ok, patientId}
NewP->>Tri : Navigate to triage
Tri->>Tri : Validate vitals + symptoms
Tri->>Beds : Navigate to bed assignment
Beds->>Store : assignBed(patientId, bedId)
Store-->>Beds : {ok|error}
Note over Store,DB : Local prototype state; backend APIs available for production
```

**Diagram sources**
- [page.tsx:11-103](file://frontend/src/app/nurse/dashboard/page.tsx#L11-L103)
- [page.tsx:26-90](file://frontend/src/app/nurse/patients/new/page.tsx#L26-L90)
- [page.tsx:31-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L31-L219)
- [page.tsx:13-133](file://frontend/src/app/nurse/beds/page.tsx#L13-L133)
- [bed-store.tsx:102-196](file://frontend/src/lib/bed-store.tsx#L102-L196)
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)

## Detailed Component Analysis

### Nurse Dashboard
- Purpose: Central hub for intake and triage tasks
- Features:
  - Quick actions: “Create new patient” and “Search patient”
  - Waiting list showing patients with intake or awaiting_review status
  - ESI badge display and link to continue triage
- Data source: Bed store provides patients and current ESI calculation

```mermaid
flowchart TD
Start(["Open Nurse Dashboard"]) --> Load["Load patients from Bed Store"]
Load --> Filter{"Status is intake or awaiting_review?"}
Filter --> |Yes| ShowList["Display waiting patients"]
Filter --> |No| Empty["Show empty state"]
ShowList --> Actions["Actions: New Patient / Search / Continue Triage"]
Actions --> End(["Navigate to target page"])
```

**Diagram sources**
- [page.tsx:11-103](file://frontend/src/app/nurse/dashboard/page.tsx#L11-L103)
- [bed-store.tsx:97-100](file://frontend/src/lib/bed-store.tsx#L97-L100)

**Section sources**
- [page.tsx:11-103](file://frontend/src/app/nurse/dashboard/page.tsx#L11-L103)
- [bed-store.tsx:97-100](file://frontend/src/lib/bed-store.tsx#L97-L100)

### New Patient Creation
- Steps:
  - Enter name, age, gender, optional symptoms
  - Validate with Zod schema
  - Add patient to Bed Store and navigate to triage
- Validation: Name required, age numeric non-negative, gender enum validated

```mermaid
flowchart TD
S(["Submit New Patient"]) --> V["Validate fields"]
V --> Ok{"Valid?"}
Ok --> |No| Err["Show validation errors"]
Ok --> |Yes| Add["addPatient() in Bed Store"]
Add --> Nav["Navigate to triage page"]
Err --> S
Nav --> E(["End"])
```

**Diagram sources**
- [page.tsx:26-90](file://frontend/src/app/nurse/patients/new/page.tsx#L26-L90)
- [bed-store.tsx:102-115](file://frontend/src/lib/bed-store.tsx#L102-L115)

**Section sources**
- [page.tsx:26-90](file://frontend/src/app/nurse/patients/new/page.tsx#L26-L90)
- [bed-store.tsx:102-115](file://frontend/src/lib/bed-store.tsx#L102-L115)

### Triage Assessment (ESI Scoring)
- Inputs: Chief complaint and vital signs (HR, RR, SBP, DBP, SpO2, Temperature)
- Validation: Range checks enforced by Zod schema
- Flow: Submit triggers toast notification and navigates to bed assignment
- Backend integration: Encounters API supports creating/updating encounters and vital signs

```mermaid
sequenceDiagram
participant Nurse as "Nurse"
participant Tri as "Triage Form"
participant Store as "Bed Store"
participant API as "Encounters API"
participant DB as "Database"
Nurse->>Tri : Enter chief complaint + vitals
Tri->>Tri : Validate ranges
Tri->>API : POST encounter/triage-assessment (production)
API->>DB : Persist visit, assessment, vitals
DB-->>API : Success
API-->>Tri : Response
Tri->>Store : Update ESI if needed
Tri-->>Nurse : Toast + navigate to beds
```

**Diagram sources**
- [page.tsx:31-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L31-L219)
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter.py:31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [entities.py:88-134](file://backend/app/models/entities.py#L88-L134)

**Section sources**
- [page.tsx:31-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L31-L219)
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter.py:31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [entities.py:88-134](file://backend/app/models/entities.py#L88-L134)

### Bed Assignment Management
- Purpose: Assign an available bed to a patient needing one
- Logic:
  - Filter active patients without a bed
  - Filter available beds
  - Validate selection and apply assignment
  - Update patient status and bed occupancy
- Errors: Missing selections, occupied bed, patient not active

```mermaid
flowchart TD
A(["Open Bed Assignment"]) --> P["Select patient without bed"]
P --> B["Select available bed"]
B --> Check{"Both selected?"}
Check --> |No| Warn["Prompt to select both"]
Check --> |Yes| Assign["assignBed(patientId, bedId)"]
Assign --> Result{"Success?"}
Result --> |Yes| Done["Toast success + clear selection"]
Result --> |No| Error["Show error message"]
Warn --> A
Done --> A
Error --> A
```

**Diagram sources**
- [page.tsx:13-133](file://frontend/src/app/nurse/beds/page.tsx#L13-L133)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)

**Section sources**
- [page.tsx:13-133](file://frontend/src/app/nurse/beds/page.tsx#L13-L133)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)

### Vital Signs Collection (VitalSignsSection)
- Fields: Systolic/diastolic BP, HR, RR, SpO2, temperature, pain scale
- Warnings: Out-of-range values trigger warnings; critical thresholds highlighted
- Validation: Enforced by Zod schema with cross-field checks (e.g., diastolic < systolic)

```mermaid
flowchart TD
I["Input vital signs"] --> R["Range checks per field"]
R --> C{"Cross-field valid?"}
C --> |No| E["Show validation error"]
C --> |Yes| W["Compute warnings<br/>e.g., low SpO2, high HR"]
W --> U["Update UI state"]
E --> I
U --> Next["Proceed to submit triage"]
```

**Diagram sources**
- [VitalSignsSection.tsx:67-191](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L191)
- [intake.ts:5-44](file://frontend/src/lib/validations/intake.ts#L5-L44)

**Section sources**
- [VitalSignsSection.tsx:67-191](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L191)
- [intake.ts:5-44](file://frontend/src/lib/validations/intake.ts#L5-L44)

### Symptoms and Medical History (SymptomsMedicalHistorySection)
- Fields: Chief complaint (required), symptom description, medical history
- Validation: Required field enforcement and error messaging
- Integration: Part of triage assessment payload

```mermaid
flowchart TD
S["Enter chief complaint"] --> V["Validate required"]
V --> D["Enter symptom description"]
D --> H["Enter medical history"]
H --> Sub["Submit with triage form"]
```

**Diagram sources**
- [SymptomsMedicalHistorySection.tsx:37-106](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx#L37-L106)

**Section sources**
- [SymptomsMedicalHistorySection.tsx:37-106](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx#L37-L106)

### Real-Time Monitoring and Alerts
- RealtimeAlerts: Listens for alert:new and predictionReady events; shows toasts and invalidates queries
- Status Indicators: Displays WebSocket connection status and backend API health

```mermaid
sequenceDiagram
participant WS as "WebSocket"
participant RA as "RealtimeAlerts"
participant Q as "Query Client"
participant UI as "Nurse UI"
WS-->>RA : alert : new (critical/high)
RA->>UI : Show toast (error/warning)
RA->>Q : Invalidate queries
WS-->>RA : ai : prediction_ready
RA->>UI : Show success toast with prediction details
```

**Diagram sources**
- [realtime-alerts.tsx:29-77](file://frontend/src/components/realtime-alerts.tsx#L29-L77)
- [status-indicators.tsx:15-84](file://frontend/src/components/status-indicators.tsx#L15-L84)

**Section sources**
- [realtime-alerts.tsx:29-77](file://frontend/src/components/realtime-alerts.tsx#L29-L77)
- [status-indicators.tsx:15-84](file://frontend/src/components/status-indicators.tsx#L15-L84)

## Dependency Analysis
Key dependencies and relationships:
- Frontend pages depend on Bed Store for local state and navigation
- Triage form depends on validation schemas and optionally calls backend APIs
- Backend endpoints rely on Pydantic schemas and SQLAlchemy models
- Database migrations add indexes and columns supporting triage and inference readiness

```mermaid
graph LR
TS["Triage Form"] --> Z["Zod Schema"]
TS --> BS["Bed Store"]
BS --> EP["Encounters API"]
EP --> SC["Schemas & Models"]
SC --> DB["PostgreSQL"]
RA["RealtimeAlerts"] --> Q["TanStack Query"]
SI["Status Indicators"] --> Q
```

**Diagram sources**
- [page.tsx:31-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L31-L219)
- [intake.ts:5-44](file://frontend/src/lib/validations/intake.ts#L5-L44)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter.py:31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [entities.py:88-274](file://backend/app/models/entities.py#L88-L274)

**Section sources**
- [page.tsx:31-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L31-L219)
- [intake.ts:5-44](file://frontend/src/lib/validations/intake.ts#L5-L44)
- [bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter.py:31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [entities.py:88-274](file://backend/app/models/entities.py#L88-L274)

## Performance Considerations
- Use local Bed Store for fast prototype interactions; switch to backend APIs for production scalability
- Leverage TanStack Query invalidation on realtime events to minimize unnecessary refetches
- Keep validation rules consistent across frontend and backend to reduce round-trips due to errors
- Indexes on vital_signs and symptoms improve query performance for triage workflows

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Data validation errors:
  - Ensure all vital sign fields are within allowed ranges; check cross-field constraints (diastolic < systolic)
  - Verify chief complaint meets minimum length requirements
- Connection problems:
  - If WebSocket is offline, UI falls back to polling; confirm backend health indicator
  - Check API health endpoint and ensure proxy routes are configured
- Workflow bottlenecks:
  - No available beds: Review bed statuses and free beds by releasing or completing visits
  - Patients stuck in intake: Confirm triage submission and ESI update; verify bed assignment flow

Operational checks:
- Realtime status pill indicates WebSocket connectivity
- Backend status pill indicates API availability
- Realtime alerts surface critical issues and prediction results

**Section sources**
- [intake.ts:5-44](file://frontend/src/lib/validations/intake.ts#L5-L44)
- [status-indicators.tsx:15-84](file://frontend/src/components/status-indicators.tsx#L15-L84)
- [realtime-alerts.tsx:29-77](file://frontend/src/components/realtime-alerts.tsx#L29-L77)
- [page.tsx:13-133](file://frontend/src/app/nurse/beds/page.tsx#L13-L133)
- [bed-store.tsx:198-231](file://frontend/src/lib/bed-store.tsx#L198-L231)

## Conclusion
The nurse workflow integrates intuitive forms, robust validation, and real-time feedback to streamline emergency triage. By combining local state for responsiveness with backend APIs for persistence, nurses can efficiently register patients, collect vital signs, document symptoms, perform triage assessments, and manage bed assignments while staying informed through alerts and status indicators.

[No sources needed since this section summarizes without analyzing specific files]