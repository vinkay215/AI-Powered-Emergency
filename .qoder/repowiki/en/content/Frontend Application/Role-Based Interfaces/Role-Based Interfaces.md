# Role-Based Interfaces

<cite>
**Referenced Files in This Document**
- [frontend/src/app/nurse/dashboard/page.tsx](file://frontend/src/app/nurse/dashboard/page.tsx)
- [frontend/src/app/nurse/patients/new/page.tsx](file://frontend/src/app/nurse/patients/new/page.tsx)
- [frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx)
- [frontend/src/app/nurse/beds/page.tsx](file://frontend/src/app/nurse/beds/page.tsx)
- [frontend/src/app/doctor/dashboard/page.tsx](file://frontend/src/app/doctor/dashboard/page.tsx)
- [frontend/src/app/doctor/ed-stays/[stayId]/page.tsx](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx)
- [frontend/src/app/manager/dashboard/page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)
- [frontend/src/app/manager/beds/grid/page.tsx](file://frontend/src/app/manager/beds/grid/page.tsx)
- [frontend/src/app/admin/page.tsx](file://frontend/src/app/admin/page.tsx)
- [frontend/src/app/admin/queue-config/page.tsx](file://frontend/src/app/admin/queue-config/page.tsx)
- [frontend/src/components/layouts/Sidebar.tsx](file://frontend/src/components/layouts/Sidebar.tsx)
- [frontend/src/lib/navigation.tsx](file://frontend/src/lib/navigation.tsx)
- [frontend/src/components/auth/ProtectedRoute.tsx](file://frontend/src/components/auth/ProtectedRoute.tsx)
- [frontend/src/lib/auth.ts](file://frontend/src/lib/auth.ts)
- [frontend/src/components/layouts/app-shell.tsx](file://frontend/src/components/layouts/app-shell.tsx)
- [frontend/src/components/bed-map.tsx](file://frontend/src/components/bed-map.tsx)
- [frontend/src/lib/bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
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
This document explains the role-based user interfaces for the emergency triage system, focusing on four roles: Nurse, Doctor, Manager, and Administrator. It covers dashboards, workflows (patient intake, vital signs collection, bed management), patient review and diagnosis, AI prediction override capabilities, department monitoring, resource allocation, performance reporting, system configuration, queue management, and user administration. It also documents navigation patterns, role-based menus, permission checks, access control, data visualization elements, and common user journeys.

## Project Structure
The frontend is organized by role under Next.js app router pages, with shared layout components, a role-aware sidebar, and a global state store for beds and patients. Key areas include:
- Role-specific dashboards and flows under /nurse, /doctor, /manager, /admin
- Shared UI components for badges, cards, tables, and bed maps
- Centralized navigation configuration per role
- Authentication and authorization utilities
- Bed and patient state management via a React context store

```mermaid
graph TB
subgraph "Role Pages"
N["Nurse Pages"]
D["Doctor Pages"]
M["Manager Pages"]
A["Admin Pages"]
end
subgraph "Shared Layout"
Shell["AppShell"]
Sidebar["Sidebar (role-based)"]
Header["Header"]
PageContainer["PageContainer"]
end
subgraph "State & Data"
Store["BedStore (Context)"]
MockData["Mock Data"]
end
subgraph "Auth & Navigation"
Auth["auth.ts + ProtectedRoute"]
Nav["navigation.tsx"]
end
N --> Shell
D --> Shell
M --> Shell
A --> Shell
Shell --> Sidebar
Shell --> Header
Shell --> PageContainer
Sidebar --> Nav
N --> Store
D --> Store
M --> Store
A --> Store
Store --> MockData
Shell --> Auth
```

**Diagram sources**
- [frontend/src/components/layouts/app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)
- [frontend/src/components/layouts/Sidebar.tsx:1-104](file://frontend/src/components/layouts/Sidebar.tsx#L1-L104)
- [frontend/src/lib/navigation.tsx:1-65](file://frontend/src/lib/navigation.tsx#L1-L65)
- [frontend/src/lib/bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [frontend/src/lib/auth.ts:1-126](file://frontend/src/lib/auth.ts#L1-L126)
- [frontend/src/components/auth/ProtectedRoute.tsx:1-26](file://frontend/src/components/auth/ProtectedRoute.tsx#L1-L26)

**Section sources**
- [frontend/src/components/layouts/app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)
- [frontend/src/components/layouts/Sidebar.tsx:1-104](file://frontend/src/components/layouts/Sidebar.tsx#L1-L104)
- [frontend/src/lib/navigation.tsx:1-65](file://frontend/src/lib/navigation.tsx#L1-L65)
- [frontend/src/lib/bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [frontend/src/lib/auth.ts:1-126](file://frontend/src/lib/auth.ts#L1-L126)
- [frontend/src/components/auth/ProtectedRoute.tsx:1-26](file://frontend/src/components/auth/ProtectedRoute.tsx#L1-L26)

## Core Components
- AppShell: Provides a consistent shell with Header, role-based Sidebar, and PageContainer for all authenticated pages.
- Sidebar: Renders navigation links based on the current role using a centralized mapping.
- BedStore: React Context providing beds, patients, activePatients, and operations like addPatient, assignBed, updateEsi, completeVisit, and helpers to compute current ESI.
- ProtectedRoute: Client-side guard that enforces authentication and role-based access, redirecting to login or unauthorized as needed.
- auth.ts: Defines roles, route access rules, post-login routing, and JWT role decoding for client-side navigation.
- BedMap: Visualizes ED bed zones and occupancy status; used across admin and manager views.

**Section sources**
- [frontend/src/components/layouts/app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)
- [frontend/src/components/layouts/Sidebar.tsx:1-104](file://frontend/src/components/layouts/Sidebar.tsx#L1-L104)
- [frontend/src/lib/bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [frontend/src/components/auth/ProtectedRoute.tsx:1-26](file://frontend/src/components/auth/ProtectedRoute.tsx#L1-L26)
- [frontend/src/lib/auth.ts:1-126](file://frontend/src/lib/auth.ts#L1-L126)
- [frontend/src/components/bed-map.tsx:1-134](file://frontend/src/components/bed-map.tsx#L1-L134)

## Architecture Overview
The UI follows a role-based architecture where each role has dedicated pages and a role-specific sidebar menu. All pages share a common shell and use the BedStore for real-time-like state. Authorization is enforced both at the route level (ProtectedRoute) and via role-based access rules in auth.ts.

```mermaid
sequenceDiagram
participant User as "User"
participant Route as "Next.js Route"
participant Guard as "ProtectedRoute"
participant Auth as "auth.ts"
participant Shell as "AppShell"
participant Sidebar as "Sidebar"
participant Store as "BedStore"
participant Page as "Role Page"
User->>Route : Navigate to protected URL
Route->>Guard : Render with allowedRoles
Guard->>Auth : getRequiredRoles(pathname)
Auth-->>Guard : Roles[] or null
alt Not authenticated or wrong role
Guard-->>User : Redirect to /login or /unauthorized
else Authorized
Guard-->>Shell : Render AppShell(role)
Shell->>Sidebar : Build nav from ROLE_NAV
Shell->>Page : Render role page
Page->>Store : Read beds/patients
Store-->>Page : State snapshot
end
```

**Diagram sources**
- [frontend/src/components/auth/ProtectedRoute.tsx:1-26](file://frontend/src/components/auth/ProtectedRoute.tsx#L1-L26)
- [frontend/src/lib/auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [frontend/src/components/layouts/app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)
- [frontend/src/components/layouts/Sidebar.tsx:26-44](file://frontend/src/components/layouts/Sidebar.tsx#L26-L44)
- [frontend/src/lib/bed-store.tsx:90-379](file://frontend/src/lib/bed-store.tsx#L90-L379)

## Detailed Component Analysis

### Nurse Interface
Responsibilities:
- Patient intake and triage entry
- Vital signs collection
- Bed assignment and management

Key pages and flows:
- Nurse Dashboard: Lists waiting patients (intake or awaiting_review), shows ESI indicators, and provides quick actions to create new patients or search existing ones.
- New Patient Intake: Validates basic demographics and chief complaint, creates a new patient record, and navigates to triage.
- Triage & Vitals: Collects chief complaint and vitals (HR, RR, SpO2, BP, Temp) with validation; submits to simulate AI processing and then navigates to bed assignment.
- Bed Management: Selects an unassigned patient and an available bed, validates selection, and assigns the bed, updating both patient and bed states.

Navigation pattern:
- Role-based sidebar exposes dashboard, new patient, search, and bed management.
- Primary actions are prominent buttons for intake and search; table rows link into triage.

Data visualization:
- Tables for waiting patients with ESI badges and status chips.
- Forms with inline validation errors.
- Bed grid showing available beds and zone labels.

Common user journey:
- Create new patient -> Enter triage and vitals -> Assign bed -> Continue care.

```mermaid
flowchart TD
Start(["Nurse starts"]) --> NewPatient["Create New Patient"]
NewPatient --> ValidateIntake["Validate demographics & complaint"]
ValidateIntake --> |Valid| AddPatient["Add patient to store"]
AddPatient --> GoTriage["Navigate to Triage"]
GoTriage --> EnterVitals["Enter Chief Complaint + Vitals"]
EnterVitals --> SubmitTriage["Submit Triage (AI processing)"]
SubmitTriage --> AssignBed["Select unassigned patient + available bed"]
AssignBed --> ConfirmAssign["Confirm bed assignment"]
ConfirmAssign --> End(["Patient in treatment"])
```

**Diagram sources**
- [frontend/src/app/nurse/patients/new/page.tsx:16-55](file://frontend/src/app/nurse/patients/new/page.tsx#L16-L55)
- [frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx:17-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L17-L79)
- [frontend/src/app/nurse/beds/page.tsx:13-37](file://frontend/src/app/nurse/beds/page.tsx#L13-L37)
- [frontend/src/lib/bed-store.tsx:102-196](file://frontend/src/lib/bed-store.tsx#L102-L196)

**Section sources**
- [frontend/src/app/nurse/dashboard/page.tsx:11-100](file://frontend/src/app/nurse/dashboard/page.tsx#L11-L100)
- [frontend/src/app/nurse/patients/new/page.tsx:16-89](file://frontend/src/app/nurse/patients/new/page.tsx#L16-L89)
- [frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx:17-219](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L17-L219)
- [frontend/src/app/nurse/beds/page.tsx:13-133](file://frontend/src/app/nurse/beds/page.tsx#L13-L133)
- [frontend/src/lib/bed-store.tsx:102-196](file://frontend/src/lib/bed-store.tsx#L102-L196)

### Doctor Interface
Responsibilities:
- Review queued patients prioritized by ESI and wait time
- View patient details, vitals, and AI explanation (SHAP)
- Override AI-predicted ESI and confirm triage

Key pages and flows:
- Doctor Dashboard: Displays a prioritized queue sorted by ESI and wait minutes, with bed and ESI indicators and action to open patient detail.
- Patient Detail: Shows patient info, vitals, current ESI (AI or confirmed), SHAP waterfall for explainability, and controls to override ESI and confirm.

Navigation pattern:
- Role-based sidebar focuses on priority queue and case list.
- Action buttons navigate into detailed patient view.

Data visualization:
- Priority queue table with WaitTimeBadge and EsiBadge.
- Patient detail panel with vital cards and SHAP chart.

Common user journey:
- Open dashboard -> Select patient -> Review vitals and AI explanation -> Override ESI if needed -> Confirm triage -> Return to queue.

```mermaid
sequenceDiagram
participant Doc as "Doctor"
participant Dash as "DoctorDashboard"
participant Detail as "StayDetail"
participant Store as "BedStore"
Doc->>Dash : View priority queue
Dash->>Store : activePatients + currentEsi()
Store-->>Dash : Sorted queue
Doc->>Detail : Open patient stay
Detail->>Store : read patient + SHAP
Doc->>Detail : Choose ESI override (optional)
Doc->>Store : updateEsi(patientId, esi)
Store-->>Detail : Success
Detail-->>Doc : Navigate back to queue
```

**Diagram sources**
- [frontend/src/app/doctor/dashboard/page.tsx:12-125](file://frontend/src/app/doctor/dashboard/page.tsx#L12-L125)
- [frontend/src/app/doctor/ed-stays/[stayId]/page.tsx:18-187](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L187)
- [frontend/src/lib/bed-store.tsx:233-271](file://frontend/src/lib/bed-store.tsx#L233-L271)

**Section sources**
- [frontend/src/app/doctor/dashboard/page.tsx:12-125](file://frontend/src/app/doctor/dashboard/page.tsx#L12-L125)
- [frontend/src/app/doctor/ed-stays/[stayId]/page.tsx:18-187](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L187)
- [frontend/src/lib/bed-store.tsx:233-271](file://frontend/src/lib/bed-store.tsx#L233-L271)

### Manager Interface
Responsibilities:
- Monitor ED operations in real time
- Track bed occupancy and average wait times
- Access detailed bed grid and reports

Key pages and flows:
- Manager Dashboard: KPI cards for waiting patients, critical count (ESI 1–2), average wait time, bed occupancy rate, and realtime alerts counter. Links to detailed bed grid.
- Beds Grid: Visual grid of all beds with occupancy and ESI badges when occupied.

Navigation pattern:
- Role-based sidebar exposes overview and bed grid.
- Prominent link to detailed bed map.

Data visualization:
- KPI cards with icons and progress bars.
- Realtime alert counter updated via WebSocket hook.
- Bed grid tiles indicating availability and patient info.

Common user journey:
- Open dashboard -> Observe KPIs -> Drill into bed grid -> Identify bottlenecks -> Adjust resources.

```mermaid
flowchart TD
MStart(["Manager opens dashboard"]) --> KPIs["Load KPIs: queue size, avg wait, occupancy, alerts"]
KPIs --> GridLink["Open Beds Grid"]
GridLink --> Inspect["Inspect bed occupancy & ESI"]
Inspect --> Actions["Decide resource reallocation"]
Actions --> MEnd(["Monitor continues"])
```

**Diagram sources**
- [frontend/src/app/manager/dashboard/page.tsx:14-119](file://frontend/src/app/manager/dashboard/page.tsx#L14-L119)
- [frontend/src/app/manager/beds/grid/page.tsx:11-78](file://frontend/src/app/manager/beds/grid/page.tsx#L11-L78)

**Section sources**
- [frontend/src/app/manager/dashboard/page.tsx:14-119](file://frontend/src/app/manager/dashboard/page.tsx#L14-L119)
- [frontend/src/app/manager/beds/grid/page.tsx:11-78](file://frontend/src/app/manager/beds/grid/page.tsx#L11-L78)

### Administrator Interface
Responsibilities:
- System configuration (queue parameters)
- User administration (staff directory and role filtering)
- ED workspace overview and bed map

Key pages and flows:
- Admin Dashboard: Stats for staff, active patients, completed today, available beds, unassigned patients; links to role workspaces; staff directory with role filter; active patient list sorted by priority; bed map; patient care panel.
- Queue Config: Inputs for ESI weight, wait divisor, and wait threshold to tune priority scoring; save triggers toast confirmation.

Navigation pattern:
- Role-based sidebar exposes queue configuration.
- Admin dashboard includes cross-role links for oversight.

Data visualization:
- Stat cards, role filter chips, staff list with role badges.
- Active patient list with WaitTimeBadge and EsiBadge.
- Bed map with zones and occupancy legend.

Common user journey:
- Open admin dashboard -> Filter staff by role -> Review ED metrics -> Configure queue parameters -> Save changes.

```mermaid
flowchart TD
AStart(["Admin opens dashboard"]) --> Stats["View stats: staff, patients, beds"]
Stats --> StaffFilter["Filter staff by role"]
Stats --> BedMap["View bed map"]
Stats --> QueueConfig["Open Queue Config"]
QueueConfig --> TuneParams["Adjust ESI weight, wait divisor, threshold"]
TuneParams --> Save["Save configuration"]
Save --> AEnd(["Configuration applied"])
```

**Diagram sources**
- [frontend/src/app/admin/page.tsx:32-193](file://frontend/src/app/admin/page.tsx#L32-L193)
- [frontend/src/app/admin/queue-config/page.tsx:9-90](file://frontend/src/app/admin/queue-config/page.tsx#L9-L90)
- [frontend/src/components/bed-map.tsx:8-82](file://frontend/src/components/bed-map.tsx#L8-L82)

**Section sources**
- [frontend/src/app/admin/page.tsx:32-193](file://frontend/src/app/admin/page.tsx#L32-L193)
- [frontend/src/app/admin/queue-config/page.tsx:9-90](file://frontend/src/app/admin/queue-config/page.tsx#L9-L90)
- [frontend/src/components/bed-map.tsx:8-82](file://frontend/src/components/bed-map.tsx#L8-L82)

## Dependency Analysis
- Role-based navigation:
  - Sidebar uses ROLE_NAV keyed by UserRole to render links.
  - navigation.tsx defines extended navigation configs per role for conceptual sections and anchors.
- Access control:
  - ProtectedRoute enforces authentication and role checks using canAccessRoute and getRequiredRoles.
  - auth.ts centralizes role-to-route mappings and post-login redirection logic.
- State dependencies:
  - All role pages consume BedStore for beds, patients, activePatients, and mutations (addPatient, assignBed, updateEsi).
  - BedStore persists state to localStorage and normalizes legacy statuses.

```mermaid
graph LR
Sidebar["Sidebar.tsx"] --> ROLE_NAV["ROLE_NAV (by role)"]
ProtectedRoute["ProtectedRoute.tsx"] --> Auth["auth.ts (ROLE_ACCESS, canAccessRoute)"]
NursePages["Nurse Pages"] --> BedStore["BedStore"]
DoctorPages["Doctor Pages"] --> BedStore
ManagerPages["Manager Pages"] --> BedStore
AdminPages["Admin Pages"] --> BedStore
BedStore --> LocalStorage["localStorage persistence"]
```

**Diagram sources**
- [frontend/src/components/layouts/Sidebar.tsx:26-44](file://frontend/src/components/layouts/Sidebar.tsx#L26-L44)
- [frontend/src/components/auth/ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)
- [frontend/src/lib/auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [frontend/src/lib/bed-store.tsx:61-95](file://frontend/src/lib/bed-store.tsx#L61-L95)

**Section sources**
- [frontend/src/components/layouts/Sidebar.tsx:26-44](file://frontend/src/components/layouts/Sidebar.tsx#L26-L44)
- [frontend/src/components/auth/ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)
- [frontend/src/lib/auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [frontend/src/lib/bed-store.tsx:61-95](file://frontend/src/lib/bed-store.tsx#L61-L95)

## Performance Considerations
- Client-side state: BedStore uses localStorage for persistence; large datasets may increase load time. Consider pagination or virtualization for long lists.
- Sorting and filtering: Queues sort by ESI and wait time; ensure stable sorting and avoid unnecessary re-renders by memoizing derived values.
- Realtime updates: Manager dashboard listens to realtime events; throttle alert counters and batch updates to prevent UI thrashing.
- Form validation: Use efficient schemas and debounce inputs for heavy computations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Unauthorized access:
  - If redirected to /unauthorized, verify the user’s role against ROLE_ACCESS and ensure correct route prefix.
- Missing patient or bed:
  - Ensure the patient exists and is active before assigning beds or updating ESI.
  - Check bed availability and zone labels; invalid bed IDs will fail assignment.
- Validation errors:
  - Triage form enforces ranges for vitals; adjust input values within allowed bounds.
- State not persisting:
  - Verify localStorage is enabled and accessible; check storage keys used by BedStore.

**Section sources**
- [frontend/src/lib/auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [frontend/src/lib/bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx:17-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L17-L79)

## Conclusion
The system provides clear, role-tailored interfaces for nurses, doctors, managers, and administrators. Nurses handle intake, triage, and bed assignment; doctors review cases, leverage AI explanations, and manage ESI overrides; managers monitor operational KPIs and bed utilization; administrators configure queues and oversee staff and ED activity. The shared shell, role-based navigation, and centralized state enable consistent UX and robust workflows. Permission checks and access control ensure secure, role-appropriate experiences.