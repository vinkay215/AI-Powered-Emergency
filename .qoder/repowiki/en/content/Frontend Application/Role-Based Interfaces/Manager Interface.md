# Manager Interface

<cite>
**Referenced Files in This Document**
- [page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)
- [page.tsx](file://frontend/src/app/manager/beds/grid/page.tsx)
- [bed-map.tsx](file://frontend/src/components/bed-map.tsx)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [mock-data.ts](file://frontend/src/lib/mock-data.ts)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [esi-badge.tsx](file://frontend/src/components/esi-badge.tsx)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [index.ts](file://frontend/src/types/index.ts)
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
This document explains the Manager interface for department oversight and resource management in the Emergency Department (ED). It covers:
- Department dashboard for monitoring patient flow, wait times, capacity utilization, and key performance indicators (KPIs)
- Bed grid management system for visualizing bed occupancy, assignments, turnover, and resource allocation
- Performance reporting tools for operational metrics, quality indicators, and efficiency analytics
- Queue management interface for optimizing prioritization, reducing wait times, and distributing resources
- Alerting systems for critical situations, escalation procedures, and real-time monitoring dashboards
- Examples of data visualization components, KPI tracking, and operational decision support tools

The implementation is a client-side Next.js application with a shared state store for beds and patients, reusable UI components for badges and status indicators, and a centralized real-time alerting system that integrates WebSocket events to keep dashboards current.

## Project Structure
The manager interface spans several pages and shared components:
- Manager Dashboard page provides high-level KPIs and quick navigation to detailed views
- Bed Grid page shows a tile-based view of ED bed occupancy and assignment
- Shared Bed Map component renders zones and tiles for interactive or read-only scenarios
- Realtime Alerts component centralizes toast notifications and cache invalidation on events
- Bed Store manages in-memory state for beds and patients with persistence via localStorage
- Queue Targets define ESI-based wait time thresholds and evaluation logic
- Wait Time Badge and ESI Badge provide consistent visual signals across the UI
- Realtime Events define the contract between backend and frontend for live updates
- Status Indicators show WebSocket and API health for situational awareness
- Types define shared enums and labels used throughout the app

```mermaid
graph TB
subgraph "Manager Pages"
MD["Manager Dashboard"]
MG["Bed Grid Page"]
end
subgraph "Shared Components"
BM["Bed Map"]
RA["Realtime Alerts"]
WTB["Wait Time Badge"]
EB["ESI Badge"]
SI["Status Indicators"]
end
subgraph "State & Logic"
BS["Bed Store"]
QT["Queue Targets"]
EVT["Realtime Events"]
MDATA["Mock Data"]
TYPES["Types"]
end
MD --> BS
MG --> BS
BM --> BS
RA --> EVT
WTB --> QT
SI --> EVT
MD --> WTB
MD --> EB
MG --> EB
BM --> TYPES
BS --> MDATA
BS --> TYPES
```

**Diagram sources**
- [page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)
- [page.tsx](file://frontend/src/app/manager/beds/grid/page.tsx)
- [bed-map.tsx](file://frontend/src/components/bed-map.tsx)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [esi-badge.tsx](file://frontend/src/components/esi-badge.tsx)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [mock-data.ts](file://frontend/src/lib/mock-data.ts)
- [index.ts](file://frontend/src/types/index.ts)

**Section sources**
- [page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)
- [page.tsx](file://frontend/src/app/manager/beds/grid/page.tsx)
- [bed-map.tsx](file://frontend/src/components/bed-map.tsx)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [esi-badge.tsx](file://frontend/src/components/esi-badge.tsx)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [mock-data.ts](file://frontend/src/lib/mock-data.ts)
- [index.ts](file://frontend/src/types/index.ts)

## Core Components
- Manager Dashboard: Displays KPIs such as waiting patients, average wait time, bed occupancy rate, and session alerts count. Provides quick link to the bed grid.
- Bed Grid Page: Renders a responsive grid of bed tiles showing occupancy, assigned patient info, and ESI level when occupied.
- Bed Map Component: Groups beds by zone (Resus, Acute, Observation), shows counts of available vs occupied, and supports optional interactivity for selection.
- Realtime Alerts: Centralized handler for WebSocket events that displays toasts and invalidates cached queries for queue and bed updates.
- Bed Store: Manages beds and patients state, including assign/release bed, update ESI, complete visit, and derived active patients list; persists to localStorage.
- Queue Targets: Defines ESI-based wait time targets and evaluates whether a patient is immediate, on track, at risk, or breached.
- Wait Time Badge: Visual indicator of wait time against ESI targets, with styling for breach and risk states.
- ESI Badge: Consistent badge rendering for triage levels with compact mode.
- Status Indicators: Shows WebSocket connection status and backend API health for operational awareness.
- Types: Shared enums and labels for roles, visit statuses, dispositions, bed zones, and queue items.

**Section sources**
- [page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)
- [page.tsx](file://frontend/src/app/manager/beds/grid/page.tsx)
- [bed-map.tsx](file://frontend/src/components/bed-map.tsx)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [esi-badge.tsx](file://frontend/src/components/esi-badge.tsx)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [index.ts](file://frontend/src/types/index.ts)

## Architecture Overview
The manager interface uses a client-side architecture with:
- React components for pages and shared UI
- A context-based Bed Store for state management and business logic
- Realtime event handling via WebSocket hooks and centralized alerting
- Reusable components for badges and status indicators
- Mock data and types to drive initial state and consistent labeling

```mermaid
sequenceDiagram
participant User as "Manager User"
participant Dash as "Manager Dashboard"
participant Store as "Bed Store"
participant Alerts as "Realtime Alerts"
participant WS as "WebSocket Events"
participant Cache as "TanStack Query"
User->>Dash : Open dashboard
Dash->>Store : Read beds, activePatients, currentEsi
Store-->>Dash : State snapshot
Dash->>Dash : Compute KPIs (waiting, avg wait, occupancy)
Dash->>Alerts : Subscribe to alert : new
WS-->>Alerts : alert : new payload
Alerts->>Cache : Invalidate queries
Alerts-->>User : Toast notification
Dash->>Dash : Update alertsCount on alert : new
```

**Diagram sources**
- [page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [events.ts](file://frontend/src/lib/realtime/events.ts)

## Detailed Component Analysis

### Manager Dashboard
- Purpose: Provide an at-a-glance view of ED operations with KPIs and quick actions
- Key metrics:
  - Waiting patients count and critical ESI 1–2 count
  - Average wait time for queue patients
  - Bed occupancy rate with visual progress bar
  - Session alert counter for critical events
- Interactions:
  - Navigate to Bed Grid for detailed bed management
  - Realtime alert counter increments on new alerts
- Data sources:
  - Bed Store for beds and active patients
  - Realtime events for alert counting

```mermaid
flowchart TD
Start(["Dashboard Load"]) --> GetState["Read beds and activePatients from Bed Store"]
GetState --> ComputeMetrics["Compute:<br/>- Waiting patients<br/>- Avg wait time<br/>- Occupancy rate<br/>- Critical ESI 1-2"]
ComputeMetrics --> RenderKPIs["Render KPI cards"]
RenderKPIs --> ListenAlerts["Subscribe to alert:new"]
ListenAlerts --> IncrementCounter["Increment alertsCount on alert:new"]
IncrementCounter --> End(["Dashboard Updated"])
```

**Diagram sources**
- [page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [events.ts](file://frontend/src/lib/realtime/events.ts)

**Section sources**
- [page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [events.ts](file://frontend/src/lib/realtime/events.ts)

### Bed Grid Management System
- Purpose: Visualize bed occupancy, assignments, and ESI levels in a responsive grid
- Features:
  - Tile per bed with ID, status, and patient details when occupied
  - ESI badge shown for occupied beds
  - Navigation back to dashboard
- Data source: Bed Store for beds array

```mermaid
classDiagram
class BedGridPage {
+renderBeds()
+navigateBack()
}
class BedStore {
+beds : BedRecord[]
+assignBed(patientId, bedId)
+releaseBed(id)
+updateEsi(patientId, esi)
+completeVisit(patientId, disposition)
}
class EsiBadge {
+level : EsiLevel
+compact : boolean
}
BedGridPage --> BedStore : "reads beds"
BedGridPage --> EsiBadge : "displays ESI"
```

**Diagram sources**
- [page.tsx](file://frontend/src/app/manager/beds/grid/page.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [esi-badge.tsx](file://frontend/src/components/esi-badge.tsx)

**Section sources**
- [page.tsx](file://frontend/src/app/manager/beds/grid/page.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [esi-badge.tsx](file://frontend/src/components/esi-badge.tsx)

### Bed Map Component
- Purpose: Group beds by zone and render tiles with availability and occupancy counts
- Capabilities:
  - Zone grouping (Resus, Acute, Observation)
  - Optional interactivity for selecting beds
  - Tooltip hints for bed status and zone
- Data source: Bed Store for beds array

```mermaid
flowchart TD
Init["Mount BedMap"] --> FetchBeds["Read beds from Bed Store"]
FetchBeds --> GroupZones["Group beds by zone"]
GroupZones --> RenderTiles["Render tiles per zone"]
RenderTiles --> Interactive{"Interactive mode?"}
Interactive --> |Yes| OnSelect["onSelect bed callback"]
Interactive --> |No| ReadOnly["Read-only display"]
OnSelect --> End(["Selection handled"])
ReadOnly --> End
```

**Diagram sources**
- [bed-map.tsx](file://frontend/src/components/bed-map.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)

**Section sources**
- [bed-map.tsx](file://frontend/src/components/bed-map.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)

### Realtime Alerting System
- Purpose: Centralize real-time notifications and cache invalidation for queue and bed updates
- Behavior:
  - Subscribes to alert:new and ai:prediction_ready events
  - Classifies alerts into critical or warning based on severity and ESI
  - Invalidates TanStack Query caches on queue and bed updates
  - Displays toasts with rich colors and close buttons
- Integration: Uses WebSocket hooks and event contracts

```mermaid
sequenceDiagram
participant WS as "WebSocket"
participant RA as "Realtime Alerts"
participant C as "TanStack Query"
participant UI as "UI Components"
WS-->>RA : alert : new payload
RA->>RA : classifyAlert(payload)
alt critical
RA-->>UI : toast.error(title, description)
else warning
RA-->>UI : toast.warning(title, description)
end
RA->>C : invalidateQueries()
WS-->>RA : queue : updated / bed : updated
RA->>C : invalidateQueries({ queryKey })
```

**Diagram sources**
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [events.ts](file://frontend/src/lib/realtime/events.ts)

**Section sources**
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [events.ts](file://frontend/src/lib/realtime/events.ts)

### Queue Management and Wait Time Evaluation
- Purpose: Define ESI-based wait time targets and evaluate queue performance
- Features:
  - Targets per ESI level (immediate for ESI 1, thresholds for others)
  - Evaluation returns status: immediate, on_track, at_risk, breached
  - Supports aging mechanism conceptually to avoid neglecting long waits
- Usage:
  - Wait Time Badge renders status and target comparisons
  - Dashboard computes average wait time for queue patients

```mermaid
flowchart TD
Input["Input: esi, waitMinutes"] --> Target["Lookup targetMinutes by ESI"]
Target --> CheckImmediate{"ESI == 1?"}
CheckImmediate --> |Yes| Immediate["Return immediate"]
CheckImmediate --> |No| Remaining["remaining = target - wait"]
Remaining --> Breached{"remaining <= 0?"}
Breached --> |Yes| Breach["Return breached with overByMinutes"]
Breached --> |No| AtRisk{"wait >= 80% of target?"}
AtRisk --> |Yes| Risk["Return at_risk with remaining"]
AtRisk --> |No| Track["Return on_track with remaining"]
```

**Diagram sources**
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)

**Section sources**
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)

### Performance Reporting Tools
- Purpose: Provide operational metrics and quality indicators for managers
- Metrics implemented:
  - Waiting patients count and critical ESI 1–2 count
  - Average wait time for queue patients
  - Bed occupancy rate with visual progress indicator
  - Session alert count for critical events
- Visualization:
  - KPI cards with icons and concise summaries
  - Progress bars for occupancy
  - Badges for ESI and wait time status

```mermaid
graph LR
KPIs["KPI Cards"] --> Waiting["Waiting Patients"]
KPIs --> AvgWait["Average Wait Time"]
KPIs --> Occupancy["Bed Occupancy Rate"]
KPIs --> Alerts["Session Alerts Count"]
KPIs --> Nav["Navigate to Bed Grid"]
```

**Diagram sources**
- [page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)

**Section sources**
- [page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)

### Data Visualization Components
- ESI Badge: Displays triage level with color-coded styles and compact mode
- Wait Time Badge: Shows wait time relative to ESI targets with status styling and animations for breaches
- Status Indicators: Show WebSocket connection status and backend API health for situational awareness

```mermaid
classDiagram
class EsiBadge {
+level : EsiLevel
+compact : boolean
}
class WaitTimeBadge {
+esi : EsiLevel
+waitMinutes : number
+showTarget : boolean
}
class StatusIndicators {
+RealtimeStatusPill()
+BackendStatusPill()
}
WaitTimeBadge --> EsiBadge : "used alongside"
StatusIndicators --> EsiBadge : "contextual use"
```

**Diagram sources**
- [esi-badge.tsx](file://frontend/src/components/esi-badge.tsx)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)

**Section sources**
- [esi-badge.tsx](file://frontend/src/components/esi-badge.tsx)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)

## Dependency Analysis
- Manager Dashboard depends on:
  - Bed Store for beds and active patients
  - Realtime events for alert counting
  - UI components for layout and navigation
- Bed Grid depends on:
  - Bed Store for beds
  - ESI Badge for displaying triage level
- Bed Map depends on:
  - Bed Store for beds
  - Types for zone labels
- Realtime Alerts depend on:
  - WebSocket hooks and event contracts
  - TanStack Query for cache invalidation
- Queue Targets are consumed by:
  - Wait Time Badge for evaluation and display
  - Dashboard for average wait time computation
- Mock Data initializes:
  - Beds and patients for prototype state
- Types define:
  - Roles, visit statuses, dispositions, bed zones, and queue item structures

```mermaid
graph TB
MD["Manager Dashboard"] --> BS["Bed Store"]
MD --> EVT["Realtime Events"]
MG["Bed Grid Page"] --> BS
MG --> EB["ESI Badge"]
BM["Bed Map"] --> BS
BM --> T["Types"]
RA["Realtime Alerts"] --> EVT
WTB["Wait Time Badge"] --> QT["Queue Targets"]
SI["Status Indicators"] --> EVT
BS --> MDATA["Mock Data"]
```

**Diagram sources**
- [page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)
- [page.tsx](file://frontend/src/app/manager/beds/grid/page.tsx)
- [bed-map.tsx](file://frontend/src/components/bed-map.tsx)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [esi-badge.tsx](file://frontend/src/components/esi-badge.tsx)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [mock-data.ts](file://frontend/src/lib/mock-data.ts)
- [index.ts](file://frontend/src/types/index.ts)

**Section sources**
- [page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)
- [page.tsx](file://frontend/src/app/manager/beds/grid/page.tsx)
- [bed-map.tsx](file://frontend/src/components/bed-map.tsx)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [esi-badge.tsx](file://frontend/src/components/esi-badge.tsx)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [mock-data.ts](file://frontend/src/lib/mock-data.ts)
- [index.ts](file://frontend/src/types/index.ts)

## Performance Considerations
- Use memoization for derived data like active patients to minimize re-renders
- Avoid heavy computations in render loops; compute averages and occupancy rates once per state change
- Prefer lightweight components for badges and status indicators to reduce layout thrashing
- Centralize real-time event handling to prevent duplicate listeners and redundant cache invalidations
- Keep mock data minimal and initialize only necessary fields for prototype speed
- Ensure WebSocket fallback via polling maintains responsiveness when backend is offline

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Realtime alerts not showing:
  - Verify WebSocket connection status using Status Indicators
  - Ensure Realtime Alerts component is mounted and subscribed to events
  - Check event payloads match expected structure for classification
- Bed assignments failing:
  - Validate bed IDs and patient IDs exist in Bed Store
  - Confirm patient is still in an active ED visit before assigning
  - Check for conflicts if bed is already occupied by another patient
- Queue metrics incorrect:
  - Ensure active patients filter excludes completed visits
  - Verify wait minutes are updated and computed correctly for average
- Cache not refreshing:
  - Confirm real-time events trigger cache invalidation for queue and beds
  - Check TanStack Query keys align with event handlers

**Section sources**
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [events.ts](file://frontend/src/lib/realtime/events.ts)

## Conclusion
The Manager interface provides a comprehensive set of tools for overseeing ED operations:
- Dashboard KPIs offer immediate insight into patient flow, wait times, capacity, and alerts
- Bed Grid and Bed Map enable clear visualization of occupancy and assignments
- Realtime Alerting ensures timely notifications and synchronized data across components
- Queue Targets and Wait Time Badges support prioritization and adherence to service level goals
- Status Indicators maintain operational awareness of connectivity and backend health

These components collectively support efficient resource allocation, rapid response to critical cases, and informed decision-making for department managers.

[No sources needed since this section summarizes without analyzing specific files]