# Authentication & Authorization

<cite>
**Referenced Files in This Document**
- [auth-provider.tsx](file://frontend/src/components/auth-provider.tsx)
- [ProtectedRoute.tsx](file://frontend/src/components/auth/ProtectedRoute.tsx)
- [useAuthStore.ts](file://frontend/src/stores/useAuthStore.ts)
- [auth.ts](file://frontend/src/lib/auth.ts)
- [login route.ts](file://frontend/src/app/api/auth/login/route.ts)
- [logout route.ts](file://frontend/src/app/api/auth/logout/route.ts)
- [me route.ts](file://frontend/src/app/api/auth/me/route.ts)
- [api-client.ts](file://frontend/src/services/api-client.ts)
- [layout.tsx](file://frontend/src/app/layout.tsx)
- [page.tsx (Login)](file://frontend/src/app/login/page.tsx)
- [page.tsx (Unauthorized)](file://frontend/src/app/unauthorized/page.tsx)
- [index.ts (types)](file://frontend/src/types/index.ts)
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
This document explains the frontend authentication and authorization implementation for the application. It covers JWT token handling via server-side cookies, protected routes using React context and a wrapper component, role-based access control, login/logout flows, error handling, and strategies to maintain secure sessions across browser tabs. It also provides guidance on making protected API calls and handling unauthorized responses.

## Project Structure
Authentication spans several layers:
- UI layer: Login page, auth provider, protected route wrapper, and global layout.
- State layer: Auth store with persistence for user identity and roles.
- API layer: Next.js API routes that manage tokens as HTTP-only cookies and validate sessions.
- Utilities: Role mapping, routing guards, and helpers for safe navigation after login.

```mermaid
graph TB
subgraph "UI"
LP["Login Page"]
AR["AuthProvider"]
PR["ProtectedRoute"]
LYT["Root Layout"]
end
subgraph "State"
STORE["useAuthStore (Zustand + localStorage)"]
end
subgraph "API Routes"
A_LOGIN["/api/auth/login"]
A_ME["/api/auth/me"]
A_LOGOUT["/api/auth/logout"]
end
LP --> AR
LYT --> AR
AR --> A_ME
AR --> A_LOGIN
AR --> A_LOGOUT
PR --> AR
PR --> STORE
AR --> STORE
```

**Diagram sources**
- [layout.tsx:27-42](file://frontend/src/app/layout.tsx#L27-L42)
- [auth-provider.tsx:26-106](file://frontend/src/components/auth-provider.tsx#L26-L106)
- [ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [me route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)

**Section sources**
- [layout.tsx:27-42](file://frontend/src/app/layout.tsx#L27-L42)
- [auth-provider.tsx:26-106](file://frontend/src/components/auth-provider.tsx#L26-L106)
- [ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [me route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)

## Core Components
- AuthProvider: Initializes session state, hydrates from server, exposes login/logout, and updates local storage.
- ProtectedRoute: Guards routes based on authentication and allowed roles; redirects to login or unauthorized pages.
- useAuthStore: Centralized, persisted state for user identity and role checks; persists across tabs via localStorage.
- API routes: /api/auth/login sets an HTTP-only cookie with the JWT; /api/auth/me validates the session; /api/auth/logout clears the cookie.
- Utilities: Role mappings, route access checks, and post-login redirection logic.

**Section sources**
- [auth-provider.tsx:17-113](file://frontend/src/components/auth-provider.tsx#L17-L113)
- [ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)
- [useAuthStore.ts:8-46](file://frontend/src/stores/useAuthStore.ts#L8-L46)
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [me route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)
- [auth.ts:3-125](file://frontend/src/lib/auth.ts#L3-L125)

## Architecture Overview
The system uses server-side JWT cookies for secure session management and client-side state for UI responsiveness.

```mermaid
sequenceDiagram
participant U as "User"
participant LP as "Login Page"
participant AP as "AuthProvider"
participant AL as "/api/auth/login"
participant AM as "/api/auth/me"
participant S as "useAuthStore"
U->>LP : Enter credentials
LP->>AP : login(identifier, password, nextPath)
AP->>AL : POST {identifier, password}
AL-->>AP : {user} + Set-Cookie (httpOnly JWT)
AP->>S : setAuth(user)
AP->>AM : GET /api/auth/me (cookie sent automatically)
AM-->>AP : {user}
AP->>S : setAuth(user)
AP-->>LP : redirect to role-appropriate path
```

**Diagram sources**
- [auth-provider.tsx:64-99](file://frontend/src/components/auth-provider.tsx#L64-L99)
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [me route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)

## Detailed Component Analysis

### AuthProvider
- Responsibilities:
  - Hydrate session on app start by calling /api/auth/me.
  - Persist user into useAuthStore for cross-tab visibility.
  - Provide login/logout functions that interact with API routes and update UI state.
- Security considerations:
  - Tokens are stored in httpOnly cookies managed by the server; the client never reads them directly.
  - On logout, the server clears the cookie and the client resets local state.

```mermaid
flowchart TD
Start(["App Mount"]) --> CheckSession["Call /api/auth/me"]
CheckSession --> HasUser{"Authenticated?"}
HasUser -- Yes --> Persist["Persist user in useAuthStore"]
HasUser -- No --> ClearLocal["Clear local auth state"]
Persist --> Ready(["Ready"])
ClearLocal --> Ready
```

**Diagram sources**
- [auth-provider.tsx:39-62](file://frontend/src/components/auth-provider.tsx#L39-L62)
- [me route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)

**Section sources**
- [auth-provider.tsx:26-113](file://frontend/src/components/auth-provider.tsx#L26-L113)
- [me route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)

### ProtectedRoute
- Responsibilities:
  - Ensure the user is authenticated before rendering protected content.
  - Enforce role-based access by comparing the current user’s role against allowed roles.
  - Redirect unauthenticated users to login with a next parameter; redirect unauthorized users to a dedicated page.
- Behavior:
  - While loading or when access is denied, shows a brief status message or redirects.

```mermaid
flowchart TD
Enter(["Render ProtectedRoute"]) --> Load["Read user and loading state"]
Load --> Authed{"Is authenticated?"}
Authed -- No --> ToLogin["Redirect to /login?next=..."]
Authed -- Yes --> RolesOK{"Role allowed?"}
RolesOK -- No --> ToUnauth["Redirect to /unauthorized"]
RolesOK -- Yes --> Render["Render children"]
```

**Diagram sources**
- [ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)
- [auth.ts:64-87](file://frontend/src/lib/auth.ts#L64-L87)

**Section sources**
- [ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)
- [auth.ts:64-87](file://frontend/src/lib/auth.ts#L64-L87)

### Auth Store (useAuthStore)
- Responsibilities:
  - Maintain user object and authentication flag.
  - Persist user and isAuthenticated to localStorage for cross-tab synchronization.
  - Provide hasRole helper for quick permission checks in components.
- Persistence:
  - Uses Zustand persist middleware to sync state with localStorage under a dedicated key.

```mermaid
classDiagram
class AuthState {
+user
+isAuthenticated
+hasHydrated
+setAuth(user)
+updateUser(partial)
+clearAuth()
+setHasHydrated(value)
+hasRole(roles) bool
}
```

**Diagram sources**
- [useAuthStore.ts:8-46](file://frontend/src/stores/useAuthStore.ts#L8-L46)

**Section sources**
- [useAuthStore.ts:8-46](file://frontend/src/stores/useAuthStore.ts#L8-L46)

### API Routes

#### /api/auth/login
- Flow:
  - Validates input, forwards credentials to backend, maps backend role to frontend role.
  - Sets an httpOnly cookie containing the JWT with appropriate security flags and expiration.
  - Returns user info to the client for UI hydration.

```mermaid
sequenceDiagram
participant C as "Client"
participant R as "/api/auth/login"
participant B as "Backend Auth"
C->>R : POST {identifier, password}
R->>B : POST /api/v1/auth/login
B-->>R : {access_token, expires_in, user}
R-->>C : {user} + Set-Cookie(httpOnly JWT)
```

**Diagram sources**
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)

**Section sources**
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)

#### /api/auth/me
- Flow:
  - Reads the JWT from cookies and validates it with the backend.
  - Clears the cookie on failure and returns no user.

```mermaid
sequenceDiagram
participant C as "Client"
participant M as "/api/auth/me"
participant B as "Backend Auth"
C->>M : GET (cookie with JWT)
M->>B : GET /api/v1/auth/me (Authorization : Bearer)
B-->>M : {user} or 401
M-->>C : {user} or clear cookie + 401
```

**Diagram sources**
- [me route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)

**Section sources**
- [me route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)

#### /api/auth/logout
- Flow:
  - Clears the JWT cookie on the server side.

```mermaid
sequenceDiagram
participant C as "Client"
participant L as "/api/auth/logout"
C->>L : POST
L-->>C : {ok} + Cookie cleared
```

**Diagram sources**
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)

**Section sources**
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)

### Role-Based Access Control (RBAC)
- Route policies:
  - Centralized mapping of path prefixes to allowed roles.
  - Helpers to compute required roles and check access.
- Post-login routing:
  - Ensures the destination path is both valid and accessible by the user’s role.

```mermaid
flowchart TD
Path["Request Path"] --> Map["Map prefix to allowed roles"]
Map --> Check{"User role allowed?"}
Check -- Yes --> Allow["Allow access"]
Check -- No --> Deny["Deny access"]
```

**Diagram sources**
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)

**Section sources**
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [index.ts:5-7](file://frontend/src/types/index.ts#L5-L7)

### Login Flow
- The login page collects credentials and calls the auth provider’s login function.
- The provider posts to /api/auth/login, receives a user object, and stores it in the store.
- Navigation goes to a role-appropriate dashboard or requested protected path if allowed.

```mermaid
sequenceDiagram
participant U as "User"
participant LP as "Login Page"
participant AP as "AuthProvider"
participant AL as "/api/auth/login"
participant ST as "useAuthStore"
U->>LP : Submit form
LP->>AP : login(identifier, password, next)
AP->>AL : POST {identifier, password}
AL-->>AP : {user} + Set-Cookie(JWT)
AP->>ST : setAuth(user)
AP-->>LP : Redirect to role-appropriate path
```

**Diagram sources**
- [page.tsx (Login):14-41](file://frontend/src/app/login/page.tsx#L14-L41)
- [auth-provider.tsx:64-99](file://frontend/src/components/auth-provider.tsx#L64-L99)
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)

**Section sources**
- [page.tsx (Login):14-41](file://frontend/src/app/login/page.tsx#L14-L41)
- [auth-provider.tsx:64-99](file://frontend/src/components/auth-provider.tsx#L64-L99)
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)

### Logout Flow
- The provider calls /api/auth/logout to clear the server-side cookie and resets local state.
- The user is redirected to the login page.

```mermaid
sequenceDiagram
participant U as "User"
participant AP as "AuthProvider"
participant LO as "/api/auth/logout"
U->>AP : logout()
AP->>LO : POST
LO-->>AP : Cookie cleared
AP-->>U : Redirect to /login
```

**Diagram sources**
- [auth-provider.tsx:93-99](file://frontend/src/components/auth-provider.tsx#L93-L99)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)

**Section sources**
- [auth-provider.tsx:93-99](file://frontend/src/components/auth-provider.tsx#L93-L99)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)

### Protected API Calls and Unauthorized Handling
- The shared apiFetch helper attaches JSON headers and proxies requests to /api/backend.
- On 401/403 responses, it clears local auth state and navigates to /login if not already there.

```mermaid
flowchart TD
Call["apiFetch(path, init)"] --> Send["fetch('/api/backend' + path)"]
Send --> Status{"Status 401/403?"}
Status -- Yes --> Clear["Clear auth store"]
Clear --> Nav{"On /login?"}
Nav -- No --> GoLogin["Navigate to /login"]
Nav -- Yes --> End(["Done"])
Status -- No --> Parse["Parse response"] --> End
```

**Diagram sources**
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

**Section sources**
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

### Session Persistence Across Tabs
- The auth store persists user and authentication flag to localStorage.
- When any tab logs out or loses session, subsequent loads will reflect the cleared state.
- Server-side cookie ensures the actual session validity is enforced centrally.

**Section sources**
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)
- [me route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)

## Dependency Analysis
- UI depends on AuthProvider for session lifecycle and on ProtectedRoute for route-level guards.
- AuthProvider depends on API routes for authentication and session validation.
- ProtectedRoute depends on role utilities to enforce RBAC.
- API routes depend on environment variables for backend URL and on secure cookie configuration.

```mermaid
graph LR
LP["Login Page"] --> AP["AuthProvider"]
AP --> AL["/api/auth/login"]
AP --> AM["/api/auth/me"]
AP --> ALOG["/api/auth/logout"]
PR["ProtectedRoute"] --> AP
PR --> AUTHUTILS["Role Utilities (auth.ts)"]
AP --> STORE["useAuthStore"]
```

**Diagram sources**
- [layout.tsx:27-42](file://frontend/src/app/layout.tsx#L27-L42)
- [auth-provider.tsx:26-113](file://frontend/src/components/auth-provider.tsx#L26-L113)
- [ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [me route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)

**Section sources**
- [layout.tsx:27-42](file://frontend/src/app/layout.tsx#L27-L42)
- [auth-provider.tsx:26-113](file://frontend/src/components/auth-provider.tsx#L26-L113)
- [ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [me route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)

## Performance Considerations
- Minimize re-renders by memoizing auth context values and avoiding unnecessary state updates.
- Use server-side cookie validation to avoid frequent client-side token refreshes.
- Keep API calls cache-busted where necessary to ensure fresh session state.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid or expired token:
  - The /api/auth/me route clears the cookie and returns no user; the app should treat this as logged out.
- Network errors during login:
  - The login route returns a service unavailable status; surface a friendly error to the user.
- Unauthorized access:
  - ProtectedRoute redirects to /unauthorized when the user lacks required roles.
- API call failures:
  - apiFetch clears auth and navigates to login on 401/403; ensure components handle these transitions gracefully.

**Section sources**
- [me route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [ProtectedRoute.tsx:9-25](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L25)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [page.tsx (Unauthorized):1-6](file://frontend/src/app/unauthorized/page.tsx#L1-L6)

## Conclusion
The frontend implements a robust, secure authentication and authorization flow using server-managed JWT cookies and client-side state for responsive UI. Protected routes and role-based guards ensure only authorized users access sensitive areas. The design supports cross-tab sessions via persistent local state while relying on the server for authoritative session validation. For enhanced resilience, consider adding automatic token refresh strategies at the API layer and centralized error handling for consistent user feedback.