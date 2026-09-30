# Authentication and Security

<cite>
**Referenced Files in This Document**
- [security.py](file://backend/app/core/security.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [routes.py](file://backend/app/api/routes.py)
- [config.py](file://backend/app/core/config.py)
- [entities.py](file://backend/app/models/entities.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [main.py](file://backend/app/main.py)
- [requirements.txt](file://backend/requirements.txt)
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

## Introduction
This document explains the authentication and security mechanisms implemented in the backend API for the AI-Powered Emergency Triage system. It covers JWT token generation and validation, password hashing with Argon2, protected endpoints via FastAPI dependencies, RBAC through role claims, secure session management patterns, CSRF considerations, request validation and sanitization, audit logging for security events, and compliance-oriented practices for healthcare data.

## Project Structure
The security implementation spans several modules:
- Core security utilities for password hashing and JWT operations
- FastAPI dependencies that enforce authentication on routes
- API routes that expose login and protected resources
- Configuration for secrets and token settings
- Data models including roles, users, accounts, and audit events
- Repository layer that performs authentication and records audit events
- Application bootstrap with CORS middleware and exception handling

```mermaid
graph TB
Client["Client"] --> Main["FastAPI App<br/>CORS + Routers"]
Main --> Routes["API Routes<br/>/api/v1/*"]
Routes --> Deps["Dependencies<br/>get_current_user()"]
Deps --> Sec["Security Utils<br/>decode_access_token()"]
Sec --> Cfg["Settings<br/>secret_key, jwt_algorithm"]
Deps --> Repo["EmergencyRepository<br/>authenticate(), get_authenticated_user()"]
Repo --> DB["PostgreSQL<br/>users, accounts, roles, audit_events"]
```

**Diagram sources**
- [main.py:17-26](file://backend/app/main.py#L17-L26)
- [routes.py:45-99](file://backend/app/api/routes.py#L45-L99)
- [dependencies.py:21-64](file://backend/app/api/dependencies.py#L21-L64)
- [security.py:39-84](file://backend/app/core/security.py#L39-L84)
- [config.py:15-28](file://backend/app/core/config.py#L15-L28)
- [emergency.py:107-155](file://backend/app/repositories/emergency.py#L107-L155)

**Section sources**
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [routes.py:1-334](file://backend/app/api/routes.py#L1-L334)
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)
- [config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [entities.py:35-62](file://backend/app/models/entities.py#L35-L62)
- [emergency.py:1-155](file://backend/app/repositories/emergency.py#L1-L155)

## Core Components
- Password hashing and verification using Argon2
- JWT access token creation and decoding with HS256
- Bearer token authentication dependency for protected routes
- Role-based access control via role claim in JWT and repository-enforced user state
- Audit logging for authentication and account lifecycle events
- Secure configuration for secrets and token parameters

Key responsibilities:
- security.py: Argon2 hashing, JWT encode/decode, secret retrieval, error types
- dependencies.py: HTTP Bearer extraction, token decoding, user resolution, provisioning key header check
- routes.py: Login endpoint issuing tokens, protected resource endpoints under a shared dependency
- config.py: Secret key, token lifetime, algorithm, database URL builder
- entities.py: Roles, Users, Accounts, AuditEvents schema
- emergency.py: Account creation with hashed passwords, authentication flow, audit event recording

**Section sources**
- [security.py:15-84](file://backend/app/core/security.py#L15-L84)
- [dependencies.py:21-83](file://backend/app/api/dependencies.py#L21-L83)
- [routes.py:49-99](file://backend/app/api/routes.py#L49-L99)
- [config.py:15-28](file://backend/app/core/config.py#L15-L28)
- [entities.py:35-62](file://backend/app/models/entities.py#L35-L62)
- [emergency.py:107-155](file://backend/app/repositories/emergency.py#L107-L155)

## Architecture Overview
The authentication flow uses JWTs issued after successful login. Protected endpoints require a valid Bearer token validated by a FastAPI dependency. The repository enforces user status and role consistency between token claims and stored data. Audit events are recorded for sensitive actions such as account creation and login.

```mermaid
sequenceDiagram
participant C as "Client"
participant A as "FastAPI App"
participant R as "Routes (/api/v1)"
participant D as "Dependencies (get_current_user)"
participant S as "Security (JWT)"
participant E as "Repository"
participant DB as "Database"
C->>A : POST /api/v1/auth/login {username/email, password}
A->>R : Route handler login()
R->>E : authenticate(identifier, password)
E->>DB : Lookup Account/User/Role
DB-->>E : Row or None
E->>S : verify_password()
S-->>E : bool
alt Success
E->>DB : Update last_login_at, record audit
E-->>R : AuthenticatedUser dict
R->>S : create_access_token(user_id, username, role, display_name)
S-->>R : token, expires_in
R-->>C : 200 {access_token, expires_in, user}
else Failure
R-->>C : 401 Unauthorized
end
Note over C,A : Subsequent requests to protected routes include Authorization : Bearer <token>
C->>A : GET /api/v1/patients (Bearer token)
A->>D : get_current_user()
D->>S : decode_access_token(token)
S-->>D : claims
D->>E : get_authenticated_user(user_id)
E-->>D : User row
D-->>A : AuthenticatedUser
A-->>C : 200 Resource
```

**Diagram sources**
- [routes.py:62-99](file://backend/app/api/routes.py#L62-L99)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [emergency.py:132-155](file://backend/app/repositories/emergency.py#L132-L155)

## Detailed Component Analysis

### JWT Token Lifecycle
- Creation: Access tokens are created with subject (user ID), username, role, display name, issued-at, and expiration time derived from configured minutes.
- Validation: Decoding requires specific claims and verifies signature and expiry against the configured algorithm and secret. Missing or invalid claims raise a dedicated error.
- Rotation strategy: Tokens are short-lived; clients should re-authenticate or implement refresh logic externally if needed. No explicit refresh endpoint is present in this codebase.

```mermaid
flowchart TD
Start(["create_access_token"]) --> BuildPayload["Build payload<br/>sub, username, role, display_name, iat, exp"]
BuildPayload --> GetSecret["Get secret from settings"]
GetSecret --> Encode["Encode with HS256"]
Encode --> Return["Return (token, expires_in)"]
```

**Diagram sources**
- [security.py:46-67](file://backend/app/core/security.py#L46-L67)
- [config.py:23-28](file://backend/app/core/config.py#L23-L28)

**Section sources**
- [security.py:39-84](file://backend/app/core/security.py#L39-L84)
- [config.py:23-28](file://backend/app/core/config.py#L23-L28)

### Password Hashing and Verification
- Uses Argon2 via argon2-cffi for secure hashing and verification.
- Hashes are generated during account creation and verified during login.
- Invalid hashes or mismatches return False without leaking information.

```mermaid
flowchart TD
Create(["Account creation"]) --> Hash["hash_password(password)"]
Hash --> Persist["Store password_hash in accounts"]
Login(["Login attempt"]) --> Verify["verify_password(input, stored_hash)"]
Verify --> |True| Allow["Allow authentication"]
Verify --> |False| Deny["Deny authentication"]
```

**Diagram sources**
- [emergency.py:107-130](file://backend/app/repositories/emergency.py#L107-L130)
- [security.py:26-36](file://backend/app/core/security.py#L26-L36)

**Section sources**
- [security.py:26-36](file://backend/app/core/security.py#L26-L36)
- [emergency.py:107-130](file://backend/app/repositories/emergency.py#L107-L130)

### Protected Endpoints and Dependency Injection
- All protected routes are grouped under a router that applies get_current_user as a dependency.
- get_current_user extracts the Bearer token, decodes it, resolves the user from the repository, and validates that token claims match the stored account/user state.
- Missing or invalid tokens result in 401 responses with WWW-Authenticate: Bearer.

```mermaid
sequenceDiagram
participant C as "Client"
participant P as "Protected Route"
participant D as "get_current_user"
participant S as "decode_access_token"
participant R as "Repository"
C->>P : Request with Authorization : Bearer <token>
P->>D : Invoke dependency
D->>S : Decode token
S-->>D : Claims
D->>R : get_authenticated_user(user_id)
R-->>D : User row
D->>D : Validate username/role match
D-->>P : AuthenticatedUser
P-->>C : 200 Response
```

**Diagram sources**
- [routes.py:45-102](file://backend/app/api/routes.py#L45-L102)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)

**Section sources**
- [routes.py:45-102](file://backend/app/api/routes.py#L45-L102)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)

### Role-Based Access Control (RBAC)
- Roles are modeled as a separate table linked to users.
- On login, the role code is included in the JWT claims.
- The current dependency ensures the token’s role matches the stored user role before granting access.
- Fine-grained authorization per endpoint can be added by checking the role claim within handlers or custom dependencies.

```mermaid
classDiagram
class Role {
+int role_id
+string code
+string name
}
class User {
+UUID user_id
+int role_id
+string display_name
+string status
}
class Account {
+UUID account_id
+UUID user_id
+string username
+string password_hash
+string status
}
Role <|-- User : "role_id FK"
User <|-- Account : "user_id FK"
```

**Diagram sources**
- [entities.py:35-62](file://backend/app/models/entities.py#L35-L62)

**Section sources**
- [entities.py:35-62](file://backend/app/models/entities.py#L35-L62)
- [dependencies.py:54-64](file://backend/app/api/dependencies.py#L54-L64)

### Secure Session Management and CSRF
- State is managed via signed JWTs; no server-side sessions are used.
- Cookies are not set by the backend; clients must send Authorization headers.
- CSRF protection is not required for stateless bearer-token APIs when credentials are not sent automatically by browsers. If cookies were used, CSRF tokens would be necessary.

[No sources needed since this section provides general guidance]

### Input Validation and Output Encoding
- Pydantic models validate all inputs (e.g., LoginRequest, vital signs ranges).
- Responses are serialized according to response models, ensuring consistent output shapes.
- Query parameters are constrained (e.g., limit/offset bounds).

**Section sources**
- [schemas/emergency.py:47-80](file://backend/app/schemas/emergency.py#L47-L80)
- [routes.py:113-119](file://backend/app/api/routes.py#L113-L119)

### Audit Logging for Security Events
- The repository records audit events for account creation, login, and other critical operations.
- AuditEvent includes actor, action, entity type/id, visit context, and before/after states where applicable.

```mermaid
flowchart TD
Action["Sensitive Operation"] --> Record["_audit(action, entity_type, entity_id, actor_id, visit_id, before_state, after_state)"]
Record --> Add["Add AuditEvent to session"]
Add --> Commit["_commit()"]
```

**Diagram sources**
- [emergency.py:84-105](file://backend/app/repositories/emergency.py#L84-L105)
- [entities.py:263-274](file://backend/app/models/entities.py#L263-L274)

**Section sources**
- [emergency.py:84-105](file://backend/app/repositories/emergency.py#L84-L105)
- [entities.py:263-274](file://backend/app/models/entities.py#L263-L274)

### Compliance Considerations for Healthcare Data
- Secrets and passwords are handled securely:
  - Secret key loaded from environment via pydantic-settings.
  - Passwords hashed with Argon2; never logged or persisted in plaintext.
- Audit trails capture sensitive actions for accountability.
- De-identification flag exists on patient model to support privacy controls.
- Database schema isolates operational tables under a dedicated schema.

**Section sources**
- [config.py:15-28](file://backend/app/core/config.py#L15-L28)
- [security.py:26-36](file://backend/app/core/security.py#L26-L36)
- [entities.py:64-74](file://backend/app/models/entities.py#L64-L74)
- [entities.py:263-274](file://backend/app/models/entities.py#L263-L274)

## Dependency Analysis
External dependencies relevant to security:
- PyJWT for JWT encoding/decoding
- argon2-cffi for password hashing
- FastAPI and Pydantic for request/response validation and routing
- SQLAlchemy and psycopg for database interactions

```mermaid
graph LR
PyJWT["PyJWT"] --> Security["security.py"]
Argon2["argon2-cffi"] --> Security
FastAPI["FastAPI"] --> Routes["routes.py"]
FastAPI --> Deps["dependencies.py"]
Pydantic["Pydantic"] --> Schemas["schemas/emergency.py"]
SQLAlchemy["SQLAlchemy"] --> Repo["repositories/emergency.py"]
```

**Diagram sources**
- [requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [security.py:7-12](file://backend/app/core/security.py#L7-L12)
- [routes.py:1-10](file://backend/app/api/routes.py#L1-L10)
- [dependencies.py:1-18](file://backend/app/api/dependencies.py#L1-L18)
- [emergency.py:1-31](file://backend/app/repositories/emergency.py#L1-L31)

**Section sources**
- [requirements.txt:1-13](file://backend/requirements.txt#L1-L13)

## Performance Considerations
- JWT decode is lightweight; ensure secret configuration is correct to avoid repeated failures.
- Argon2 hashing is intentionally CPU-intensive; consider rate limiting login attempts to mitigate brute-force attacks.
- Use short-lived access tokens to reduce exposure window.
- Avoid logging sensitive payloads; rely on structured audit events for observability.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing or malformed Authorization header: Ensure requests include Authorization: Bearer <token>.
- Expired or tampered tokens: Re-authenticate to obtain a new token; do not reuse expired tokens.
- Service unavailable due to missing secret: Configure SECRET_KEY and JWT_ALGORITHM in environment settings.
- Provisioning endpoint blocked: Provide X-Provisioning-Key header matching the configured secret.

Relevant behaviors:
- 401 Unauthorized with WWW-Authenticate: Bearer for invalid or missing tokens
- 503 Service Unavailable when JWT configuration is missing
- 403 Forbidden for invalid provisioning keys

**Section sources**
- [dependencies.py:28-33](file://backend/app/api/dependencies.py#L28-L33)
- [dependencies.py:67-83](file://backend/app/api/dependencies.py#L67-L83)
- [routes.py:62-99](file://backend/app/api/routes.py#L62-L99)
- [test_authentication.py:63-100](file://backend/tests/test_authentication.py#L63-L100)
- [test_authentication.py:152-181](file://backend/tests/test_authentication.py#L152-L181)

## Conclusion
The backend implements robust authentication and security using JWTs and Argon2, enforced through FastAPI dependencies and validated by Pydantic schemas. RBAC is supported via role claims and repository checks, while comprehensive audit logging supports accountability and compliance. For production deployments, ensure strong secrets, short token lifetimes, rate limiting on authentication endpoints, and continuous monitoring of audit logs.