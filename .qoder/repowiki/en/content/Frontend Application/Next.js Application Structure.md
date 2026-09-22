# Next.js Application Structure

<cite>
**Referenced Files in This Document**
- [next.config.ts](file://frontend/next.config.ts)
- [layout.tsx](file://frontend/src/app/layout.tsx)
- [page.tsx](file://frontend/src/app/page.tsx)
- [page.tsx (login)](file://frontend/src/app/login/page.tsx)
- [page.tsx (nurse)](file://frontend/src/app/nurse/page.tsx)
- [page.tsx (doctor)](file://frontend/src/app/doctor/page.tsx)
- [page.tsx (admin)](file://frontend/src/app/admin/page.tsx)
- [route.ts (auth login)](file://frontend/src/app/api/auth/login/route.ts)
- [route.ts (backend proxy)](file://frontend/src/app/api/backend/[...path]/route.ts)
- [app-shell.tsx](file://frontend/src/components/layouts/app-shell.tsx)
- [Header.tsx](file://frontend/src/components/layouts/Header.tsx)
- [Sidebar.tsx](file://frontend/src/components/layouts/Sidebar.tsx)
- [navigation.tsx](file://frontend/src/lib/navigation.tsx)
- [package.json](file://frontend/package.json)
- [tsconfig.json](file://frontend/tsconfig.json)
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
This document explains the Next.js 16 App Router structure and architecture for the emergency triage application. It covers page-based routing, layout components, nested routes, configuration, environment variables, build optimizations, root layout and metadata, global styles, navigation patterns, route groups, dynamic routes, API handlers, and performance best practices such as code splitting, image optimization, and bundle size management.

## Project Structure
The frontend is a Next.js 16 application using the App Router under src/app. The directory organizes pages by role and feature:
- Root layout and global styles at src/app/layout.tsx and src/app/globals.css
- Role-based workspaces: /nurse, /doctor, /manager, /admin
- Authentication flow with /login and API routes under /api
- Shared UI and layout components under src/components/layouts
- Navigation configuration under src/lib/navigation.tsx

```mermaid
graph TB
A["App Router<br/>src/app"] --> B["Root Layout<br/>layout.tsx"]
A --> C["Home Page<br/>page.tsx"]
A --> D["Login Page<br/>login/page.tsx"]
A --> E["Nurse Workspace<br/>nurse/page.tsx"]
A --> F["Doctor Workspace<br/>doctor/page.tsx"]
A --> G["Admin Workspace<br/>admin/page.tsx"]
A --> H["API Routes<br/>api/*"]
H --> I["Auth Login<br/>auth/login/route.ts"]
H --> J["Backend Proxy<br/>backend/[...path]/route.ts"]
E --> K["App Shell<br/>components/layouts/app-shell.tsx"]
F --> K
G --> K
K --> L["Header<br/>Header.tsx"]
K --> M["Sidebar<br/>Sidebar.tsx"]
```

**Diagram sources**
- [layout.tsx:1-43](file://frontend/src/app/layout.tsx#L1-L43)
- [page.tsx:1-75](file://frontend/src/app/page.tsx#L1-L75)
- [page.tsx (login):1-151](file://frontend/src/app/login/page.tsx#L1-L151)
- [page.tsx (nurse):1-210](file://frontend/src/app/nurse/page.tsx#L1-L210)
- [page.tsx (doctor):1-247](file://frontend/src/app/doctor/page.tsx#L1-L247)
- [page.tsx (admin):1-227](file://frontend/src/app/admin/page.tsx#L1-L227)
- [route.ts (auth login):1-110](file://frontend/src/app/api/auth/login/route.ts#L1-L110)
- [route.ts (backend proxy):1-63](file://frontend/src/app/api/backend/[...path]/route.ts#L1-L63)
- [app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)
- [Header.tsx:1-79](file://frontend/src/components/layouts/Header.tsx#L1-L79)
- [Sidebar.tsx:1-104](file://frontend/src/components/layouts/Sidebar.tsx#L1-L104)

**Section sources**
- [next.config.ts:1-31](file://frontend/next.config.ts#L1-L31)
- [layout.tsx:1-43](file://frontend/src/app/layout.tsx#L1-L43)
- [page.tsx:1-75](file://frontend/src/app/page.tsx#L1-L75)
- [package.json:1-57](file://frontend/package.json#L1-L57)
- [tsconfig.json:1-35](file://frontend/tsconfig.json#L1-L35)

## Core Components
- Root layout provides metadata, viewport settings, and wraps the app with providers (query, auth, bed store) and global styles.
- AppShell composes Header, Sidebar, and PageContainer to deliver a consistent authenticated shell per role.
- Role-based pages implement workspace-specific flows:
  - Nurse intake and triage form with validation and payload preparation
  - Doctor queue and ESI confirmation with XAI visualization
  - Admin dashboard with staff directory, patient overview, and bed map
- API routes handle authentication and proxy backend requests while forwarding cookies and headers.

**Section sources**
- [layout.tsx:1-43](file://frontend/src/app/layout.tsx#L1-L43)
- [app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)
- [page.tsx (nurse):1-210](file://frontend/src/app/nurse/page.tsx#L1-L210)
- [page.tsx (doctor):1-247](file://frontend/src/app/doctor/page.tsx#L1-L247)
- [page.tsx (admin):1-227](file://frontend/src/app/admin/page.tsx#L1-L227)
- [route.ts (auth login):1-110](file://frontend/src/app/api/auth/login/route.ts#L1-L110)
- [route.ts (backend proxy):1-63](file://frontend/src/app/api/backend/[...path]/route.ts#L1-L63)

## Architecture Overview
The application uses Next.js App Router for file-system based routing. The root layout sets up global providers and metadata. Authenticated pages use AppShell for consistent chrome. API routes act as a secure boundary to call the backend, forwarding cookies and headers.

```mermaid
sequenceDiagram
participant U as "User"
participant FE as "Next.js App"
participant API as "API Route"
participant BE as "Backend Service"
U->>FE : Navigate to /login
FE->>FE : Render LoginPage (client component)
U->>FE : Submit credentials
FE->>API : POST /api/auth/login
API->>BE : Forward login request
BE-->>API : Access token + user info
API-->>FE : JSON { user } + Set-Cookie (token)
FE->>FE : Redirect to role dashboard
U->>FE : Navigate to /nurse or /doctor or /admin
FE->>FE : Render AppShell + role page
FE->>API : GET /api/backend/* (proxy)
API->>BE : Forward with Authorization header
BE-->>API : Data
API-->>FE : Response
```

**Diagram sources**
- [page.tsx (login):1-151](file://frontend/src/app/login/page.tsx#L1-L151)
- [route.ts (auth login):1-110](file://frontend/src/app/api/auth/login/route.ts#L1-L110)
- [route.ts (backend proxy):1-63](file://frontend/src/app/api/backend/[...path]/route.ts#L1-L63)
- [app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)

## Detailed Component Analysis

### Root Layout and Global Setup
- Metadata and viewport are defined at the root layout level for SEO and mobile behavior.
- Providers wrap children to share state across the app: query client, authentication context, bed store, and realtime alerts.
- Global CSS is imported once to apply theme tokens and base styles.

```mermaid
flowchart TD
Start(["Render Root Layout"]) --> Meta["Define Metadata & Viewport"]
Meta --> Providers["Wrap with QueryProvider, AuthProvider, BedProvider"]
Providers --> Styles["Import globals.css"]
Styles --> Children["Render children (pages)"]
Children --> End(["App Ready"])
```

**Diagram sources**
- [layout.tsx:1-43](file://frontend/src/app/layout.tsx#L1-L43)

**Section sources**
- [layout.tsx:1-43](file://frontend/src/app/layout.tsx#L1-L43)

### Home Page
- The home page presents role entry points and links to login.
- Uses icons and role metadata to render cards for each workspace.

**Section sources**
- [page.tsx:1-75](file://frontend/src/app/page.tsx#L1-L75)

### Authentication Flow
- Client-side login form collects identifier and password, calls the API route, and handles errors and pending states.
- API route validates input, forwards to backend, maps roles, sets an httpOnly cookie, and returns user data.

```mermaid
sequenceDiagram
participant C as "LoginPage"
participant R as "/api/auth/login"
participant B as "Backend Auth"
C->>R : POST { identifier, email, password }
R->>B : Forward login
B-->>R : Token + user
R-->>C : JSON { user } + Set-Cookie
C->>C : Redirect to role dashboard
```

**Diagram sources**
- [page.tsx (login):1-151](file://frontend/src/app/login/page.tsx#L1-L151)
- [route.ts (auth login):1-110](file://frontend/src/app/api/auth/login/route.ts#L1-L110)

**Section sources**
- [page.tsx (login):1-151](file://frontend/src/app/login/page.tsx#L1-L151)
- [route.ts (auth login):1-110](file://frontend/src/app/api/auth/login/route.ts#L1-L110)

### App Shell and Navigation
- AppShell composes Header, Sidebar, and PageContainer to provide a consistent authenticated experience.
- Header displays title/subtitle, system status indicators, user info, and logout action.
- Sidebar renders role-based navigation links; navigation config is centralized for consistency.

```mermaid
classDiagram
class AppShell {
+role
+title
+subtitle
+actions
+children
}
class Header {
+title
+subtitle
+actions
}
class Sidebar {
+role
}
class NavItemConfig {
+href
+label
+icon
}
AppShell --> Header : "renders"
AppShell --> Sidebar : "renders"
Sidebar --> NavItemConfig : "uses"
```

**Diagram sources**
- [app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)
- [Header.tsx:1-79](file://frontend/src/components/layouts/Header.tsx#L1-L79)
- [Sidebar.tsx:1-104](file://frontend/src/components/layouts/Sidebar.tsx#L1-L104)
- [navigation.tsx:1-65](file://frontend/src/lib/navigation.tsx#L1-L65)

**Section sources**
- [app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)
- [Header.tsx:1-79](file://frontend/src/components/layouts/Header.tsx#L1-L79)
- [Sidebar.tsx:1-104](file://frontend/src/components/layouts/Sidebar.tsx#L1-L104)
- [navigation.tsx:1-65](file://frontend/src/lib/navigation.tsx#L1-L65)

### Role Workspaces

#### Nurse Workspace
- Implements intake forms for symptoms, medical history, and vital signs.
- Validates inputs and prepares payloads for AI triage submission.
- Displays recent patients and sample triage results with ESI and bed badges.

**Section sources**
- [page.tsx (nurse):1-210](file://frontend/src/app/nurse/page.tsx#L1-L210)

#### Doctor Workspace
- Shows prioritized queue sorted by ESI and wait time.
- Allows ESI override and confirmation with feedback messages.
- Integrates XAI visualization to explain model contributions.

**Section sources**
- [page.tsx (doctor):1-247](file://frontend/src/app/doctor/page.tsx#L1-L247)

#### Admin Workspace
- Provides statistics, staff directory with role filters, and active patient list.
- Includes bed map and patient care panel for ED oversight.

**Section sources**
- [page.tsx (admin):1-227](file://frontend/src/app/admin/page.tsx#L1-L227)

### API Routes

#### Auth Login Handler
- Accepts login credentials, forwards to backend, maps roles, sets secure cookie, and returns user info.

**Section sources**
- [route.ts (auth login):1-110](file://frontend/src/app/api/auth/login/route.ts#L1-L110)

#### Backend Proxy
- Forwards all HTTP methods to the backend service, preserving headers and body, injecting Authorization from cookie when present.

**Section sources**
- [route.ts (backend proxy):1-63](file://frontend/src/app/api/backend/[...path]/route.ts#L1-L63)

### Configuration and Environment
- next.config.ts defines redirects to default dashboards for each role.
- package.json specifies scripts for development, building, linting, type checking, testing, and API types generation.
- tsconfig.json enables strict mode, path aliases (@/*), and Next.js plugin integration.

**Section sources**
- [next.config.ts:1-31](file://frontend/next.config.ts#L1-L31)
- [package.json:1-57](file://frontend/package.json#L1-L57)
- [tsconfig.json:1-35](file://frontend/tsconfig.json#L1-L35)

## Dependency Analysis
The following diagram shows key runtime dependencies between pages, layouts, and API routes.

```mermaid
graph LR
P["Pages<br/>nurse/doctor/admin"] --> S["AppShell"]
S --> H["Header"]
S --> SB["Sidebar"]
P --> N["Navigation Config"]
P --> A["API Routes"]
A --> B["Backend Service"]
```

**Diagram sources**
- [page.tsx (nurse):1-210](file://frontend/src/app/nurse/page.tsx#L1-L210)
- [page.tsx (doctor):1-247](file://frontend/src/app/doctor/page.tsx#L1-L247)
- [page.tsx (admin):1-227](file://frontend/src/app/admin/page.tsx#L1-L227)
- [app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)
- [Header.tsx:1-79](file://frontend/src/components/layouts/Header.tsx#L1-L79)
- [Sidebar.tsx:1-104](file://frontend/src/components/layouts/Sidebar.tsx#L1-L104)
- [navigation.tsx:1-65](file://frontend/src/lib/navigation.tsx#L1-L65)
- [route.ts (auth login):1-110](file://frontend/src/app/api/auth/login/route.ts#L1-L110)
- [route.ts (backend proxy):1-63](file://frontend/src/app/api/backend/[...path]/route.ts#L1-L63)

**Section sources**
- [navigation.tsx:1-65](file://frontend/src/lib/navigation.tsx#L1-L65)
- [Sidebar.tsx:1-104](file://frontend/src/components/layouts/Sidebar.tsx#L1-L104)

## Performance Considerations
- Code splitting: Each page is automatically split by Next.js; keep heavy components lazy where appropriate.
- Image optimization: Use Next.js Image component for automatic resizing, format selection, and lazy loading.
- Bundle size: Remove unused dependencies, prefer tree-shakable libraries, and avoid large imports in shared modules.
- Runtime caching: API routes set cache: "no-store" for sensitive endpoints; leverage static generation for content that does not change frequently.
- Build optimizations: Ensure strict TypeScript settings and incremental builds are enabled; use production builds for deployment.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Login failures: Check network connectivity to backend and verify credentials; API route returns descriptive errors for invalid input or backend issues.
- Unauthorized access: If redirected due to missing or invalid session, re-authenticate via /login; ensure cookies are set correctly and sameSite/secure flags match environment.
- Backend proxy errors: Verify BACKEND_API_URL or NEXT_PUBLIC_API_URL environment variables; check CORS and upstream availability.
- Navigation issues: Confirm role-based sidebar links exist and routes are implemented; validate navigation config entries.

**Section sources**
- [route.ts (auth login):1-110](file://frontend/src/app/api/auth/login/route.ts#L1-L110)
- [route.ts (backend proxy):1-63](file://frontend/src/app/api/backend/[...path]/route.ts#L1-L63)

## Conclusion
The application leverages Next.js 16 App Router to deliver a role-based emergency triage system with clear separation of concerns: root layout and metadata, shared layout shell, role-specific pages, and secure API boundaries. Configuration and environment variables centralize routing behavior and backend connectivity. Following the guidelines for creating pages, organizing components by feature, and implementing consistent navigation will maintain scalability and performance.