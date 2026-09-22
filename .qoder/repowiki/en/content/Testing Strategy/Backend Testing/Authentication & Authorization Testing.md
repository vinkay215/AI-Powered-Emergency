# Authentication & Authorization Testing

<cite>
**Referenced Files in This Document**
- [security.py](file://backend/app/core/security.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [routes.py](file://backend/app/api/routes.py)
- [config.py](file://backend/app/core/config.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
- [test_authentication.py](file://backend/tests/test_authentication.py)
- [test_models_and_security.py](file://backend/tests/test_models_and_security.py)
- [conftest.py](file://backend/tests/conftest.py)
- [auth.ts](file://frontend/src/lib/auth.ts)
- [login route.ts](file://frontend/src/app/api/auth/login/route.ts)
- [logout route.ts](file://frontend/src/app/api/auth/logout/route.ts)
- [ProtectedRoute.tsx](file://frontend/src/components/auth/ProtectedRoute.tsx)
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
This document provides comprehensive authentication and authorization testing guidance for the emergency triage system. It focuses on JWT token lifecycle testing (generation, validation, expiration), role-based access control (RBAC) across nurse, doctor, manager, and admin roles, password hashing verification, session management via cookies, protected route enforcement, login/logout flows, token refresh strategies, and security middleware behavior. It also includes practical test scenarios and edge cases to validate authorization policies and permission checks end-to-end.

## Project Structure
The authentication and authorization surface spans backend API endpoints, security utilities, dependency injection for current user resolution, and frontend routing/session handling:

- Backend
  - Security utilities: JWT creation/decoding, password hashing, error types
  - API routes: public login endpoint and protected endpoints grouped under a router with shared auth dependency
  - Dependencies: HTTP Bearer extraction, token decoding, current user resolution, provisioning key check
  - Configuration: JWT algorithm, secret key, token lifetime
  - Schemas: Login request/response contracts and authenticated user model
- Frontend
  - Auth library: RBAC policy, role mapping, cookie constants, helper functions for route protection
  - Next.js API routes: server-side login and logout that set httpOnly cookies
  - ProtectedRoute component: client-side guard enforcing login and role-based access

```mermaid
graph TB
subgraph "Frontend"
FE_Login["Next.js /api/auth/login"]
FE_Logout["Next.js /api/auth/logout"]
FE_Route["ProtectedRoute.tsx"]
FE_AuthLib["auth.ts (RBAC + helpers)"]
end
subgraph "Backend"
BE_Routes["/api/v1 routes"]
BE_Deps["get_current_user()"]
BE_Security["JWT + Password Hashing"]
BE_Config["Settings (secret, expiry, algorithm)"]
end
FE_Login --> |POST credentials| BE_Routes
BE_Routes --> |authenticate + create_access_token| BE_Security
BE_Routes --> |set response| FE_Login
FE_Login --> |Set httpOnly cookie| FE_Route
FE_Route --> |Enforce roles| FE_AuthLib
FE_Route --> |Bearer from cookie| BE_Routes
BE_Routes --> |Decode token + fetch user| BE_Deps
BE_Deps --> |Validate claims| BE_Security
BE_Security --> |Read settings| BE_Config
```

**Diagram sources**
- [routes.py:45-95](file://backend/app/api/routes.py#L45-L95)
- [dependencies.py:21-64](file://backend/app/api/dependencies.py#L21-L64)
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)
- [config.py:15-28](file://backend/app/core/config.py#L15-L28)
- [login route.ts:17-108](file://frontend/src/app/api/auth/login/route.ts#L17-L108)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)
- [ProtectedRoute.tsx:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)

**Section sources**
- [routes.py:45-95](file://backend/app/api/routes.py#L45-L95)
- [dependencies.py:21-64](file://backend/app/api/dependencies.py#L21-L64)
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)
- [config.py:15-28](file://backend/app/core/config.py#L15-L28)
- [login route.ts:17-108](file://frontend/src/app/api/auth/login/route.ts#L17-L108)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)
- [ProtectedRoute.tsx:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)

## Core Components
- JWT token generation and validation
  - Access tokens include subject, username, role, display name, issued at, and expiration. Decoding enforces required claims and signature/expiry checks.
- Password hashing
  - Argon2 is used for secure password hashing and verification. Tests assert non-reversible hashes and correct verification outcomes.
- Current user resolution
  - Extracts Bearer token, decodes it, validates configuration, maps subject to UUID, verifies account existence and claim consistency, and returns an authenticated user model.
- Protected routes
  - A FastAPI router groups endpoints behind a shared dependency that enforces authentication before any business logic executes.
- Frontend session and RBAC
  - Login sets an httpOnly cookie with the access token; logout clears it. Client-side guards enforce login and role-based navigation using a centralized RBAC policy.

**Section sources**
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)
- [dependencies.py:21-64](file://backend/app/api/dependencies.py#L21-L64)
- [routes.py:45-95](file://backend/app/api/routes.py#L45-L95)
- [emergency.py:47-80](file://backend/app/schemas/emergency.py#L47-L80)
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [login route.ts:17-108](file://frontend/src/app/api/auth/login/route.ts#L17-L108)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)

## Architecture Overview
The authentication flow uses JWTs signed with HS256 and a secret key configured in settings. The login endpoint authenticates credentials, issues a token, and returns it along with user info. Protected endpoints require a valid Bearer token; the current user dependency decodes the token, ensures configuration readiness, and resolves the active account. The frontend stores the token in an httpOnly cookie and enforces RBAC on the client side.

```mermaid
sequenceDiagram
participant Client as "Client"
participant FE as "Next.js /api/auth/login"
participant BE as "Backend /api/v1/auth/login"
participant Sec as "Security (JWT)"
participant Dep as "get_current_user()"
participant RP as "Protected Endpoint"
Client->>FE : POST {identifier, password}
FE->>BE : POST /api/v1/auth/login
BE->>Sec : create_access_token(user)
Sec-->>BE : {access_token, expires_in}
BE-->>FE : {access_token, user}
FE-->>Client : Set httpOnly cookie, return user
Client->>RP : GET /protected with Bearer cookie
RP->>Dep : get_current_user()
Dep->>Sec : decode_access_token(token)
Sec-->>Dep : claims
Dep-->>RP : AuthenticatedUser
RP-->>Client : Response
```

**Diagram sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [login route.ts:17-108](file://frontend/src/app/api/auth/login/route.ts#L17-L108)

## Detailed Component Analysis

### JWT Token Lifecycle Testing
- Token generation
  - Validate that login returns a bearer token and a positive expires_in value.
  - Decode the returned token and verify required claims: sub, username, role, iat, exp.
  - Ensure token type is bearer and user object contains expected fields.
- Token validation
  - Verify that protected endpoints reject missing or invalid tokens with 401 and WWW-Authenticate header.
  - Confirm tampered tokens are rejected.
- Expiration handling
  - Create a token with negative delta to simulate expiration and assert decoding raises the appropriate error.
  - Test that expired tokens cannot access protected endpoints.

```mermaid
flowchart TD
Start(["Start"]) --> Gen["Generate token with create_access_token"]
Gen --> Decode["Decode with decode_access_token"]
Decode --> Claims{"Required claims present?"}
Claims --> |No| ErrClaims["Raise AuthenticationTokenError"]
Claims --> |Yes| ExpCheck{"Token not expired?"}
ExpCheck --> |No| ErrExp["Raise AuthenticationTokenError"]
ExpCheck --> |Yes| Use["Use token for protected requests"]
Use --> End(["End"])
ErrClaims --> End
ErrExp --> End
```

**Diagram sources**
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [test_authentication.py:134-180](file://backend/tests/test_authentication.py#L134-L180)

**Section sources**
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [test_authentication.py:63-180](file://backend/tests/test_authentication.py#L63-L180)

### Role-Based Access Control (RBAC) Testing
- Backend
  - Roles are embedded in JWT claims and verified against the persisted account during current user resolution.
  - Protected endpoints rely on get_current_user; ensure tests cover multiple roles by creating accounts with different role codes and asserting access.
- Frontend
  - Centralized RBAC policy defines allowed roles per path prefix.
  - ProtectedRoute redirects unauthenticated users and unauthorized roles to appropriate pages.
  - Post-login redirection respects requested paths only if the role permits access.

```mermaid
classDiagram
class AuthenticatedUser {
+UUID user_id
+string username
+string display_name
+string role
}
class RBACPolicy {
+getRequiredRoles(pathname) UserRole[]?
+canAccessRoute(role, pathname) bool
+getPostLoginPath(role, requestedPath) string
}
class ProtectedRoute {
+render(children, allowedRoles) ReactNode
}
AuthenticatedUser <.. ProtectedRoute : "uses role"
RBACPolicy <.. ProtectedRoute : "enforces"
```

**Diagram sources**
- [emergency.py:69-80](file://backend/app/schemas/emergency.py#L69-L80)
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [ProtectedRoute.tsx:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)

**Section sources**
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [ProtectedRoute.tsx:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)

### Password Hashing Verification
- Use hash_password to generate Argon2 hashes and verify with verify_password.
- Assert that hashes are not equal to plaintext and start with the expected prefix.
- Confirm wrong passwords fail verification and invalid hashes are handled safely.

**Section sources**
- [security.py:26-36](file://backend/app/core/security.py#L26-L36)
- [test_models_and_security.py:34-41](file://backend/tests/test_models_and_security.py#L34-L41)

### Session Management Testing
- Login sets an httpOnly cookie named after the constant in the frontend auth library.
- Logout clears the cookie by setting maxAge to zero.
- Tests should assert cookie presence after login and absence after logout, including secure flag behavior in production-like environments.

**Section sources**
- [login route.ts:17-108](file://frontend/src/app/api/auth/login/route.ts#L17-L108)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)
- [auth.ts:10-11](file://frontend/src/lib/auth.ts#L10-L11)

### Protected Route Access Scenarios
- Missing token: expect 401 with WWW-Authenticate header.
- Invalid/tampered token: expect 401.
- Valid token: expect success on protected endpoints.
- Unauthenticated profile retrieval: use /api/v1/auth/me to confirm identity.

**Section sources**
- [test_authentication.py:111-149](file://backend/tests/test_authentication.py#L111-L149)
- [routes.py:98-102](file://backend/app/api/routes.py#L98-L102)

### Login/Logout Flow Testing
- Login
  - Accept both email and username identifiers.
  - Return bearer token and user info; assert token decoding yields correct claims.
  - Reject wrong password with 401 and WWW-Authenticate header.
  - Reject requests without identifier/password with validation error.
- Logout
  - Clear the httpOnly cookie and return success.

```mermaid
sequenceDiagram
participant C as "Client"
participant L as "/api/auth/login"
participant R as "/api/v1/auth/login"
participant S as "Security"
participant D as "Dependencies"
C->>L : POST {identifier, password}
L->>R : POST {email|username, password}
R->>S : create_access_token(user)
S-->>R : {token, expires_in}
R-->>L : {token, user}
L-->>C : Set httpOnly cookie, return user
C->>D : GET /protected with Bearer
D->>S : decode_access_token(token)
S-->>D : claims
D-->>C : Response
```

**Diagram sources**
- [login route.ts:17-108](file://frontend/src/app/api/auth/login/route.ts#L17-L108)
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)

**Section sources**
- [test_authentication.py:53-109](file://backend/tests/test_authentication.py#L53-L109)
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [login route.ts:17-108](file://frontend/src/app/api/auth/login/route.ts#L17-L108)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)

### Token Refresh Mechanisms
- The backend does not implement a dedicated refresh endpoint in the analyzed files.
- Recommended strategy:
  - Use short-lived access tokens and long-lived refresh tokens stored securely (e.g., httpOnly cookies).
  - Implement a refresh endpoint that accepts a valid refresh token and issues a new access token.
  - On the frontend, intercept 401 responses to trigger refresh and retry protected calls.
  - Ensure refresh tokens are rotated and bound to sessions.

[No sources needed since this section provides general guidance]

### Security Middleware and Provisioning Key
- get_current_user enforces Bearer scheme, decodes tokens, validates configuration, and cross-checks claims with the persisted account.
- require_provisioning_key protects sensitive operations with a HMAC comparison against the configured secret key.

**Section sources**
- [dependencies.py:21-83](file://backend/app/api/dependencies.py#L21-L83)

## Dependency Analysis
Authentication dependencies form a clear chain:
- Routes depend on get_current_user for protected endpoints.
- get_current_user depends on decode_access_token and repository lookups.
- decode_access_token depends on settings for secret key and algorithm.
- Frontend login sets cookies based on backend responses and relies on RBAC policy for navigation.

```mermaid
graph LR
Routes["/api/v1 routes"] --> Deps["get_current_user()"]
Deps --> Sec["decode_access_token()"]
Sec --> Config["settings (secret, algorithm, expiry)"]
Routes --> Repos["EmergencyRepository"]
FE_Login["/api/auth/login"] --> Routes
FE_Route["ProtectedRoute.tsx"] --> FE_Login
```

**Diagram sources**
- [routes.py:45-95](file://backend/app/api/routes.py#L45-L95)
- [dependencies.py:21-64](file://backend/app/api/dependencies.py#L21-L64)
- [security.py:39-84](file://backend/app/core/security.py#L39-L84)
- [config.py:15-28](file://backend/app/core/config.py#L15-L28)
- [login route.ts:17-108](file://frontend/src/app/api/auth/login/route.ts#L17-L108)
- [ProtectedRoute.tsx:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)

**Section sources**
- [routes.py:45-95](file://backend/app/api/routes.py#L45-L95)
- [dependencies.py:21-64](file://backend/app/api/dependencies.py#L21-L64)
- [security.py:39-84](file://backend/app/core/security.py#L39-L84)
- [config.py:15-28](file://backend/app/core/config.py#L15-L28)
- [login route.ts:17-108](file://frontend/src/app/api/auth/login/route.ts#L17-L108)
- [ProtectedRoute.tsx:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)

## Performance Considerations
- Keep access tokens short-lived to limit exposure windows.
- Avoid unnecessary token decoding on every request by caching validated user context where appropriate at the application layer.
- Use efficient password hashing parameters tuned for your environment to balance security and latency.
- Minimize network round-trips by batching protected requests when possible.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and how to detect them:
- Missing or malformed Authorization header
  - Expect 401 with WWW-Authenticate: Bearer.
- Invalid or tampered token
  - Expect 401; ensure signature and payload integrity.
- Expired token
  - Expect decoding errors; handle refresh or re-authentication.
- Misconfigured JWT settings
  - Expect 503 indicating JWT authentication is not configured.
- Account mismatch
  - If claims do not match persisted account, expect 401.

**Section sources**
- [test_authentication.py:92-166](file://backend/tests/test_authentication.py#L92-L166)
- [dependencies.py:28-64](file://backend/app/api/dependencies.py#L28-L64)
- [security.py:18-24](file://backend/app/core/security.py#L18-L24)

## Conclusion
The emergency triage system implements robust JWT-based authentication with Argon2 password hashing and strict claim validation. Protected routes are enforced via a shared dependency that decodes tokens and verifies user identity. Frontend session management uses httpOnly cookies and a centralized RBAC policy to control navigation. Testing should cover token lifecycle, RBAC across roles, password hashing correctness, session persistence, and security middleware behavior to ensure reliable and secure access control.