# Bed Management and Patient Assignment

<cite>
**Referenced Files in This Document**
- [bed-map.tsx](file://frontend/src/components/bed-map.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [page.tsx (Nurse beds)](file://frontend/src/app/nurse/beds/page.tsx)
- [page.tsx (Manager grid)](file://frontend/src/app/manager/beds/grid/page.tsx)
- [mock-data.ts](file://frontend/src/lib/mock-data.ts)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [entities.py](file://backend/app/models/entities.py)
- [emergency.py (schemas)](file://backend/app/schemas/emergency.py)
- [emergency.py (repository)](file://backend/app/repositories/emergency.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [UI_DESIGN.md](file://docs/ui/UI_DESIGN.md)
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
This document explains the bed management system for emergency department operations. It covers how nurses view available beds, assign patients to appropriate beds based on acuity level, and monitor occupancy status. It also documents the bed map interface, status indicators, assignment workflows, transitions, discharge coordination, and integration points with patient flow systems and real-time updates.

## Project Structure
The bed management feature spans frontend UI components, a client-side state store, backend data models and repository logic, and database schema definitions:
- Frontend: Bed map visualization, nurse assignment page, manager grid view, and status indicators.
- Client state: Bed and patient records, assignment/release logic, ESI updates, and visit completion.
- Backend: Data models for beds and assignments, schemas for API contracts, and repository methods enforcing state transitions and audit logging.
- Database: Schema defining beds, assignments, and relationships to visits.

```mermaid
graph TB
subgraph "Frontend"
BM["BedMap component"]
NB["Nurse Beds Page"]
MG["Manager Grid Page"]
SI["Status Indicators"]
BS["Bed Store (client state)"]
end
subgraph "Backend"
SC["Schemas (API contracts)"]
REPO["Repository (business rules)"]
MODELS["ORM Models"]
end
subgraph "Database"
BEDS["emergency_beds"]
ASSIGN["bed_assignments"]
VISITS["ed_visits"]
end
NB --> BS
MG --> BS
BM --> BS
SI --> BS
BS --> |assign/release/update| REPO
REPO --> MODELS
REPO --> BEDS
REPO --> ASSIGN
REPO --> VISITS
```

**Diagram sources**
- [bed-map.tsx:1-134](file://frontend/src/components/bed-map.tsx#L1-L134)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [page.tsx (Nurse beds):1-133](file://frontend/src/app/nurse/beds/page.tsx#L1-L133)
- [page.tsx (Manager grid):1-78](file://frontend/src/app/manager/beds/grid/page.tsx#L1-L78)
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)
- [emergency.py (repository):455-559](file://backend/app/repositories/emergency.py#L455-L559)
- [entities.py:206-229](file://backend/app/models/entities.py#L206-L229)
- [001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)

**Section sources**
- [UI_DESIGN.md:63-72](file://docs/ui/UI_DESIGN.md#L63-L72)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [emergency.py (repository):455-559](file://backend/app/repositories/emergency.py#L455-L559)
- [001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)

## Core Components
- Bed Map: Visualizes ED beds grouped by zone (Resus, Acute, Observation), shows availability counts, and supports interactive selection when enabled.
- Nurse Beds Page: Guides nurses through selecting an unassigned active patient and assigning them to an available bed; validates inputs and provides feedback.
- Manager Grid Page: Displays all beds with current occupancy and ESI badges for occupied beds; useful for monitoring.
- Bed Store: Central client state managing beds and patients, including assignment, release, ESI updates, and visit completion; persists to localStorage.
- Status Indicators: Shows WebSocket connection status and backend health; enables real-time awareness.
- Backend Repository and Models: Define bed entities, assignment lifecycle, and enforce valid transitions with auditing.

**Section sources**
- [bed-map.tsx:1-134](file://frontend/src/components/bed-map.tsx#L1-L134)
- [page.tsx (Nurse beds):1-133](file://frontend/src/app/nurse/beds/page.tsx#L1-L133)
- [page.tsx (Manager grid):1-78](file://frontend/src/app/manager/beds/grid/page.tsx#L1-L78)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)
- [entities.py:206-229](file://backend/app/models/entities.py#L206-L229)
- [emergency.py (repository):455-559](file://backend/app/repositories/emergency.py#L455-L559)

## Architecture Overview
The system combines a reactive frontend with a transactional backend:
- Frontend components render bed maps and assignment flows using the Bed Store.
- The Bed Store enforces business rules locally (e.g., preventing double assignment) and persists state.
- Backend repository methods provide authoritative bed assignment and transition logic with constraints and audit trails.
- Real-time events are defined for alerts, queue updates, and bed updates; UI components can subscribe to these events.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant Store as "Bed Store"
participant Repo as "EmergencyRepository"
participant DB as "PostgreSQL"
Nurse->>Store : Select patient + bed
Store->>Store : Validate assignment rules
Store->>Repo : assign_bed(bed_id, visit_id, assigned_by, status)
Repo->>DB : Lock bed, check availability, create assignment
DB-->>Repo : Success
Repo-->>Store : Assignment created
Store->>Store : Update local beds/patients
Store-->>Nurse : Success feedback
```

**Diagram sources**
- [page.tsx (Nurse beds):23-37](file://frontend/src/app/nurse/beds/page.tsx#L23-L37)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [emergency.py (repository):464-507](file://backend/app/repositories/emergency.py#L464-L507)
- [entities.py:206-229](file://backend/app/models/entities.py#L206-L229)

## Detailed Component Analysis

### Bed Map Interface
- Groups beds into zones: Resus, Acute, Observation.
- Displays counts of available vs occupied beds.
- Interactive mode allows selecting beds; non-interactive mode is read-only.
- Occupied tiles show patient name; empty tiles indicate availability.

```mermaid
flowchart TD
Start(["Render BedMap"]) --> LoadBeds["Load beds from Bed Store"]
LoadBeds --> GroupZones["Group beds by zone"]
GroupZones --> RenderTiles["Render BedTile per bed"]
RenderTiles --> StatusCheck{"Is bed occupied?"}
StatusCheck --> |Yes| ShowPatient["Show patient name and ESI badge"]
StatusCheck --> |No| ShowEmpty["Show 'Trống' label"]
ShowPatient --> End(["Interactive or read-only"])
ShowEmpty --> End
```

**Diagram sources**
- [bed-map.tsx:23-80](file://frontend/src/components/bed-map.tsx#L23-L80)
- [bed-map.tsx:84-134](file://frontend/src/components/bed-map.tsx#L84-L134)

**Section sources**
- [bed-map.tsx:1-134](file://frontend/src/components/bed-map.tsx#L1-L134)
- [mock-data.ts:51-87](file://frontend/src/lib/mock-data.ts#L51-L87)

### Nurse Assignment Workflow
- Lists active patients without a bed.
- Allows selecting an available bed.
- Validates both selections before assignment.
- On success, updates local state and notifies user.

```mermaid
sequenceDiagram
participant UI as "Nurse Beds Page"
participant Store as "Bed Store"
UI->>Store : assignBed(patientId, bedId)
Store->>Store : Normalize bedId, find bed
Store->>Store : Check bed availability and patient status
Store->>Store : Update beds and patients arrays
Store-->>UI : Result {ok, error?}
UI-->>UI : Show toast success/error
```

**Diagram sources**
- [page.tsx (Nurse beds):23-37](file://frontend/src/app/nurse/beds/page.tsx#L23-L37)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)

**Section sources**
- [page.tsx (Nurse beds):1-133](file://frontend/src/app/nurse/beds/page.tsx#L1-L133)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)

### Manager Monitoring View
- Displays all beds in a responsive grid.
- Highlights occupied beds and shows ESI badge if present.
- Provides quick overview of occupancy and patient identifiers.

```mermaid
classDiagram
class BedRecord {
+string id
+EdBedZone zone
+BedStatus status
+string? patientId
+string? patientName
+EsiLevel? esi
}
class ManagerGridPage {
+render()
}
ManagerGridPage --> BedRecord : "reads"
```

**Diagram sources**
- [page.tsx (Manager grid):11-78](file://frontend/src/app/manager/beds/grid/page.tsx#L11-L78)
- [mock-data.ts:42-49](file://frontend/src/lib/mock-data.ts#L42-L49)

**Section sources**
- [page.tsx (Manager grid):1-78](file://frontend/src/app/manager/beds/grid/page.tsx#L1-L78)
- [mock-data.ts:42-49](file://frontend/src/lib/mock-data.ts#L42-L49)

### Bed Store Logic (Assignment, Release, Discharge)
- Assign bed:
  - Normalizes bed ID, checks existence and availability.
  - Ensures patient is active and not already assigned to that bed.
  - Updates bed status to occupied and links patient to bed; updates patient status accordingly.
- Release bed:
  - Finds bed via patient or bed ID; ensures it is occupied.
  - Sets bed to available and clears patient linkage.
- Complete visit:
  - Marks patient completed, sets disposition and departure time.
  - Releases any associated bed automatically.
- ESI update:
  - Updates confirmed ESI and reflects on linked bed.

```mermaid
flowchart TD
A["assignBed(patientId, bedId)"] --> B["Normalize bedId"]
B --> C{"Bed exists?"}
C --> |No| Err1["Return error: bed not found"]
C --> |Yes| D{"Bed available?"}
D --> |No| Err2["Return error: bed occupied"]
D --> |Yes| E{"Patient active?"}
E --> |No| Err3["Return error: patient not active"]
E --> |Yes| F["Update bed -> occupied, link patient, set ESI"]
F --> G["Update patient -> bedId, status in_treatment"]
G --> Ok["Return ok"]
H["releaseBed(id)"] --> I{"Bed occupied?"}
I --> |No| Err4["Return error: no bed to release"]
I --> |Yes| J["Set bed -> available, clear patient fields"]
J --> K["Clear patient.bedId"]
K --> Ok2["Return ok"]
L["completeVisit(patientId, disposition)"] --> M{"Active visit?"}
M --> |No| Err5["Return error: visit ended"]
M --> |Yes| N["Release bed if assigned"]
N --> O["Set patient -> completed, disposition, departedAt"]
O --> Ok3["Return ok"]
```

**Diagram sources**
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [bed-store.tsx:198-231](file://frontend/src/lib/bed-store.tsx#L198-L231)
- [bed-store.tsx:273-318](file://frontend/src/lib/bed-store.tsx#L273-L318)

**Section sources**
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [bed-store.tsx:198-231](file://frontend/src/lib/bed-store.tsx#L198-L231)
- [bed-store.tsx:273-318](file://frontend/src/lib/bed-store.tsx#L273-L318)

### Backend Bed Assignment and Transitions
- Assign bed:
  - Locks bed row, verifies availability, prevents duplicate active assignments per visit.
  - Creates assignment record and updates bed status.
  - Audits the action.
- Transition bed assignment:
  - Enforces allowed state transitions (reserved -> occupied/released/cancelled; occupied -> released).
  - Records timestamps and actor information; updates bed status accordingly.
  - Audits the transition.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant BE as "EmergencyRepository"
participant DB as "PostgreSQL"
FE->>BE : assign_bed(bed_id, visit_id, assigned_by, status)
BE->>DB : SELECT ... FOR UPDATE (bed)
DB-->>BE : Bed row
BE->>DB : INSERT bed_assignments
BE->>DB : UPDATE emergency_beds.status = status
BE->>DB : INSERT audit_events
DB-->>BE : Committed
BE-->>FE : Assignment result
FE->>BE : transition_bed_assignment(assignment_id, payload)
BE->>DB : SELECT ... FOR UPDATE (assignment)
BE->>DB : Validate allowed transitions
BE->>DB : UPDATE assignment + timestamps
BE->>DB : UPDATE emergency_beds.status
BE->>DB : INSERT audit_events
DB-->>BE : Committed
BE-->>FE : Updated assignment
```

**Diagram sources**
- [emergency.py (repository):464-507](file://backend/app/repositories/emergency.py#L464-L507)
- [emergency.py (repository):509-559](file://backend/app/repositories/emergency.py#L509-L559)
- [entities.py:206-229](file://backend/app/models/entities.py#L206-L229)

**Section sources**
- [emergency.py (repository):455-559](file://backend/app/repositories/emergency.py#L455-L559)
- [entities.py:206-229](file://backend/app/models/entities.py#L206-L229)

### Real-Time Updates and Integration Points
- Real-time event contract defines events such as bed updates, queue updates, and alerts.
- Status indicators display WebSocket connectivity and backend health; UI can react to changes.
- While the current prototype uses client-side state, the event contract prepares for server-driven real-time synchronization.

```mermaid
graph LR
WS["WebSocket Hub"] --> Events["Event Contract (REALTIME_EVENTS)"]
Events --> UI["Frontend Components"]
UI --> Store["Bed Store"]
Store --> Views["Bed Map / Grid / Assignment Pages"]
```

**Diagram sources**
- [events.ts:1-47](file://frontend/src/lib/realtime/events.ts#L1-L47)
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)

**Section sources**
- [events.ts:1-47](file://frontend/src/lib/realtime/events.ts#L1-L47)
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)

## Dependency Analysis
- Frontend components depend on the Bed Store for state and actions.
- Bed Store depends on mock data types and utilities; it encapsulates business rules for assignment and transitions.
- Backend repository depends on ORM models and database schema; it enforces constraints and audits changes.
- Database schema defines relationships between beds, assignments, and visits, ensuring referential integrity.

```mermaid
graph TB
FE_BM["BedMap"] --> FE_BS["Bed Store"]
FE_NB["Nurse Beds Page"] --> FE_BS
FE_MG["Manager Grid Page"] --> FE_BS
FE_SI["Status Indicators"] --> FE_BS
FE_BS --> BE_REPO["EmergencyRepository"]
BE_REPO --> BE_MODELS["ORM Models"]
BE_MODELS --> DB_SCHEMA["Database Schema"]
```

**Diagram sources**
- [bed-map.tsx:1-134](file://frontend/src/components/bed-map.tsx#L1-L134)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [emergency.py (repository):455-559](file://backend/app/repositories/emergency.py#L455-L559)
- [entities.py:206-229](file://backend/app/models/entities.py#L206-L229)
- [001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)

**Section sources**
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [emergency.py (repository):455-559](file://backend/app/repositories/emergency.py#L455-L559)
- [001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)

## Performance Considerations
- Local state updates in Bed Store are synchronous and fast; avoid excessive re-renders by minimizing prop churn.
- Backend uses row-level locking during assignment and transitions to prevent race conditions; ensure transactions commit promptly.
- Real-time events reduce polling overhead; prefer WebSocket updates when available, with fallback to polling for robustness.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Assignment fails due to bed not found or already occupied:
  - Verify bed ID normalization and availability; ensure correct zone mapping.
  - Check backend repository constraints and database state.
- Cannot assign patient because visit is not active:
  - Ensure patient status is within active range before assignment.
- Release errors when bed is not occupied:
  - Confirm bed status and patient linkage before releasing.
- Real-time updates not appearing:
  - Check WebSocket connection status and backend health indicators; confirm event contract alignment.

**Section sources**
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [bed-store.tsx:198-231](file://frontend/src/lib/bed-store.tsx#L198-L231)
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)

## Conclusion
The bed management system provides a cohesive workflow for viewing, assigning, and monitoring ED beds. Nurses can efficiently assign patients to appropriate beds based on acuity and availability, while managers gain visibility into occupancy and ESI levels. The system integrates with patient flow through validated states, real-time event contracts, and robust backend transitions with auditing. Future enhancements can leverage WebSocket-driven updates for live synchronization across roles.

[No sources needed since this section summarizes without analyzing specific files]