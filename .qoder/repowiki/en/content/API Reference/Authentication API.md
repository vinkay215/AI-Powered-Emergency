# Authentication API

<cite>
**Referenced Files in This Document**
- [routes.py](file://backend/app/api/routes.py)
- [security.py](file://backend/app/core/security.py)
- [config.py](file://backend/app/core/config.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
- [login/route.ts](file://frontend/src/app/api/auth/login/route.ts)
- [logout/route.ts](file://frontend/src/app/api/auth/logout/route.ts)
- [me/route.ts](file://frontend/src/app/api/auth/me/route.ts)
- [auth.ts](file://frontend/src/lib/auth.ts)
- [test_authentication.py](file://backend/tests/test_authentication.py)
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
10. Appendices

## Introduction
This document provides comprehensive API documentation for authentication endpoints used by the application. It covers HTTP methods, URL patterns, request/response schemas, JWT token management for login/logout operations, session handling via cookies on the frontend, and role-based access control (RBAC). The documented endpoints include:
- POST /api/v1/auth/login
- GET /api/v1/auth/me
- Logout is implemented client-side by clearing an HttpOnly cookie; there is no server logout endpoint.

The backend issues signed JWTs with configurable expiration and enforces RBAC through dependencies that validate tokens and user roles.

## Project Structure
Authentication spans both backend and frontend:
- Backend exposes FastAPI routes under /api/v1 for login and profile retrieval, plus protected routes guarded by a dependency that validates Bearer tokens.
- Frontend Next.js API routes proxy to the backend, manage cookies for the access token, and map backend roles to UI roles.

```mermaid
graph TB
subgraph "Frontend (Next.js)"
FE_LOGIN["POST /api/auth/login"]
FE_LOGOUT["POST /api/auth/logout"]
FE_ME["GET /api/auth/me"]
end
subgraph "Backend (FastAPI)"
BE_LOGIN["POST /api/v1/auth/login"]
BE_ME["GET /api/v1/auth/me"]
DEPS["get_current_user()"]
SEC["JWT helpers<br/>create_access_token()<br/>decode_access_token()"]
CFG["Settings<br/>secret_key,<br/>access_token_expire_minutes,<br/>jwt_algorithm"]
end
FE_LOGIN --> BE_LOGIN
FE_ME --> BE_ME
BE_ME --> DEPS
DEPS --> SEC
SEC --> CFG
```

**Diagram sources**
- [routes.py:62-102](file://backend/app/api/routes.py#L62-L102)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [config.py:23-28](file://backend/app/core/config.py#L23-L28)
- [login/route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [me/route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [logout/route.ts:4-14](file://frontend/src/app/api/auth/logout/route.ts#L4-L14)

**Section sources**
- [routes.py:62-102](file://backend/app/api/routes.py#L62-L102)
- [login/route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [me/route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [logout/route.ts:4-14](file://frontend/src/app/api/auth/logout/route.ts#L4-L14)

## Core Components
- Login endpoint: Validates credentials via repository, issues a signed JWT, and returns token metadata and user info.
- Profile endpoint: Requires a valid Bearer token and returns the authenticated user’s profile.
- Token management: JWT creation and decoding with required claims and algorithm configuration.
- Session handling: Access token stored in an HttpOnly cookie on the frontend; logout clears the cookie.
- RBAC: Role mapping from backend to frontend and route-level access checks.

**Section sources**
- [routes.py:62-102](file://backend/app/api/routes.py#L62-L102)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [login/route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [me/route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [logout/route.ts:4-14](file://frontend/src/app/api/auth/logout/route.ts#L4-L14)
- [auth.ts:89-125](file://frontend/src/lib/auth.ts#L89-L125)

## Architecture Overview
The authentication flow uses JWTs issued by the backend and validated per request. The frontend stores the token in an HttpOnly cookie and forwards it as a Bearer token for protected calls.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant FE as "Next.js API Routes"
participant BE as "FastAPI Endpoints"
participant Dep as "get_current_user()"
participant Sec as "JWT Helpers"
Client->>FE : POST /api/auth/login {identifier,email,password}
FE->>BE : POST /api/v1/auth/login {username|email,password}
BE-->>FE : 200 {access_token, expires_in, user}
FE-->>Client : 200 {user} + Set-Cookie (HttpOnly)
Client->>FE : GET /api/auth/me
FE->>BE : GET /api/v1/auth/me Authorization : Bearer {token}
BE->>Dep : Validate token
Dep->>Sec : decode_access_token(token)
Sec-->>Dep : Claims {sub, username, role, ...}
Dep-->>BE : AuthenticatedUser
BE-->>FE : 200 {user_id, username, display_name, role}
FE-->>Client : 200 {user}
```

**Diagram sources**
- [routes.py:62-102](file://backend/app/api/routes.py#L62-L102)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [login/route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [me/route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)

## Detailed Component Analysis

### POST /api/v1/auth/login
Authenticates a user using either username or email and password. On success, returns a JWT and user profile.

- Method: POST
- URL: /api/v1/auth/login
- Request body schema:
  - username: string | null (max 150)
  - email: string | null (max 150)
  - password: SecretStr (min length 1)
  - Validation: Provide exactly one of username or email; they must not conflict if both provided.
- Response schema (200):
  - access_token: string
  - token_type: "bearer"
  - expires_in: integer > 0
  - user: object
    - user_id: UUID
    - username: string
    - display_name: string
    - role: string
- Error responses:
  - 401 Unauthorized: Invalid credentials; includes WWW-Authenticate: Bearer header.
  - 422 Unprocessable Entity: Missing or invalid identifier/password fields.
  - 503 Service Unavailable: JWT configuration missing.

Notes:
- The frontend proxies this call and sets an HttpOnly cookie named triage_access_token with maxAge derived from expires_in.
- The frontend maps backend roles to UI roles before returning to the client.

**Section sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [emergency.py:47-80](file://backend/app/schemas/emergency.py#L47-L80)
- [login/route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [test_authentication.py:63-109](file://backend/tests/test_authentication.py#L63-L109)

### GET /api/v1/auth/me
Retrieves the current authenticated user’s profile. Requires a valid Bearer token.

- Method: GET
- URL: /api/v1/auth/me
- Headers:
  - Authorization: Bearer <access_token>
- Response schema (200):
  - user_id: UUID
  - username: string
  - display_name: string
  - role: string
- Error responses:
  - 401 Unauthorized: Missing, invalid, or expired token; token does not match account; account inactive or removed.
  - 503 Service Unavailable: JWT configuration missing.

Behavior:
- The dependency decodes the token, verifies signature/expiry, extracts sub/username/role, and ensures the user exists and matches claims.

**Section sources**
- [routes.py:98-102](file://backend/app/api/routes.py#L98-L102)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:70-84](file://backend/app/core/security.py#L70-L84)
- [test_authentication.py:134-149](file://backend/tests/test_authentication.py#L134-L149)

### Logout (Client-Side)
There is no server-side logout endpoint. Logout is performed by clearing the HttpOnly cookie on the frontend.

- Method: POST
- URL: /api/auth/logout (frontend route)
- Behavior: Clears the triage_access_token cookie with maxAge=0 and sameSite=lax; secure flag set in production.
- Response: 200 OK with { ok: true }

Integration note:
- After logout, subsequent calls to /api/auth/me will return { user: null } because the cookie is cleared.

**Section sources**
- [logout/route.ts:4-14](file://frontend/src/app/api/auth/logout/route.ts#L4-L14)
- [auth.ts:10](file://frontend/src/lib/auth.ts#L10)

### JWT Token Management
- Creation:
  - Algorithm: HS256 (configurable via settings)
  - Payload includes: sub (user_id), username, role, display_name, iat, exp
  - Expiration: Configured via ACCESS_TOKEN_EXPIRE_MINUTES; defaults to 60 minutes
- Decoding:
  - Required claims: sub, exp, iat, username, role
  - Raises specific errors for invalid/expired tokens or missing configuration

Security considerations:
- Tokens are signed with a secret key loaded from environment variables.
- Tokens are short-lived; clients should refresh or re-authenticate upon expiry.
- Cookies are HttpOnly and SameSite=Lax; Secure flag enabled in production.

**Section sources**
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [config.py:23-28](file://backend/app/core/config.py#L23-L28)
- [login/route.ts:101-107](file://frontend/src/app/api/auth/login/route.ts#L101-L107)
- [me/route.ts:36-45](file://frontend/src/app/api/auth/me/route.ts#L36-L45)

### Role-Based Access Control (RBAC)
- Backend roles: administrator, nurse, doctor, ed_manager
- Frontend role mapping:
  - administrator -> admin
  - nurse -> nurse
  - doctor -> doctor
  - ed_manager -> manager
- Route protection:
  - Protected routes use get_current_user dependency to enforce authentication and claim validation.
  - Frontend enforces UI-level access based on mapped roles and path prefixes.

Example mappings:
- /admin requires admin
- /nurse requires nurse or admin
- /doctor requires doctor or admin
- /manager requires manager or admin

**Section sources**
- [login/route.ts:10-15](file://frontend/src/app/api/auth/login/route.ts#L10-L15)
- [me/route.ts:11-16](file://frontend/src/app/api/auth/me/route.ts#L11-L16)
- [auth.ts:46-74](file://frontend/src/lib/auth.ts#L46-L74)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)

## Dependency Analysis
Authentication depends on:
- FastAPI routers for endpoint definitions
- Pydantic schemas for request/response validation
- Security module for JWT creation/decoding
- Settings for secret key and token lifetime
- Dependencies module for extracting and validating Bearer tokens
- Frontend routes for cookie management and role mapping

```mermaid
graph LR
R["routes.py"] --> S["schemas/emergency.py"]
R --> D["api/dependencies.py"]
D --> C["core/config.py"]
D --> SC["core/security.py"]
FL["frontend login/route.ts"] --> R
FM["frontend me/route.ts"] --> R
FLOG["frontend logout/route.ts"] --> FL
```

**Diagram sources**
- [routes.py:62-102](file://backend/app/api/routes.py#L62-L102)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [config.py:23-28](file://backend/app/core/config.py#L23-L28)
- [login/route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [me/route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [logout/route.ts:4-14](file://frontend/src/app/api/auth/logout/route.ts#L4-L14)

**Section sources**
- [routes.py:62-102](file://backend/app/api/routes.py#L62-L102)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [config.py:23-28](file://backend/app/core/config.py#L23-L28)

## Performance Considerations
- Token verification is lightweight but occurs on every protected request; ensure minimal overhead by keeping payloads small and avoiding unnecessary database lookups beyond user existence checks.
- Cookie size is small; however, avoid storing sensitive data in cookies.
- Use appropriate cache-control headers where applicable; authentication endpoints should be non-cacheable.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- 401 Unauthorized on login:
  - Ensure username/email and password are provided and correct.
  - Check WWW-Authenticate: Bearer header presence.
- 401 Unauthorized on protected endpoints:
  - Verify Authorization header format: Bearer <token>.
  - Confirm token is not expired and not tampered.
- 503 Service Unavailable:
  - Ensure SECRET_KEY and JWT_ALGORITHM are configured.
  - For provisioning endpoints, verify provisioning key header.
- Frontend cookie not set:
  - Confirm backend response includes access_token and expires_in.
  - Check browser console for CORS or network errors.
- Logout not effective:
  - Ensure the logout route clears the triage_access_token cookie.
  - Verify subsequent requests do not include stale cookies.

**Section sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [dependencies.py:28-64](file://backend/app/api/dependencies.py#L28-L64)
- [security.py:70-84](file://backend/app/core/security.py#L70-L84)
- [test_authentication.py:92-116](file://backend/tests/test_authentication.py#L92-L116)
- [logout/route.ts:4-14](file://frontend/src/app/api/auth/logout/route.ts#L4-L14)

## Conclusion
The authentication system uses JWTs issued by the backend and validated per request. Clients authenticate via /api/v1/auth/login, receive a signed token and user profile, and store the token in an HttpOnly cookie. Protected endpoints require a Bearer token, and the frontend manages session lifecycle by setting/clearing cookies. RBAC is enforced both server-side (via dependencies) and client-side (via role mapping and route guards). Proper configuration of secrets and token expiration is essential for security and usability.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Request/Response Examples

- Login request payload:
  - { "email": "nurse@hospital.local", "password": "nurse123" }
  - Alternatively, { "username": "NURSE@HOSPITAL.LOCAL", "password": "nurse123" }
- Login response (200):
  - { "access_token": "<jwt>", "token_type": "bearer", "expires_in": 3600, "user": { "user_id": "<uuid>", "username": "...", "display_name": "...", "role": "nurse" } }
- Profile request:
  - GET /api/v1/auth/me with Authorization: Bearer <access_token>
- Profile response (200):
  - { "user_id": "<uuid>", "username": "...", "display_name": "...", "role": "nurse" }

Error patterns:
- 401 Unauthorized: { "detail": "..." } with WWW-Authenticate: Bearer
- 422 Unprocessable Entity: Validation error for missing/invalid fields
- 503 Service Unavailable: JWT configuration missing

**Section sources**
- [emergency.py:47-80](file://backend/app/schemas/emergency.py#L47-L80)
- [routes.py:62-102](file://backend/app/api/routes.py#L62-L102)
- [test_authentication.py:63-116](file://backend/tests/test_authentication.py#L63-L116)

### Security Considerations
- Use strong SECRET_KEY and configure JWT_ALGORITHM appropriately.
- Keep access_token_expire_minutes reasonable for your use case.
- Enforce HTTPS in production to protect cookies and tokens.
- Validate all inputs server-side; rely on Pydantic schemas for robust validation.
- Avoid logging sensitive data such as passwords or tokens.

**Section sources**
- [config.py:23-28](file://backend/app/core/config.py#L23-L28)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [login/route.ts:101-107](file://frontend/src/app/api/auth/login/route.ts#L101-L107)

### Integration Guidelines for Client Applications
- Store the access token in an HttpOnly cookie after successful login.
- Include Authorization: Bearer <token> for protected API calls.
- Handle 401 responses by clearing the cookie and redirecting to login.
- Map backend roles to UI roles for routing and feature gating.
- Respect token expiration; prompt re-authentication when necessary.

**Section sources**
- [login/route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [me/route.ts:18-64](file://frontend/src/app/api/auth/me/route.ts#L18-L64)
- [auth.ts:89-125](file://frontend/src/lib/auth.ts#L89-L125)