# Doctor Dashboard & Patient Queue

<cite>
**Referenced Files in This Document**
- [page.tsx](file://frontend/src/app/doctor/dashboard/page.tsx)
- [page.tsx](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx)
- [patient-care-panel.tsx](file://frontend/src/components/patient-care-panel.tsx)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [esi-badge.tsx](file://frontend/src/components/esi-badge.tsx)
- [bed-badge.tsx](file://frontend/src/components/bed-badge.tsx)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [mock-data.ts](file://frontend/src/lib/mock-data.ts)
- [index.ts](file://frontend/src/types/index.ts)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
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
This document explains the doctor dashboard interface for managing emergency department patient queues. It covers how active patients are displayed and sorted by ESI severity and wait time, how doctors select and review patients, and how real-time updates keep the queue current. It also details how to interpret vital signs, chief complaints, bed assignments, AI-predicted ESI levels with confidence scores, and how to use interactive queue management features such as prioritization, status indicators, and bed management integration. Guidance is provided for interpreting wait time badges, understanding ESI severity levels, and navigating efficiently during high-volume scenarios.

## Project Structure
The doctor-facing UI is implemented as a Next.js client application with:
- A dashboard page that renders the ED queue table and integrates care coordination tools.
- A patient detail page for reviewing vitals, AI predictions, and confirming or overriding ESI.
- Shared components for ESI badges, bed badges, wait time badges, and status indicators.
- A local state store (BedProvider) that manages active patients, beds, and actions like assigning beds, updating ESI, and completing visits.
- Real-time alerting via WebSocket events and TanStack Query cache invalidation.
- Backend APIs for encounters and schemas for triage, predictions, alerts, and bed assignments.

```mermaid
graph TB
subgraph "Frontend"
D["Doctor Dashboard<br/>Queue Table"]
P["Patient Detail<br/>Vitals + XAI"]
C1["Patient Care Panel<br/>Bed + ESI Actions"]
B1["Wait Time Badge"]
B2["ESI Badge"]
B3["Bed Badge"]
S1["Status Indicators<br/>Realtime/API"]
R1["Realtime Alerts<br/>Toast + Cache Invalidation"]
ST["Bed Store<br/>activePatients, beds, actions"]
end
subgraph "Backend"
API["Encounters API"]
SC["Schemas<br/>Triage, Predictions, Alerts, Beds"]
DB["PostgreSQL Models"]
end
D --> ST
P --> ST
C1 --> ST
D --> B1
D --> B2
D --> B3
P --> B1
P --> B2
P --> B3
S1 -.-> D
R1 -.-> D
R1 -.-> P
ST -.-> API
API -.-> SC
SC -.-> DB
```

**Diagram sources**
- [page.tsx:13-21](file://frontend/src/app/doctor/dashboard/page.tsx#L13-L21)
- [page.tsx:18-55](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L55)
- [patient-care-panel.tsx:24-32](file://frontend/src/components/patient-care-panel.tsx#L24-L32)
- [wait-time-badge.tsx:21-58](file://frontend/src/components/wait-time-badge.tsx#L21-L58)
- [esi-badge.tsx:20-39](file://frontend/src/components/esi-badge.tsx#L20-L39)
- [bed-badge.tsx:4-35](file://frontend/src/components/bed-badge.tsx#L4-L35)
- [status-indicators.tsx:15-83](file://frontend/src/components/status-indicators.tsx#L15-L83)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [bed-store.tsx:90-371](file://frontend/src/lib/bed-store.tsx#L90-L371)
- [encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [emergency.py:141-303](file://backend/app/schemas/emergency.py#L141-L303)
- [entities.py:88-274](file://backend/app/models/entities.py#L88-L274)

**Section sources**
- [page.tsx:13-21](file://frontend/src/app/doctor/dashboard/page.tsx#L13-L21)
- [page.tsx:18-55](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L55)
- [patient-care-panel.tsx:24-32](file://frontend/src/components/patient-care-panel.tsx#L24-L32)
- [bed-store.tsx:90-371](file://frontend/src/lib/bed-store.tsx#L90-L371)
- [encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)

## Core Components
- Doctor Dashboard Queue: Displays active patients sorted by effective ESI (confirmed if present, otherwise AI-predicted) and then by longest wait time. Each row shows name, visit ID, age, sex, chief complaint, wait time badge, bed badge, and an action link to the patient detail page. Critical rows (ESI 1–2) are visually highlighted.
- Patient Detail: Shows patient demographics, bed assignment, wait time, vitals (heart rate, SpO2, blood pressure), chief complaint, AI ESI with confidence, and SHAP-based explainability. Doctors can override ESI and confirm it, which updates the queue.
- Patient Care Panel: Provides bed assignment/release, ESI update, and visit completion with disposition selection. Integrates with the bed map when enabled.
- Wait Time Badge: Evaluates wait time against ESI-specific targets and displays status labels and colors; breached states pulse to draw attention.
- ESI Badge: Visualizes severity level with consistent styling and compact mode.
- Bed Badge: Shows assigned bed code or “unassigned” state.
- Status Indicators: Show WebSocket connection status and backend API health.
- Realtime Alerts: Centralized toast notifications for new alerts and prediction readiness; invalidates TanStack Query caches on queue/bed updates.

**Section sources**
- [page.tsx:13-21](file://frontend/src/app/doctor/dashboard/page.tsx#L13-L21)
- [page.tsx:65-116](file://frontend/src/app/doctor/dashboard/page.tsx#L65-L116)
- [page.tsx:70-183](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L70-L183)
- [patient-care-panel.tsx:65-106](file://frontend/src/components/patient-care-panel.tsx#L65-L106)
- [wait-time-badge.tsx:21-58](file://frontend/src/components/wait-time-badge.tsx#L21-L58)
- [esi-badge.tsx:20-39](file://frontend/src/components/esi-badge.tsx#L20-L39)
- [bed-badge.tsx:4-35](file://frontend/src/components/bed-badge.tsx#L4-L35)
- [status-indicators.tsx:15-83](file://frontend/src/components/status-indicators.tsx#L15-L83)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)

## Architecture Overview
The dashboard uses a client-side BedProvider to manage active patients and beds, rendering a prioritized queue. The patient detail page allows clinical review and ESI confirmation. Realtime events from the server trigger UI updates via TanStack Query cache invalidation and toast notifications. Backend endpoints expose encounter CRUD operations and define schemas for triage assessments, predictions, alerts, and bed assignments.

```mermaid
sequenceDiagram
participant Doc as "Doctor"
participant Dash as "Dashboard Page"
participant Store as "BedStore"
participant Panel as "Patient Care Panel"
participant Detail as "Patient Detail Page"
participant RT as "RealtimeAlerts"
participant API as "Encounters API"
participant DB as "Database"
Doc->>Dash : Open ED Queue
Dash->>Store : Read activePatients, sort by ESI + wait
Store-->>Dash : Sorted queue
Doc->>Dash : Click "Examine & View XAI"
Dash->>Detail : Navigate to /doctor/ed-stays/{id}
Detail->>Store : Load selected patient data
Store-->>Detail : Patient record (vitals, AI ESI, confidence)
Doc->>Detail : Override/Confirm ESI
Detail->>Store : updateEsi(id, level)
Store-->>Detail : Result (ok/error)
RT->>RT : Listen to realtime events
RT->>API : Invalidate queries on queue/bed updates
API->>DB : Persist changes
DB-->>API : Updated records
API-->>RT : Events (queueUpdated, bedUpdated)
RT-->>Dash : Refresh queue display
```

**Diagram sources**
- [page.tsx:13-21](file://frontend/src/app/doctor/dashboard/page.tsx#L13-L21)
- [page.tsx:18-55](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L55)
- [bed-store.tsx:233-271](file://frontend/src/lib/bed-store.tsx#L233-L271)
- [realtime-alerts.tsx:36-73](file://frontend/src/components/realtime-alerts.tsx#L36-L73)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [entities.py:88-274](file://backend/app/models/entities.py#L88-L274)

## Detailed Component Analysis

### Doctor Dashboard Queue
- Sorting logic: Patients are filtered to active visits and sorted first by effective ESI (ascending severity) and then by descending wait minutes.
- Row highlights: ESI 1–2 rows are highlighted to indicate critical cases.
- Columns:
  - Patient: name, visit ID, age, sex.
  - Chief complaint: truncated text preview.
  - Wait time: rendered by WaitTimeBadge using ESI-specific targets.
  - Bed: rendered by BedBadge showing assigned bed or unassigned state.
  - ESI (AI): rendered by EsiBadge; pulses for critical levels.
  - Action: navigates to patient detail for examination and XAI view.

```mermaid
flowchart TD
Start(["Render Queue"]) --> Filter["Filter Active Visits"]
Filter --> Sort["Sort by Effective ESI Ascending<br/>Then by Wait Minutes Descending"]
Sort --> RenderRows["Render Rows with Badges"]
RenderRows --> Highlight{"ESI 1 or 2?"}
Highlight --> |Yes| MarkCritical["Highlight Row"]
Highlight --> |No| KeepNormal["Keep Normal Style"]
MarkCritical --> End(["Display Queue"])
KeepNormal --> End
```

**Diagram sources**
- [page.tsx:13-21](file://frontend/src/app/doctor/dashboard/page.tsx#L13-L21)
- [page.tsx:65-116](file://frontend/src/app/doctor/dashboard/page.tsx#L65-L116)

**Section sources**
- [page.tsx:13-21](file://frontend/src/app/doctor/dashboard/page.tsx#L13-L21)
- [page.tsx:65-116](file://frontend/src/app/doctor/dashboard/page.tsx#L65-L116)

### Patient Detail and ESI Confirmation
- Displays patient demographics, bed assignment, wait time, and vitals (HR, SpO2, BP).
- Shows chief complaint and AI-predicted ESI with confidence score.
- Allows ESI override with reason capture and confirmation; resets to AI suggestion if desired.
- Navigates back to the queue after confirmation.

```mermaid
sequenceDiagram
participant Doc as "Doctor"
participant Detail as "Patient Detail Page"
participant Store as "BedStore"
participant Toast as "Toasts"
Doc->>Detail : Open patient stay
Detail->>Store : Get selected patient
Store-->>Detail : Patient record
Doc->>Detail : Select override ESI
Detail->>Store : updateEsi(id, level)
Store-->>Detail : { ok | error }
alt Success
Detail->>Toast : Show success message
Detail->>Doc : Navigate back to queue
else Error
Detail->>Toast : Show error message
end
```

**Diagram sources**
- [page.tsx:18-55](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L55)
- [page.tsx:70-183](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L70-L183)
- [bed-store.tsx:233-271](file://frontend/src/lib/bed-store.tsx#L233-L271)

**Section sources**
- [page.tsx:18-55](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L55)
- [page.tsx:70-183](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L70-L183)
- [bed-store.tsx:233-271](file://frontend/src/lib/bed-store.tsx#L233-L271)

### Patient Care Panel (Bed Management and Visit Completion)
- Selects an active patient and shows current ESI and bed.
- Assigns or releases beds with validation and feedback.
- Updates ESI based on clinical assessment.
- Completes visit with disposition selection and clears bed assignment.

```mermaid
flowchart TD
Sel["Select Patient"] --> Assign{"Assign Bed?"}
Assign --> |Yes| ValidateBed["Validate Bed Availability"]
ValidateBed --> UpdateState["Update Bed & Patient State"]
UpdateState --> Feedback["Show Success/Error"]
Assign --> |No| Release{"Release Bed?"}
Release --> |Yes| ClearBed["Clear Bed Assignment"]
ClearBed --> Feedback
Release --> |No| Disposition{"Complete Visit?"}
Disposition --> |Yes| SetDisposition["Set Disposition & Departure"]
SetDisposition --> Feedback
Disposition --> |No| End(["Idle"])
Feedback --> End
```

**Diagram sources**
- [patient-care-panel.tsx:65-106](file://frontend/src/components/patient-care-panel.tsx#L65-L106)
- [patient-care-panel.tsx:173-283](file://frontend/src/components/patient-care-panel.tsx#L173-L283)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [bed-store.tsx:198-231](file://frontend/src/lib/bed-store.tsx#L198-L231)
- [bed-store.tsx:273-318](file://frontend/src/lib/bed-store.tsx#L273-L318)

**Section sources**
- [patient-care-panel.tsx:65-106](file://frontend/src/components/patient-care-panel.tsx#L65-L106)
- [patient-care-panel.tsx:173-283](file://frontend/src/components/patient-care-panel.tsx#L173-L283)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [bed-store.tsx:198-231](file://frontend/src/lib/bed-store.tsx#L198-L231)
- [bed-store.tsx:273-318](file://frontend/src/lib/bed-store.tsx#L273-L318)

### Wait Time Evaluation and Badges
- Targets per ESI: immediate for ESI 1; short target for ESI 2; aging thresholds for ESI 3–5.
- States: immediate, on_track, at_risk (approaching threshold), breached (over target).
- Badge displays current wait vs target and pulses when breached.

```mermaid
flowchart TD
Input["ESI + Wait Minutes"] --> Target["Lookup Target by ESI"]
Target --> Check{"ESI == 1?"}
Check --> |Yes| Immediate["Status: immediate"]
Check --> |No| Remaining["Compute remaining = target - wait"]
Remaining --> Breach{"remaining <= 0?"}
Breach --> |Yes| Over["Status: breached<br/>overByMinutes > 0"]
Breach --> |No| AtRisk{"wait >= 80% of target?"}
AtRisk --> |Yes| Risk["Status: at_risk"]
AtRisk --> |No| Track["Status: on_track"]
Immediate --> Badge["Render WaitTimeBadge"]
Over --> Badge
Risk --> Badge
Track --> Badge
```

**Diagram sources**
- [queue-targets.ts:11-78](file://frontend/src/lib/queue-targets.ts#L11-L78)
- [wait-time-badge.tsx:21-58](file://frontend/src/components/wait-time-badge.tsx#L21-L58)

**Section sources**
- [queue-targets.ts:11-78](file://frontend/src/lib/queue-targets.ts#L11-L78)
- [wait-time-badge.tsx:21-58](file://frontend/src/components/wait-time-badge.tsx#L21-L58)

### Realtime Updates and Status Indicators
- WebSocket connection status pill indicates realtime connectivity; falls back to polling when offline.
- Backend health pill shows REST API availability.
- RealtimeAlerts listens for alert creation, prediction readiness, and queue/bed updates; shows toasts and invalidates relevant queries.

```mermaid
sequenceDiagram
participant UI as "UI"
participant WS as "WebSocket Client"
participant RT as "RealtimeAlerts"
participant Q as "TanStack Query"
UI->>WS : Connect
WS-->>RT : Event : alertNew / predictionReady / queueUpdated / bedUpdated
RT->>Q : invalidateQueries(queue/bed)
RT->>UI : Show toast (critical/warning/success)
Q-->>UI : Refetch data and re-render
```

**Diagram sources**
- [status-indicators.tsx:15-83](file://frontend/src/components/status-indicators.tsx#L15-L83)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)

**Section sources**
- [status-indicators.tsx:15-83](file://frontend/src/components/status-indicators.tsx#L15-L83)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)

## Dependency Analysis
- Frontend dependencies:
  - Dashboard depends on BedStore for activePatients and sorting.
  - Patient detail depends on BedStore for ESI override and navigation.
  - Patient Care Panel depends on BedStore for bed assignment/release and visit completion.
  - Wait time evaluation depends on queue-targets module.
  - RealtimeAlerts depends on WebSocket hooks and TanStack Query keys.
- Backend dependencies:
  - Encounters API exposes create/get/update endpoints secured by role checks.
  - Schemas define validated structures for vital signs, triage assessments, predictions, reviews, queue entries, and bed assignments.
  - Entities map to PostgreSQL tables for visits, assessments, vital signs, predictions, reviews, queue entries, beds, assignments, alerts, and notifications.

```mermaid
graph LR
Dash["Dashboard"] --> Store["BedStore"]
Detail["Patient Detail"] --> Store
Panel["Care Panel"] --> Store
Store --> API["Encounters API"]
API --> Schema["Schemas"]
Schema --> Model["Entities (DB)"]
RT["RealtimeAlerts"] --> Q["TanStack Query"]
Q --> API
```

**Diagram sources**
- [page.tsx:13-21](file://frontend/src/app/doctor/dashboard/page.tsx#L13-L21)
- [page.tsx:18-55](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L55)
- [patient-care-panel.tsx:24-32](file://frontend/src/components/patient-care-panel.tsx#L24-L32)
- [bed-store.tsx:90-371](file://frontend/src/lib/bed-store.tsx#L90-L371)
- [encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [emergency.py:141-303](file://backend/app/schemas/emergency.py#L141-L303)
- [entities.py:88-274](file://backend/app/models/entities.py#L88-L274)

**Section sources**
- [bed-store.tsx:90-371](file://frontend/src/lib/bed-store.tsx#L90-L371)
- [encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [emergency.py:141-303](file://backend/app/schemas/emergency.py#L141-L303)
- [entities.py:88-274](file://backend/app/models/entities.py#L88-L274)

## Performance Considerations
- Sorting active patients by ESI and wait time is O(n log n); acceptable for typical ED volumes.
- Local state in BedStore avoids unnecessary network calls; persist to localStorage for resilience.
- Realtime updates minimize refetches by invalidating only relevant query keys.
- Use compact badges and minimal re-renders to keep the queue responsive under load.
- Consider debouncing rapid ESI overrides and bed changes to reduce state churn.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- No patients in queue: Ensure active visits exist and are not completed; verify BedStore filters active statuses.
- Cannot assign bed: Validate bed availability and patient status; check error messages returned by BedStore.
- ESI update fails: Confirm patient is still active; check for errors returned by updateEsi.
- Realtime not updating: Check WebSocket status pill; ensure RealtimeAlerts is mounted and socket connected; verify backend health pill.
- Backend offline: If API health is down, UI may rely on prototype data; restore backend connectivity to sync changes.

**Section sources**
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [bed-store.tsx:198-231](file://frontend/src/lib/bed-store.tsx#L198-L231)
- [bed-store.tsx:233-271](file://frontend/src/lib/bed-store.tsx#L233-L271)
- [status-indicators.tsx:15-83](file://frontend/src/components/status-indicators.tsx#L15-L83)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)

## Conclusion
The doctor dashboard provides a clear, prioritized view of ED patients with actionable insights into vitals, chief complaints, bed assignments, and AI-predicted ESI levels with confidence. Interactive features enable efficient bed management, ESI confirmation or override, and visit completion. Realtime updates and status indicators ensure clinicians remain informed during high-volume periods. Following the guidance here helps interpret wait time badges, understand ESI severity, and navigate quickly between patients to optimize care delivery.

[No sources needed since this section summarizes without analyzing specific files]