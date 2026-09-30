# State Management

<cite>
**Referenced Files in This Document**
- [useAuthStore.ts](file://frontend/src/stores/useAuthStore.ts)
- [useUIStore.ts](file://frontend/src/stores/useUIStore.ts)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [api-client.ts](file://frontend/src/services/api-client.ts)
- [api.ts](file://frontend/src/services/api.ts)
- [queries.ts](file://frontend/src/services/queries.ts)
- [query-provider.tsx](file://frontend/src/components/query-provider.tsx)
- [auth-provider.tsx](file://frontend/src/components/auth-provider.tsx)
- [page.tsx (Nurse intake)](file://frontend/src/app/nurse/page.tsx)
- [page.tsx (Login)](file://frontend/src/app/login/page.tsx)
- [VitalSignsSection.tsx](file://frontend/src/components/intake/VitalSignsSection.tsx)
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
This document explains the frontend state management strategy across local component state, global UI and auth stores, a React Context-based domain store for ED beds/patients, and server state managed by TanStack Query. It covers asynchronous operations, error handling, loading indicators, synchronization between local and server state, optimistic updates, and persistence patterns used in the application.

## Project Structure
The frontend organizes state into clear layers:
- Local component state with useState for form inputs and transient UI flags.
- Global client-side stores using Zustand for authentication and UI concerns (toasts, modals, sidebar).
- A React Context provider that encapsulates complex ED bed/patient workflow state with persistence to localStorage.
- A service layer that centralizes API calls and HTTP error handling.
- A TanStack Query layer that manages server state, caching, polling, and invalidation.

```mermaid
graph TB
subgraph "Components"
NursePage["Nurse Page"]
LoginPage["Login Page"]
VitalSigns["Vital Signs Section"]
end
subgraph "Global Stores"
AuthStore["Zustand Auth Store"]
UIStore["Zustand UI Store"]
end
subgraph "Context Store"
BedProvider["Bed Provider (Context)"]
end
subgraph "Server State"
QueryProvider["TanStack Query Client"]
Queries["Query Hooks"]
end
subgraph "Services"
ApiClient["API Client"]
ApiModule["API Module"]
end
NursePage --> BedProvider
NursePage --> Queries
LoginPage --> AuthStore
VitalSigns --> NursePage
AuthStore --> ApiClient
Queries --> ApiModule
ApiModule --> ApiClient
```

**Diagram sources**
- [bed-store.tsx:90-366](file://frontend/src/lib/bed-store.tsx#L90-L366)
- [useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)
- [useUIStore.ts:23-39](file://frontend/src/stores/useUIStore.ts#L23-L39)
- [query-provider.tsx:14-31](file://frontend/src/components/query-provider.tsx#L14-L31)
- [queries.ts:41-110](file://frontend/src/services/queries.ts#L41-L110)
- [api.ts:3-18](file://frontend/src/services/api.ts#L3-L18)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

**Section sources**
- [bed-store.tsx:90-366](file://frontend/src/lib/bed-store.tsx#L90-L366)
- [useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)
- [useUIStore.ts:23-39](file://frontend/src/stores/useUIStore.ts#L23-L39)
- [query-provider.tsx:14-31](file://frontend/src/components/query-provider.tsx#L14-L31)
- [queries.ts:41-110](file://frontend/src/services/queries.ts#L41-L110)
- [api.ts:3-18](file://frontend/src/services/api.ts#L3-L18)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

## Core Components
- Zustand Auth Store: Persists authenticated user and role; supports hydration and role checks.
- Zustand UI Store: Manages global UI state like sidebar visibility, global loading, toasts, and confirmation modals.
- Bed Provider (React Context): Encapsulates ED beds and patients lifecycle, including assignment, release, ESI updates, visit completion, and localStorage persistence.
- TanStack Query Layer: Provides typed query/mutation hooks for health, patients, queue, and beds; includes polling and invalidation helpers.
- Service Layer: Centralized fetch wrappers and typed endpoints for backend APIs, with consistent error handling and auth redirection on 401/403.

**Section sources**
- [useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)
- [useUIStore.ts:23-39](file://frontend/src/stores/useUIStore.ts#L23-L39)
- [bed-store.tsx:90-366](file://frontend/src/lib/bed-store.tsx#L90-L366)
- [queries.ts:41-110](file://frontend/src/services/queries.ts#L41-L110)
- [api.ts:3-18](file://frontend/src/services/api.ts#L3-L18)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

## Architecture Overview
The application separates concerns across four layers:
- Presentation: Pages and components manage local UI state via useState and react-hook-form where applicable.
- Domain Context: Bed Provider holds complex, cross-cutting ED workflow state and persists it to localStorage.
- Global Stores: Zustand stores provide app-wide auth and UI state with persistence and simple actions.
- Server State: TanStack Query caches and synchronizes server data with automatic polling and invalidation.

```mermaid
sequenceDiagram
participant UI as "Nurse Page"
participant BedCtx as "Bed Provider"
participant QS as "TanStack Query"
participant Svc as "API Module"
participant Net as "API Client"
participant BE as "Backend"
UI->>BedCtx : assignBed(patientId, bedId)
BedCtx-->>UI : { ok, error?, patientId }
UI->>QS : useAssignBed.mutate({ bedId, payload })
QS->>Svc : assignBed(bedId, payload)
Svc->>Net : fetch("/api/backend/...")
Net->>BE : POST /api/v1/beds/{bedId}/assignments
BE-->>Net : 200 + BedAssignment
Net-->>Svc : response
Svc-->>QS : result
QS->>QS : invalidateQueries(["beds","queue"])
QS-->>UI : updated cache
```

**Diagram sources**
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [queries.ts:201-207](file://frontend/src/services/queries.ts#L201-L207)
- [api.ts:285-293](file://frontend/src/services/api.ts#L285-L293)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

## Detailed Component Analysis

### Authentication Flow and Auth Store
- The login page uses local state for credentials and submission status, then calls the auth context’s login method.
- Auth context initializes user from the server, persists to Zustand auth store, and redirects based on role.
- On 401/403 responses, the API client clears auth and redirects to login.

```mermaid
sequenceDiagram
participant Login as "Login Page"
participant AuthCtx as "Auth Provider"
participant AuthStore as "Zustand Auth Store"
participant Net as "API Client"
participant BE as "Backend"
Login->>AuthCtx : login(identifier, password, nextPath)
AuthCtx->>BE : POST /api/auth/login
BE-->>AuthCtx : { user } or error
AuthCtx->>AuthStore : setAuth(user)
AuthCtx->>Login : redirect to role-based route
Note over Net,BE : On 401/403, API client clears auth and redirects
```

**Diagram sources**
- [page.tsx (Login):32-41](file://frontend/src/app/login/page.tsx#L32-L41)
- [auth-provider.tsx:64-99](file://frontend/src/components/auth-provider.tsx#L64-L99)
- [useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

**Section sources**
- [page.tsx (Login):32-41](file://frontend/src/app/login/page.tsx#L32-L41)
- [auth-provider.tsx:39-99](file://frontend/src/components/auth-provider.tsx#L39-L99)
- [useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

### Bed and Patient Workflow (Context Store)
- The Bed Provider maintains beds and patients, computes active patients, and exposes methods to add, assign, release, update ESI, and complete visits.
- State is persisted to localStorage and normalized on load for compatibility.
- Business rules enforce valid transitions (e.g., cannot assign an occupied bed, cannot modify completed visits).

```mermaid
flowchart TD
Start([assignBed]) --> Validate["Validate bedId and patient"]
Validate --> Valid{"Valid?"}
Valid --> |No| ReturnError["Return { ok:false, error }"]
Valid --> |Yes| UpdateBeds["Update bed status and patient info"]
UpdateBeds --> UpdatePatients["Update patient bedId and status"]
UpdatePatients --> Persist["Persist to localStorage"]
Persist --> ReturnOk["Return { ok:true, patientId }"]
```

**Diagram sources**
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [bed-store.tsx:61-77](file://frontend/src/lib/bed-store.tsx#L61-L77)

**Section sources**
- [bed-store.tsx:90-366](file://frontend/src/lib/bed-store.tsx#L90-L366)

### Server State with TanStack Query
- Query hooks wrap API module functions, providing caching, polling intervals, and retry behavior.
- Mutations automatically invalidate related query keys after success to keep UI in sync.
- A helper invalidates all ED-related queries together when needed.

```mermaid
sequenceDiagram
participant UI as "Component"
participant QH as "useApiQueue"
participant QC as "QueryClient"
participant AM as "API Module"
participant AC as "API Client"
participant BE as "Backend"
UI->>QH : render
QH->>AM : listQueue()
AM->>AC : fetch("/api/backend/api/v1/queue")
AC->>BE : GET /api/v1/queue
BE-->>AC : JSON
AC-->>AM : data
AM-->>QH : data
QH-->>UI : { data, isLoading, isError }
Note over QC,QH : refetchInterval refreshes periodically
```

**Diagram sources**
- [queries.ts:82-90](file://frontend/src/services/queries.ts#L82-L90)
- [api.ts:146-152](file://frontend/src/services/api.ts#L146-L152)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

**Section sources**
- [queries.ts:41-110](file://frontend/src/services/queries.ts#L41-L110)
- [queries.ts:112-221](file://frontend/src/services/queries.ts#L112-L221)
- [api.ts:90-152](file://frontend/src/services/api.ts#L90-L152)

### Local Form State and Validation
- The nurse intake page uses useState for form values and errors, building payloads before submission.
- The vital signs section integrates react-hook-form for robust validation and warnings based on clinical thresholds.

```mermaid
flowchart TD
Enter["User enters vitals"] --> Watch["react-hook-form watch values"]
Watch --> ComputeWarnings["Compute clinical warnings"]
ComputeWarnings --> Render["Render fields with errors/warnings"]
Render --> Submit["Submit form"]
Submit --> BuildPayload["Build payload"]
BuildPayload --> Send["Send to API via mutation hook"]
```

**Diagram sources**
- [VitalSignsSection.tsx:67-105](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L105)
- [page.tsx (Nurse intake):38-67](file://frontend/src/app/nurse/page.tsx#L38-L67)

**Section sources**
- [page.tsx (Nurse intake):38-67](file://frontend/src/app/nurse/page.tsx#L38-L67)
- [VitalSignsSection.tsx:67-105](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L105)

### Global UI Store Patterns
- Toast notifications are created with unique IDs and can be dismissed individually.
- Sidebar toggle and global loading flags are centralized for consistent UX.
- Confirmation modal state allows reusable prompts across the app.

**Section sources**
- [useUIStore.ts:23-39](file://frontend/src/stores/useUIStore.ts#L23-L39)

## Dependency Analysis
- Components depend on:
  - Bed Provider for ED workflow state.
  - TanStack Query hooks for server data.
  - Auth Provider and Auth Store for identity and routing.
  - UI Store for shared UI behaviors.
- Services decouple network calls from components and provide consistent error handling.

```mermaid
graph LR
NursePage["Nurse Page"] --> BedProvider["Bed Provider"]
NursePage --> Queries["Query Hooks"]
LoginPage["Login Page"] --> AuthProvider["Auth Provider"]
AuthProvider --> AuthStore["Auth Store"]
Queries --> ApiModule["API Module"]
ApiModule --> ApiClient["API Client"]
```

**Diagram sources**
- [bed-store.tsx:90-366](file://frontend/src/lib/bed-store.tsx#L90-L366)
- [queries.ts:41-110](file://frontend/src/services/queries.ts#L41-L110)
- [auth-provider.tsx:39-99](file://frontend/src/components/auth-provider.tsx#L39-L99)
- [useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)
- [api.ts:3-18](file://frontend/src/services/api.ts#L3-L18)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

**Section sources**
- [bed-store.tsx:90-366](file://frontend/src/lib/bed-store.tsx#L90-L366)
- [queries.ts:41-110](file://frontend/src/services/queries.ts#L41-L110)
- [auth-provider.tsx:39-99](file://frontend/src/components/auth-provider.tsx#L39-L99)
- [useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)
- [api.ts:3-18](file://frontend/src/services/api.ts#L3-L18)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

## Performance Considerations
- Use TanStack Query’s refetchInterval for periodic polling of queue, beds, and health endpoints to approximate real-time updates without WebSockets.
- Keep large datasets in server state (cached) and only hold transient UI state locally to minimize re-renders.
- Memoize derived data in Context providers (e.g., active patients) to avoid unnecessary recalculations.
- Avoid excessive localStorage writes; batch updates where possible.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Authentication failures:
  - 401/403 responses trigger auth clearing and redirect to login via the API client.
- Network errors:
  - API module throws descriptive errors; components should surface these via UI Store toasts or inline messages.
- Invalid state transitions:
  - Bed Provider returns structured results with ok/error; callers should handle errors and show feedback.
- Stale data:
  - Invalidate relevant query keys after mutations to ensure UI reflects latest server state.

**Section sources**
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [api.ts:3-18](file://frontend/src/services/api.ts#L3-L18)
- [bed-store.tsx:117-196](file://frontend/src/lib/bed-store.tsx#L117-L196)
- [queries.ts:112-125](file://frontend/src/services/queries.ts#L112-L125)

## Conclusion
The frontend employs a layered state architecture:
- Local component state for forms and transient UI.
- React Context for complex domain workflows with persistence.
- Zustand for global auth and UI concerns.
- TanStack Query for server state, caching, and synchronization.
This separation yields maintainable code, predictable state transitions, and resilient handling of async operations and errors.

[No sources needed since this section summarizes without analyzing specific files]