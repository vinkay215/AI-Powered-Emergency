# Frontend Application

<cite>
**Referenced Files in This Document**
- [package.json](file://frontend/package.json)
- [next.config.ts](file://frontend/next.config.ts)
- [tsconfig.json](file://frontend/tsconfig.json)
- [layout.tsx](file://frontend/src/app/layout.tsx)
- [page.tsx](file://frontend/src/app/page.tsx)
- [auth-provider.tsx](file://frontend/src/components/auth-provider.tsx)
- [ProtectedRoute.tsx](file://frontend/src/components/auth/ProtectedRoute.tsx)
- [auth.ts](file://frontend/src/lib/auth.ts)
- [useAuthStore.ts](file://frontend/src/stores/useAuthStore.ts)
- [page.tsx (login)](file://frontend/src/app/login/page.tsx)
- [page.tsx (nurse)](file://frontend/src/app/nurse/page.tsx)
- [page.tsx (doctor)](file://frontend/src/app/doctor/page.tsx)
- [page.tsx (manager)](file://frontend/src/app/manager/page.tsx)
- [page.tsx (admin)](file://frontend/src/app/admin/page.tsx)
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
This document describes the Next.js 16 frontend application for an Emergency Department triage system. It explains how pages are organized by user roles (nurse, doctor, manager, admin), the React and TypeScript component architecture, state management patterns, routing and navigation, role-based interface design, UI components built with Tailwind CSS, authentication with JWT tokens, protected routes, session management, and real-time features using Socket.io. It also provides guidelines for developing new components, integrating with the backend API, and maintaining code quality.

## Project Structure
The frontend is a Next.js 16 app using the App Router under src/app. Role-based workspaces are implemented as top-level route segments: /nurse, /doctor, /manager, /admin. Shared layout and providers wrap all pages to provide data fetching, authentication, bed context, and real-time alerts.

Key structural highlights:
- Root layout composes QueryProvider, AuthProvider, BedProvider, and RealtimeAlerts to bootstrap global state and services.
- Role pages render AppShell wrappers that standardize header, sidebar, and content area per role.
- Authentication flows use client-side providers and stores, with server-side redirects configured in next.config.ts.
- Mock data models define patient records and ED beds used across role pages.

```mermaid
graph TB
A["Root Layout<br/>src/app/layout.tsx"] --> B["AuthProvider<br/>src/components/auth-provider.tsx"]
A --> C["QueryProvider"]
A --> D["BedProvider"]
A --> E["RealtimeAlerts"]
B --> F["Role Pages<br/>src/app/{nurse,doctor,manager,admin}/page.tsx"]
F --> G["AppShell & UI Components"]
```

**Diagram sources**
- [layout.tsx:27-42](file://frontend/src/app/layout.tsx#L27-L42)
- [auth-provider.tsx:26-106](file://frontend/src/components/auth-provider.tsx#L26-L106)
- [page.tsx (nurse):69-74](file://frontend/src/app/nurse/page.tsx#L69-L74)
- [page.tsx (doctor):45-50](file://frontend/src/app/doctor/page.tsx#L45-L50)
- [page.tsx (manager):29-34](file://frontend/src/app/manager/page.tsx#L29-L34)
- [page.tsx (admin):57-62](file://frontend/src/app/admin/page.tsx#L57-L62)

**Section sources**
- [layout.tsx:1-43](file://frontend/src/app/layout.tsx#L1-L43)
- [next.config.ts:3-27](file://frontend/next.config.ts#L3-L27)
- [page.tsx (nurse):1-210](file://frontend/src/app/nurse/page.tsx#L1-L210)
- [page.tsx (doctor):1-247](file://frontend/src/app/doctor/page.tsx#L1-L247)
- [page.tsx (manager):1-165](file://frontend/src/app/manager/page.tsx#L1-L165)
- [page.tsx (admin):1-227](file://frontend/src/app/admin/page.tsx#L1-L227)

## Core Components
- Authentication provider: Initializes session on mount, exposes login/logout, and persists user via a Zustand store with localStorage persistence.
- Protected route wrapper: Guards client-side rendering by redirecting unauthenticated users or those without required roles.
- Role pages: Nurse intake and triage submission; Doctor queue and ESI confirmation with XAI visualization; Manager dashboard with bed map and statistics; Admin overview with staff directory and workspace links.
- Data layer: Bed store and mock data model drive shared state for patients and beds across role pages.

**Section sources**
- [auth-provider.tsx:1-114](file://frontend/src/components/auth-provider.tsx#L1-L114)
- [ProtectedRoute.tsx:1-26](file://frontend/src/components/auth/ProtectedRoute.tsx#L1-L26)
- [useAuthStore.ts:1-48](file://frontend/src/stores/useAuthStore.ts#L1-L48)
- [page.tsx (nurse):1-210](file://frontend/src/app/nurse/page.tsx#L1-L210)
- [page.tsx (doctor):1-247](file://frontend/src/app/doctor/page.tsx#L1-L247)
- [page.tsx (manager):1-165](file://frontend/src/app/manager/page.tsx#L1-L165)
- [page.tsx (admin):1-227](file://frontend/src/app/admin/page.tsx#L1-L227)

## Architecture Overview
The application follows a layered architecture:
- Presentation: Role-specific pages composed with AppShell and UI primitives.
- State: Global auth and bed contexts plus local component state.
- Services: Client-side fetch calls to backend APIs (/api/auth/*) and optional real-time updates via Socket.io through RealtimeAlerts.
- Routing: Next.js App Router with role-scoped directories and server-side redirects for convenience.

```mermaid
sequenceDiagram
participant U as "User"
participant L as "LoginPage<br/>src/app/login/page.tsx"
participant AP as "AuthProvider<br/>src/components/auth-provider.tsx"
participant S as "Backend API<br/>/api/auth/*"
participant Z as "Zustand Store<br/>src/stores/useAuthStore.ts"
participant R as "Router"
U->>L : Enter credentials
L->>AP : login(identifier, password, nextPath)
AP->>S : POST /api/auth/login
S-->>AP : { user }
AP->>Z : setAuth(user)
AP->>R : replace(getPostLoginPath(role, nextPath))
R-->>U : Redirect to role dashboard
```

**Diagram sources**
- [page.tsx (login):14-41](file://frontend/src/app/login/page.tsx#L14-L41)
- [auth-provider.tsx:64-99](file://frontend/src/components/auth-provider.tsx#L64-L99)
- [auth.ts:76-87](file://frontend/src/lib/auth.ts#L76-L87)
- [useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)

## Detailed Component Analysis

### Authentication and Session Management
- AuthProvider initializes session by calling /api/auth/me on mount, hydrates Zustand store, and exposes login/logout.
- Login flow posts credentials to /api/auth/login, sets user in context and store, then navigates to a role-compatible destination using getPostLoginPath.
- Logout clears session and redirects to /login.
- ProtectedRoute ensures authenticated users and enforces allowedRoles at render time.

```mermaid
flowchart TD
Start(["Mount AuthProvider"]) --> CheckSession["Call GET /api/auth/me"]
CheckSession --> HasUser{"User present?"}
HasUser --> |Yes| Hydrate["Persist to Zustand store"]
HasUser --> |No| Clear["Clear stored auth"]
Hydrate --> Ready(["Context ready"])
Clear --> Ready
```

**Diagram sources**
- [auth-provider.tsx:39-62](file://frontend/src/components/auth-provider.tsx#L39-L62)
- [useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)

**Section sources**
- [auth-provider.tsx:1-114](file://frontend/src/components/auth-provider.tsx#L1-L114)
- [ProtectedRoute.tsx:1-26](file://frontend/src/components/auth/ProtectedRoute.tsx#L1-L26)
- [auth.ts:1-126](file://frontend/src/lib/auth.ts#L1-L126)
- [useAuthStore.ts:1-48](file://frontend/src/stores/useAuthStore.ts#L1-L48)

### Routing and Navigation
- Role-based routes: /nurse, /doctor, /manager, /admin each expose a page that renders AppShell and role-specific content.
- Convenience redirects: next.config.ts maps /nurse → /nurse/dashboard, /doctor → /doctor/dashboard, /manager → /manager/dashboard, /admin → /admin/queue-config.
- Post-login navigation: getPostLoginPath validates requested path against ROLE_ACCESS and falls back to role home if not permitted.

```mermaid
graph LR
A["/nurse"] --> B["/nurse/dashboard"]
C["/doctor"] --> D["/doctor/dashboard"]
E["/manager"] --> F["/manager/dashboard"]
G["/admin"] --> H["/admin/queue-config"]
```

**Diagram sources**
- [next.config.ts:3-27](file://frontend/next.config.ts#L3-L27)

**Section sources**
- [next.config.ts:1-31](file://frontend/next.config.ts#L1-L31)
- [auth.ts:46-87](file://frontend/src/lib/auth.ts#L46-L87)

### Role-Based Interfaces

#### Nurse Workspace
- Purpose: Patient intake form, vital signs entry, and submission to trigger AI triage. Displays recent active patients and sample triage results.
- Key interactions: Form validation, preparing payload for backend submission, showing ESI and bed badges.

```mermaid
flowchart TD
IStart(["Nurse Page"]) --> Form["Intake Form + Vitals"]
Form --> Validate{"Chief complaint present?"}
Validate --> |No| ShowError["Show field error"]
Validate --> |Yes| Prepare["Prepare payload"]
Prepare --> Submit["Submit to backend (placeholder)"]
Submit --> Result["Display triage result preview"]
```

**Diagram sources**
- [page.tsx (nurse):55-67](file://frontend/src/app/nurse/page.tsx#L55-L67)
- [page.tsx (nurse):130-134](file://frontend/src/app/nurse/page.tsx#L130-L134)

**Section sources**
- [page.tsx (nurse):1-210](file://frontend/src/app/nurse/page.tsx#L1-L210)

#### Doctor Workspace
- Purpose: Queue sorted by current ESI and wait time; select patient to view details, override ESI, and review SHAP-based XAI explanation.
- Key interactions: Confirm ESI, reset to AI suggestion, display vital signs and confidence.

```mermaid
sequenceDiagram
participant Doc as "Doctor Page"
participant Beds as "Bed Store"
participant UI as "UI"
Doc->>Beds : Read activePatients, currentEsi()
Doc->>UI : Render queue sorted by ESI + waitMinutes
Doc->>Doc : Select patient
Doc->>Beds : updateEsi(patientId, level)
Beds-->>Doc : { ok, error? }
Doc->>UI : Show note or success feedback
```

**Diagram sources**
- [page.tsx (doctor):17-43](file://frontend/src/app/doctor/page.tsx#L17-L43)

**Section sources**
- [page.tsx (doctor):1-247](file://frontend/src/app/doctor/page.tsx#L1-L247)

#### Manager Workspace
- Purpose: Dashboard with KPIs (waiting count, average wait, bed availability), bed map, active patient list, and ESI distribution chart.
- Key interactions: Aggregates waiting patients, computes averages, visualizes bed occupancy.

**Section sources**
- [page.tsx (manager):1-165](file://frontend/src/app/manager/page.tsx#L1-L165)

#### Admin Workspace
- Purpose: System administration overview including staff directory, workspace links, active patients, and bed map.
- Key interactions: Filter staff by role, navigate to role workspaces, monitor ED throughput.

**Section sources**
- [page.tsx (admin):1-227](file://frontend/src/app/admin/page.tsx#L1-L227)

### UI Component Library and Design
- UI primitives: Button, Input, Label, Card, Table, Textarea, LoadingState, ErrorState.
- Custom healthcare components: EsiBadge, BedBadge, WaitTimeBadge, BedMap, PatientCarePanel, ShapWaterfall (XAI).
- Styling: Tailwind CSS with custom CSS variables for clinical theme; responsive layouts using grid/flex utilities.
- Accessibility: Semantic HTML, focus states, and keyboard-friendly controls.

**Section sources**
- [page.tsx (nurse):77-134](file://frontend/src/app/nurse/page.tsx#L77-L134)
- [page.tsx (doctor):116-167](file://frontend/src/app/doctor/page.tsx#L116-L167)
- [page.tsx (manager):35-48](file://frontend/src/app/manager/page.tsx#L35-L48)
- [page.tsx (admin):71-98](file://frontend/src/app/admin/page.tsx#L71-L98)

### Real-Time Features
- RealtimeAlerts component is mounted in the root layout to subscribe to live updates (e.g., queue changes, bed status).
- Socket.io client dependency is included for WebSocket communication.

**Section sources**
- [layout.tsx:31-36](file://frontend/src/app/layout.tsx#L31-L36)
- [package.json:20-37](file://frontend/package.json#L20-L37)

## Dependency Analysis
Core runtime dependencies include Next.js 16, React 19, Zustand for state persistence, React Hook Form and Zod for forms/validation, Tailwind CSS for styling, and Socket.io client for real-time updates. Dev tooling includes ESLint, TypeScript, Vitest, and OpenAPI types generation.

```mermaid
graph TB
subgraph "Runtime"
N["Next.js 16"]
R["React 19"]
Z["Zustand"]
T["Tailwind CSS"]
S["Socket.io Client"]
Q["React Query"]
F["React Hook Form + Zod"]
end
N --> R
N --> T
N --> Q
R --> Z
R --> F
N --> S
```

**Diagram sources**
- [package.json:20-37](file://frontend/package.json#L20-L37)

**Section sources**
- [package.json:1-57](file://frontend/package.json#L1-L57)

## Performance Considerations
- Use React.memo and useMemo for expensive computations in lists (e.g., sorting queues, computing ESI distributions).
- Keep client-side state minimal; prefer server-driven data where possible and leverage React Query caching.
- Avoid unnecessary re-renders in role pages by splitting into smaller components and isolating state.
- Optimize images and assets; defer non-critical scripts; consider code splitting for heavy components like SHAP waterfall.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures: Ensure /api/auth endpoints are reachable; check network errors and handle fallback messages in login form.
- Unauthorized access: Verify ROLE_ACCESS rules and ensure getPostLoginPath resolves to a permitted route; confirm middleware/server enforcement aligns with client checks.
- Session mismatch: Clear persisted Zustand storage if stale; verify hydration order in AuthProvider.
- Real-time connectivity: Confirm Socket.io client connection and event handlers in RealtimeAlerts; inspect browser console for WebSocket errors.

**Section sources**
- [page.tsx (login):25-41](file://frontend/src/app/login/page.tsx#L25-L41)
- [auth-provider.tsx:39-99](file://frontend/src/components/auth-provider.tsx#L39-L99)
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)

## Conclusion
The frontend implements a role-centric, secure, and responsive emergency department triage interface. It combines Next.js routing, robust authentication, shared state, and real-time capabilities to support nurses, doctors, managers, and admins. Following the provided patterns for components, state, and integration will help maintain consistency and scalability as features evolve.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Data Models and Types
- PatientRecord and BedRecord define core entities used across role pages and mock data.
- UserRole and EsiLevel types govern role-based routing and triage levels.

**Section sources**
- [mock-data.ts:12-49](file://frontend/src/lib/mock-data.ts#L12-L49)
- [mock-data.ts:89-209](file://frontend/src/lib/mock-data.ts#L89-L209)
- [auth.ts:3-8](file://frontend/src/lib/auth.ts#L3-L8)

### Environment and Tooling
- TypeScript strict mode enabled; path aliases configured for @/* imports.
- Scripts for development, build, lint, typecheck, testing, and API types generation.

**Section sources**
- [tsconfig.json:1-35](file://frontend/tsconfig.json#L1-L35)
- [package.json:10-18](file://frontend/package.json#L10-L18)