# Manager Dashboard Guide

<cite>
**Referenced Files in This Document**
- [frontend/src/app/manager/dashboard/page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)
- [frontend/src/app/manager/beds/grid/page.tsx](file://frontend/src/app/manager/beds/grid/page.tsx)
- [frontend/src/components/bed-map.tsx](file://frontend/src/components/bed-map.tsx)
- [frontend/src/lib/bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [frontend/src/components/realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [frontend/src/lib/mock-data.ts](file://frontend/src/lib/mock-data.ts)
- [frontend/src/lib/realtime/events.ts](file://frontend/src/lib/realtime/events.ts)
- [backend/app/api/routes.py](file://backend/app/api/routes.py)
- [backend/app/schemas/emergency.py](file://backend/app/schemas/emergency.py)
- [backend/app/repositories/emergency.py](file://backend/app/repositories/emergency.py)
- [database/migrations/001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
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
This guide explains the Manager Dashboard for monitoring Emergency Department (ED) operations and resource management. It covers real-time metrics, bed grid management, reporting capabilities, alerting, staff coordination, and integration points with the backend and hospital systems. The dashboard helps managers identify bottlenecks, optimize patient flow, and manage surge capacity using live data and actionable insights.

## Project Structure
The manager-facing features are implemented as Next.js client pages that consume a shared bed store and optional real-time events. The backend exposes REST endpoints for patients, visits, queue, beds, alerts, and notifications. Database migrations define the ED schema including beds, assignments, queue entries, and alerts.

```mermaid
graph TB
subgraph "Frontend"
MDashboard["Manager Dashboard Page"]
MBedsGrid["Manager Beds Grid Page"]
BedMap["Bed Map Component"]
BedStore["Bed Store (Context)"]
Alerts["Realtime Alerts"]
end
subgraph "Backend"
API["FastAPI Routes"]
Repo["Emergency Repository"]
DB["PostgreSQL"]
end
MDashboard --> BedStore
MBedsGrid --> BedStore
BedMap --> BedStore
Alerts --> API
MDashboard -.-> API
MBedsGrid -.-> API
BedStore -.-> API
API --> Repo
Repo --> DB
```

**Diagram sources**
- [frontend/src/app/manager/dashboard/page.tsx:14-119](file://frontend/src/app/manager/dashboard/page.tsx#L14-L119)
- [frontend/src/app/manager/beds/grid/page.tsx:11-78](file://frontend/src/app/manager/beds/grid/page.tsx#L11-L78)
- [frontend/src/components/bed-map.tsx:8-82](file://frontend/src/components/bed-map.tsx#L8-L82)
- [frontend/src/lib/bed-store.tsx:90-372](file://frontend/src/lib/bed-store.tsx#L90-L372)
- [frontend/src/components/realtime-alerts.tsx:29-76](file://frontend/src/components/realtime-alerts.tsx#L29-L76)
- [backend/app/api/routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [backend/app/repositories/emergency.py:66-200](file://backend/app/repositories/emergency.py#L66-L200)
- [database/migrations/001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)

**Section sources**
- [frontend/src/app/manager/dashboard/page.tsx:14-119](file://frontend/src/app/manager/dashboard/page.tsx#L14-L119)
- [frontend/src/app/manager/beds/grid/page.tsx:11-78](file://frontend/src/app/manager/beds/grid/page.tsx#L11-L78)
- [backend/app/api/routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [database/migrations/001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)

## Core Components
- Manager Dashboard page: Displays real-time KPIs such as waiting patients, average wait time, bed occupancy rate, and session alert count. It links to the detailed bed grid view.
- Manager Beds Grid page: Visualizes all ED beds with status and occupied patient details; supports quick navigation back to the overview.
- Bed Map component: Groups beds by zones (Resus, Acute, Observation), shows availability counts, and provides interactive selection when enabled.
- Bed Store (React Context): Manages beds and patients state, enforces assignment/release rules, updates ESI, completes visits, and persists to localStorage.
- Realtime Alerts: Centralized toast notifications for critical alerts, AI prediction readiness, queue updates, and bed updates; invalidates queries on changes.

Key metrics computed on the dashboard:
- Waiting patients: Count of active patients in intake or awaiting review states.
- Average wait time: Mean wait minutes across waiting patients.
- Bed occupancy rate: Percentage of occupied beds out of total beds.
- Critical patients: Count of high-acuity patients (ESI 1–2).

**Section sources**
- [frontend/src/app/manager/dashboard/page.tsx:14-119](file://frontend/src/app/manager/dashboard/page.tsx#L14-L119)
- [frontend/src/app/manager/beds/grid/page.tsx:11-78](file://frontend/src/app/manager/beds/grid/page.tsx#L11-L78)
- [frontend/src/components/bed-map.tsx:8-82](file://frontend/src/components/bed-map.tsx#L8-L82)
- [frontend/src/lib/bed-store.tsx:90-372](file://frontend/src/lib/bed-store.tsx#L90-L372)
- [frontend/src/components/realtime-alerts.tsx:29-76](file://frontend/src/components/realtime-alerts.tsx#L29-L76)

## Architecture Overview
The manager dashboard integrates with the backend via REST APIs and real-time events. The frontend uses React Context for local state and persistence, while the backend provides transactional services and database access. Alerts and predictions are surfaced through WebSocket-like events handled centrally.

```mermaid
sequenceDiagram
participant UI as "Manager Dashboard UI"
participant Store as "Bed Store"
participant API as "Backend API"
participant Repo as "Repository"
participant DB as "Database"
UI->>Store : Read beds/patients (local state)
UI->>API : GET /api/v1/beds
API->>Repo : list_beds()
Repo->>DB : Query beds and assignments
DB-->>Repo : Bed records
Repo-->>API : Bed list
API-->>UI : Bed data
UI->>API : POST /api/v1/alerts (optional)
API->>Repo : create_alert()
Repo->>DB : Insert alert
DB-->>Repo : Acknowledged
Repo-->>API : Alert created
API-->>UI : Success
```

**Diagram sources**
- [frontend/src/lib/bed-store.tsx:90-372](file://frontend/src/lib/bed-store.tsx#L90-L372)
- [backend/app/api/routes.py:284-330](file://backend/app/api/routes.py#L284-L330)
- [backend/app/repositories/emergency.py:66-200](file://backend/app/repositories/emergency.py#L66-L200)
- [database/migrations/001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)

## Detailed Component Analysis

### Manager Dashboard Metrics
- Waiting Patients: Filters active patients by intake or awaiting_review status.
- Average Wait Time: Computes mean waitMinutes across waiting patients.
- Bed Occupancy Rate: Calculates occupied beds divided by total beds.
- Critical Patients: Counts patients with ESI 1–2.
- Session Alerts: Increments on new alert events received via real-time hooks.

Operational guidance:
- If average wait time exceeds thresholds, consider reallocating staff or opening overflow beds.
- High occupancy (>80%) triggers visual warnings; plan surge capacity and cross-department support.
- Monitor critical patient count to ensure rapid triage and bed placement.

**Section sources**
- [frontend/src/app/manager/dashboard/page.tsx:14-119](file://frontend/src/app/manager/dashboard/page.tsx#L14-L119)
- [frontend/src/lib/bed-store.tsx:90-372](file://frontend/src/lib/bed-store.tsx#L90-L372)

### Bed Grid Interface
- Displays all ED beds grouped by zone with clear status indicators.
- Shows patient name and ID when occupied; highlights ESI level for clinical context.
- Provides quick navigation between overview and detailed grid views.

Capacity planning and resource allocation:
- Use zone-based grouping to balance load across Resus, Acute, and Observation areas.
- Track available vs occupied counts to inform staffing and equipment deployment.
- Integrate with bed assignment workflows to move patients efficiently.

**Section sources**
- [frontend/src/app/manager/beds/grid/page.tsx:11-78](file://frontend/src/app/manager/beds/grid/page.tsx#L11-L78)
- [frontend/src/components/bed-map.tsx:8-82](file://frontend/src/components/bed-map.tsx#L8-L82)
- [frontend/src/lib/mock-data.ts:51-87](file://frontend/src/lib/mock-data.ts#L51-L87)

### Bed Assignment Workflow
The bed store enforces safe transitions:
- Assign bed to an active patient only if target bed is available or already assigned to the same patient.
- Release bed clears patient association and marks bed available.
- Update ESI propagates to bed display for clinical visibility.
- Complete visit finalizes disposition, releases bed, and timestamps departure.

```mermaid
flowchart TD
Start(["Assign Bed"]) --> Validate["Validate inputs<br/>patientId, bedId"]
Validate --> CheckBed{"Bed exists and available?"}
CheckBed --> |No| ErrorBed["Return error: bed not found or occupied"]
CheckBed --> |Yes| CheckPatient{"Patient active and not already at this bed?"}
CheckPatient --> |No| ErrorPatient["Return error: patient inactive or already assigned"]
CheckPatient --> |Yes| UpdateState["Update bed status to occupied<br/>Set patient info and ESI<br/>Update patient bedId and status"]
UpdateState --> ReturnOk["Return success"]
ErrorBed --> End(["Exit"])
ErrorPatient --> End
ReturnOk --> End
```

**Diagram sources**
- [frontend/src/lib/bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)

**Section sources**
- [frontend/src/lib/bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [frontend/src/lib/bed-store.tsx:198-231](file://frontend/src/lib/bed-store.tsx#L198-L231)
- [frontend/src/lib/bed-store.tsx:233-271](file://frontend/src/lib/bed-store.tsx#L233-L271)
- [frontend/src/lib/bed-store.tsx:273-318](file://frontend/src/lib/bed-store.tsx#L273-L318)

### Reporting Capabilities
- Operational reports can be derived from:
  - Queue entries and statuses for throughput analysis.
  - Bed assignments and durations for utilization metrics.
  - Alerts and notifications for compliance and safety tracking.
  - Visit dispositions for outcomes and length-of-stay calculations.
- Backend schemas define structured contracts for these entities, enabling consistent reporting pipelines.

Suggested report themes:
- Daily ED throughput: admissions, discharges, transfers, left AMA.
- Bed utilization by zone and shift.
- Average wait times and bottleneck identification.
- Alert frequency and resolution rates.
- Staff performance indicators based on assignment and release actions.

**Section sources**
- [backend/app/schemas/emergency.py:308-403](file://backend/app/schemas/emergency.py#L308-L403)
- [database/migrations/001_initial_ed_schema.sql:112-149](file://database/migrations/001_initial_ed_schema.sql#L112-L149)

### Alert Management
- Centralized alerts surface critical situations (e.g., ESI 1–2 arrivals, overcrowding).
- Toast notifications deduplicate repeated alerts per visit or patient.
- Real-time events trigger query invalidation to keep dashboards current.

Alert handling flow:
- Backend emits alert events (or creates alerts via API).
- Frontend classifies severity and displays appropriate toasts.
- Managers acknowledge or act on alerts to mitigate risks.

**Section sources**
- [frontend/src/components/realtime-alerts.tsx:29-76](file://frontend/src/components/realtime-alerts.tsx#L29-L76)
- [frontend/src/lib/realtime/events.ts:8-103](file://frontend/src/lib/realtime/events.ts#L8-L103)
- [backend/app/api/routes.py:313-330](file://backend/app/api/routes.py#L313-L330)

### Staff Coordination Tools
- Bed assignment and release actions enable coordinated movement of patients across zones.
- ESI updates allow clinicians to adjust priority and reflect clinical decisions.
- Real-time updates ensure all roles see consistent information for collaboration.

Best practices:
- Assign high-acuity patients to Resus first.
- Use zone labels to distribute workload evenly.
- Log actions via audit mechanisms for accountability.

**Section sources**
- [frontend/src/lib/bed-store.tsx:117-318](file://frontend/src/lib/bed-store.tsx#L117-L318)
- [frontend/src/components/bed-map.tsx:8-82](file://frontend/src/components/bed-map.tsx#L8-L82)

### Integration with Hospital Information Systems
- Backend models map to a comprehensive PostgreSQL schema covering patients, visits, assessments, vital signs, queue policies, bed assignments, alerts, and notifications.
- REST endpoints provide standardized interfaces for external systems to integrate with ED workflows.
- Audit events capture operational changes for compliance and analytics.

Integration points:
- Create/update patients and visits.
- Manage queue entries and priorities.
- Record vital signs and triage assessments.
- Handle bed assignments and transitions.
- Emit alerts and notifications for system-wide awareness.

**Section sources**
- [backend/app/models/entities.py:35-274](file://backend/app/models/entities.py#L35-L274)
- [backend/app/api/routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [database/migrations/001_initial_ed_schema.sql:27-149](file://database/migrations/001_initial_ed_schema.sql#L27-L149)

## Dependency Analysis
The manager dashboard depends on:
- Local state via Bed Store for immediate responsiveness and persistence.
- Backend APIs for authoritative data and transactions.
- Real-time events for timely alerts and updates.
- Database schema for consistent modeling of ED operations.

```mermaid
graph LR
Dashboard["Manager Dashboard"] --> BedStore["Bed Store"]
Dashboard --> API["REST API"]
BedStore --> API
API --> Repo["Repository"]
Repo --> DB["PostgreSQL"]
Alerts["Realtime Alerts"] --> API
```

**Diagram sources**
- [frontend/src/app/manager/dashboard/page.tsx:14-119](file://frontend/src/app/manager/dashboard/page.tsx#L14-L119)
- [frontend/src/lib/bed-store.tsx:90-372](file://frontend/src/lib/bed-store.tsx#L90-L372)
- [backend/app/api/routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [backend/app/repositories/emergency.py:66-200](file://backend/app/repositories/emergency.py#L66-L200)

**Section sources**
- [frontend/src/app/manager/dashboard/page.tsx:14-119](file://frontend/src/app/manager/dashboard/page.tsx#L14-L119)
- [backend/app/api/routes.py:45-334](file://backend/app/api/routes.py#L45-L334)

## Performance Considerations
- Prefer local state for fast UI updates; synchronize with backend periodically or on actions.
- Use zone-based rendering to limit re-renders when large numbers of beds exist.
- Debounce or batch real-time events to avoid excessive toast spam.
- Cache frequently accessed data via query invalidation strategies.
- Optimize database queries with indexes on status, arrival_at, and queue_priority fields.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Bed assignment fails due to bed already occupied: Verify bed availability and ensure correct patient-bed mapping.
- Patient cannot be reassigned because visit is completed: Confirm patient status is active before assigning.
- Alerts not appearing: Ensure real-time connection is established and event listeners are mounted.
- Data inconsistencies: Check backend logs and repository errors; validate input payloads against schemas.

Operational checks:
- Validate bed IDs and patient IDs format.
- Confirm ESI values are within expected ranges.
- Review audit logs for action history and discrepancies.

**Section sources**
- [frontend/src/lib/bed-store.tsx:117-318](file://frontend/src/lib/bed-store.tsx#L117-L318)
- [frontend/src/components/realtime-alerts.tsx:29-76](file://frontend/src/components/realtime-alerts.tsx#L29-L76)
- [backend/app/repositories/emergency.py:66-200](file://backend/app/repositories/emergency.py#L66-L200)

## Conclusion
The Manager Dashboard provides a comprehensive view of ED operations with real-time metrics, interactive bed management, robust alerting, and strong integration points for reporting and system interoperability. By leveraging zone-based bed organization, clear KPIs, and centralized alerts, managers can identify bottlenecks, optimize patient flow, and manage surge capacity effectively. Use the documented workflows and best practices to maintain high performance, ensure safety, and support staff coordination across departments.

[No sources needed since this section summarizes without analyzing specific files]