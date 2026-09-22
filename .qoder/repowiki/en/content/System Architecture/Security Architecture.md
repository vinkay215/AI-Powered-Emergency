# Security Architecture

<cite>
**Referenced Files in This Document**
- [security.py](file://backend/app/core/security.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [config.py](file://backend/app/core/config.py)
- [main.py](file://backend/app/main.py)
- [entities.py](file://backend/app/models/entities.py)
- [login route.ts](file://frontend/src/app/api/auth/login/route.ts)
- [logout route.ts](file://frontend/src/app/api/auth/logout/route.ts)
- [auth.ts](file://frontend/src/lib/auth.ts)
- [ProtectedRoute.tsx](file://frontend/src/components/auth/ProtectedRoute.tsx)
- [useAuthStore.ts](file://frontend/src/stores/useAuthStore.ts)
- [api-client.ts](file://frontend/src/services/api-client.ts)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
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
9. Compliance and Healthcare Data Protection
10. Conclusion

## Introduction
This document describes the security architecture of the AI-Powered Emergency Triage System. It covers authentication, authorization, session management, input validation, CORS configuration, encryption at rest and in transit, and compliance considerations for healthcare data. The system uses JWT-based access tokens, role-based access control (RBAC), secure cookie handling on the frontend, and server-side token verification to protect API endpoints.

## Project Structure
Security-related components are split across backend services and frontend routes:
- Backend:
  - Authentication helpers and JWT operations
  - FastAPI dependencies that enforce authentication and RBAC
  - Application configuration for secrets and token policies
  - CORS middleware and global error handling
  - Database models including roles, users, accounts, and audit logs
- Frontend:
  - Next.js API routes for login/logout and session cookies
  - Client-side auth utilities, protected routes, and store
  - API client that handles 401/403 responses and redirects

```mermaid
graph TB
subgraph "Frontend"
FE_Login["Login Route<br/>Sets httpOnly cookie"]
FE_Logout["Logout Route<br/>Clears cookie"]
FE_RouteGuard["ProtectedRoute<br/>Client-side guard"]
FE_Store["Auth Store<br/>Persists user state"]
FE_API["API Client<br/>Handles 401/403"]
end
subgraph "Backend"
BE_Main["FastAPI App<br/>CORS + Routers"]
BE_Deps["get_current_user<br/>Bearer + DB lookup"]
BE_Sec["JWT + Password Hashing"]
BE_Config["Settings<br/>Secrets + Token Policy"]
BE_DB["Models & Audit"]
end
FE_Login --> |POST /api/auth/login| BE_Main
FE_Logout --> |POST /api/auth/logout| BE_Main
FE_RouteGuard --> FE_Store
FE_API --> BE_Main
BE_Main --> BE_Deps
BE_Deps --> BE_Sec
BE_Deps --> BE_DB
BE_Sec --> BE_Config
```

**Diagram sources**
- [main.py:17-23](file://backend/app/main.py#L17-L23)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)
- [config.py:15-28](file://backend/app/core/config.py#L15-L28)
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)
- [ProtectedRoute.tsx:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

**Section sources**
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)
- [config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [login route.ts:1-110](file://frontend/src/app/api/auth/login/route.ts#L1-L110)
- [logout route.ts:1-15](file://frontend/src/app/api/auth/logout/route.ts#L1-L15)
- [auth.ts:1-126](file://frontend/src/lib/auth.ts#L1-L126)
- [ProtectedRoute.tsx:1-26](file://frontend/src/components/auth/ProtectedRoute.tsx#L1-L26)
- [useAuthStore.ts:1-48](file://frontend/src/stores/useAuthStore.ts#L1-L48)
- [api-client.ts:1-18](file://frontend/src/services/api-client.ts#L1-L18)

## Core Components
- JWT and password hashing:
  - Secure password hashing with Argon2
  - Access token creation with configurable expiration and algorithm
  - Token decoding with required claims and signature verification
- Authentication dependency:
  - Extracts Bearer token from requests
  - Decodes and validates tokens
  - Resolves authenticated user from database and enforces account status and role consistency
- Configuration:
  - Secret key and JWT algorithm loaded from environment
  - Configurable access token lifetime
- CORS:
  - Allows specific origins and credentials for browser-to-backend communication
- Frontend session management:
  - Login sets an httpOnly, SameSite=Lax, production-only secure cookie
  - Logout clears the cookie
  - ProtectedRoute enforces client-side role checks
  - Auth store persists user identity and supports role checks
  - API client redirects on 401/403

**Section sources**
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [config.py:15-28](file://backend/app/core/config.py#L15-L28)
- [main.py:17-23](file://backend/app/main.py#L17-L23)
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)
- [ProtectedRoute.tsx:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

## Architecture Overview
The authentication flow proceeds as follows:
- User submits credentials via the frontend login route
- Frontend calls backend authentication endpoint
- Backend verifies credentials, issues a signed JWT access token with configured expiration
- Frontend stores the token in an httpOnly cookie
- Subsequent API requests include the Bearer token
- Backend dependency decodes and validates the token, resolves the user, and enforces RBAC
- Frontend guards restrict UI navigation based on roles

```mermaid
sequenceDiagram
participant U as "User"
participant FE as "Frontend Login Route"
participant BE as "Backend Auth Endpoint"
participant SEC as "JWT + Password Hashing"
participant DB as "Database"
U->>FE : Enter identifier and password
FE->>BE : POST /api/v1/auth/login
BE->>SEC : Verify password hash
SEC-->>BE : Verification result
BE->>DB : Lookup user and role
DB-->>BE : User record
BE->>SEC : Create access token (exp, role, username)
SEC-->>BE : Signed JWT
BE-->>FE : {access_token, expires_in, user}
FE->>FE : Set httpOnly cookie
U->>FE : Navigate to protected page
FE->>BE : Request with Bearer token
BE->>SEC : Decode and validate token
SEC-->>BE : Claims
BE->>DB : Resolve user and verify role/status
DB-->>BE : Authenticated user
BE-->>U : Protected resource or 401/403
```

**Diagram sources**
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)

## Detailed Component Analysis

### Authentication Flow: Login to Protected Resource Access
- Frontend login route validates inputs, forwards to backend, and sets an httpOnly cookie with the access token and expiration
- Backend dependency extracts Bearer token, decodes it, and ensures required claims exist
- Backend resolves the user from the database and checks account status and role consistency
- If valid, the request proceeds; otherwise, a 401 Unauthorized is returned

```mermaid
flowchart TD
Start(["Request with Bearer Token"]) --> Extract["Extract Authorization Header"]
Extract --> ValidScheme{"Scheme is Bearer?"}
ValidScheme --> |No| Unauthorized["Return 401 Unauthorized"]
ValidScheme --> |Yes| Decode["Decode JWT and Validate Claims"]
Decode --> ClaimsOK{"Claims Valid?"}
ClaimsOK --> |No| Unauthorized
ClaimsOK --> |Yes| Lookup["Lookup User by sub"]
Lookup --> UserFound{"User Found and Active?"}
UserFound --> |No| Unauthorized
UserFound --> |Yes| RoleCheck{"Role Matches Claims?"}
RoleCheck --> |No| Forbidden["Return 403 Forbidden"]
RoleCheck --> |Yes| Proceed["Allow Access"]
```

**Diagram sources**
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:70-84](file://backend/app/core/security.py#L70-L84)

**Section sources**
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:70-84](file://backend/app/core/security.py#L70-L84)
- [login route.ts:17-109](file://frontend/src/app/api/auth/login/route.ts#L17-L109)

### Password Hashing Strategy
- Uses Argon2 for secure password hashing and verification
- Errors during verification return false to avoid information leakage
- Password hashes are stored in the database schema

**Section sources**
- [security.py:26-36](file://backend/app/core/security.py#L26-L36)
- [001_initial_ed_schema.sql:13-22](file://database/migrations/001_initial_ed_schema.sql#L13-L22)

### Token Expiration and Refresh Tokens
- Access tokens have a configurable expiration defined in settings
- Tokens include issued-at and expired-at timestamps and required claims
- No refresh token mechanism is implemented in the current codebase; clients must re-authenticate when tokens expire

**Section sources**
- [config.py:23-28](file://backend/app/core/config.py#L23-L28)
- [security.py:46-67](file://backend/app/core/security.py#L46-L67)
- [security.py:70-84](file://backend/app/core/security.py#L70-L84)

### Role-Based Access Control (RBAC)
- Roles and users are modeled in the database
- Frontend defines role-to-route mappings and guards
- Backend dependency enforces role consistency between token claims and user records

```mermaid
classDiagram
class Role {
+int role_id
+string code
+string name
}
class User {
+uuid user_id
+int role_id
+string display_name
+string status
}
class Account {
+uuid account_id
+uuid user_id
+string username
+string password_hash
+string status
}
Role <|-- User : "has one"
User ||--|| Account : "one-to-one"
```

**Diagram sources**
- [entities.py:35-61](file://backend/app/models/entities.py#L35-L61)

**Section sources**
- [entities.py:35-61](file://backend/app/models/entities.py#L35-L61)
- [auth.ts:53-74](file://frontend/src/lib/auth.ts#L53-L74)
- [ProtectedRoute.tsx:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)
- [dependencies.py:54-64](file://backend/app/api/dependencies.py#L54-L64)

### Session Management
- Frontend sets an httpOnly, SameSite=Lax, production-only secure cookie for the access token
- Logout clears the cookie
- Auth store persists user identity and supports role checks
- API client redirects to login on 401/403 responses

**Section sources**
- [login route.ts:100-108](file://frontend/src/app/api/auth/login/route.ts#L100-L108)
- [logout route.ts:4-13](file://frontend/src/app/api/auth/logout/route.ts#L4-L13)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)
- [api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

### Input Validation Strategies
- Frontend login route validates presence of identifier and password before calling backend
- Backend relies on Pydantic schemas and SQLAlchemy models for data integrity
- Database constraints enforce valid states and relationships

**Section sources**
- [login route.ts:17-35](file://frontend/src/app/api/auth/login/route.ts#L17-L35)
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)

### Security Headers and CORS Configuration
- CORS allows specific origin(s) and credentials for browser requests
- Authentication dependency sets WWW-Authenticate header on 401 responses
- Global exception handlers standardize error responses

**Section sources**
- [main.py:17-23](file://backend/app/main.py#L17-L23)
- [dependencies.py:28-33](file://backend/app/api/dependencies.py#L28-L33)
- [main.py:29-58](file://backend/app/main.py#L29-L58)

### Encryption Approaches
- In transit:
  - HTTPS should be enforced at the reverse proxy or load balancer to protect cookies and tokens
- At rest:
  - Database passwords are managed via environment variables and secret fields
  - Password hashes use Argon2
  - Sensitive JSONB fields can be encrypted at the application layer if needed

**Section sources**
- [config.py:23-35](file://backend/app/core/config.py#L23-L35)
- [security.py:26-36](file://backend/app/core/security.py#L26-L36)

## Dependency Analysis
The following diagram shows how authentication and authorization components depend on each other:

```mermaid
graph LR
A["Frontend Login Route"] --> B["Backend Main (FastAPI)"]
B --> C["Dependencies: get_current_user"]
C --> D["Core: decode_access_token"]
D --> E["Config: secret_key, jwt_algorithm"]
C --> F["Models: User, Role, Account"]
A --> G["Frontend: ProtectedRoute, Auth Store"]
```

**Diagram sources**
- [main.py:17-26](file://backend/app/main.py#L17-L26)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:70-84](file://backend/app/core/security.py#L70-L84)
- [config.py:23-28](file://backend/app/core/config.py#L23-L28)
- [entities.py:35-61](file://backend/app/models/entities.py#L35-L61)
- [ProtectedRoute.tsx:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)

**Section sources**
- [main.py:17-26](file://backend/app/main.py#L17-L26)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:70-84](file://backend/app/core/security.py#L70-L84)
- [config.py:23-28](file://backend/app/core/config.py#L23-L28)
- [entities.py:35-61](file://backend/app/models/entities.py#L35-L61)
- [ProtectedRoute.tsx:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)
- [useAuthStore.ts:19-46](file://frontend/src/stores/useAuthStore.ts#L19-L46)

## Performance Considerations
- Token decoding is lightweight but should be cached where appropriate to reduce repeated cryptographic operations
- Database lookups for user resolution should leverage indexes on user identifiers and roles
- Avoid excessive client-side token parsing; rely on backend validation for authoritative decisions
- Keep CORS allow lists minimal to reduce overhead and risk

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing or invalid Bearer token:
  - Ensure the frontend includes the Authorization header with a valid token
  - Check that the httpOnly cookie is set after login
- Expired token:
  - Re-authenticate to obtain a new token
  - Review token expiration settings and ensure they align with client behavior
- Invalid claims:
  - Verify that the token contains required claims (sub, exp, iat, username, role)
  - Confirm role mapping between backend and frontend
- CORS errors:
  - Ensure the frontend origin is allowed in CORS configuration
  - Verify credentials are enabled for cross-origin requests
- Database unavailability:
  - Global handler returns 503; check database connectivity and health endpoints

**Section sources**
- [dependencies.py:28-52](file://backend/app/api/dependencies.py#L28-L52)
- [security.py:70-84](file://backend/app/core/security.py#L70-L84)
- [main.py:53-58](file://backend/app/main.py#L53-L58)
- [main.py:17-23](file://backend/app/main.py#L17-L23)

## Compliance and Healthcare Data Protection
- HIPAA considerations:
  - Enforce HTTPS in production to protect PHI in transit
  - Restrict CORS to trusted origins and enable credentials only when necessary
  - Use strong password hashing (Argon2) and secure secret management
  - Implement audit logging for sensitive actions and maintain access controls
  - Limit data exposure by validating and sanitizing inputs
  - Ensure least privilege access through RBAC and strict route guards
- Data at rest:
  - Protect database credentials via environment variables and secret fields
  - Consider encrypting sensitive JSONB fields at the application layer if required by policy
- Operational practices:
  - Rotate secrets regularly and manage them securely
  - Monitor authentication failures and unauthorized access attempts
  - Perform regular security reviews and penetration testing

[No sources needed since this section summarizes compliance guidance]

## Conclusion
The system implements a robust multi-layered security model using JWT-based authentication, RBAC, secure session cookies, and server-side token validation. Frontend guards complement backend protections to ensure both UI and API security. While refresh tokens are not currently implemented, the design supports future enhancements. Adhering to the recommended operational practices will help maintain a strong security posture and meet healthcare compliance requirements.

[No sources needed since this section summarizes without analyzing specific files]