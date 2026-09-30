# FastAPI Application Structure

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [routes.py](file://backend/app/api/routes.py)
- [health.py](file://backend/app/api/health.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [config.py](file://backend/app/core/config.py)
- [database.py](file://backend/app/core/database.py)
- [security.py](file://backend/app/core/security.py)
- [v1/__init__.py](file://backend/app/api/v1/__init__.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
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
This document explains the FastAPI application structure and configuration for the AI-Powered Emergency Triage API. It covers application initialization, middleware setup, CORS configuration, route registration under v1 versioning, configuration management with Pydantic settings, environment variable handling, dependency injection, health checks, and error handling. It also provides guidance on extending the app with new middleware, configuring settings, and adding endpoints.

## Project Structure
The backend is organized into clear layers:
- Application entrypoint and global configuration (main.py)
- API layer with versioned routers (api/routes.py, api/v1/)
- Core services for configuration, database, and security (core/*)
- Health probes (api/health.py)
- Shared dependencies for authentication and repository access (api/dependencies.py)

```mermaid
graph TB
A["FastAPI App<br/>main.py"] --> B["CORS Middleware<br/>main.py"]
A --> C["Health Router<br/>api/health.py"]
A --> D["V1 Router<br/>api/routes.py"]
D --> E["Protected Endpoints<br/>api/routes.py"]
E --> F["Auth Dependency<br/>api/dependencies.py"]
F --> G["JWT Security<br/>core/security.py"]
E --> H["Repository Dependency<br/>api/dependencies.py"]
H --> I["DB Session<br/>core/database.py"]
I --> J["PostgreSQL<br/>via SQLAlchemy"]
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [dependencies.py:24-64](file://backend/app/api/dependencies.py#L24-L64)
- [security.py:39-84](file://backend/app/core/security.py#L39-L84)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)

## Core Components
- Application instance and global middleware: The FastAPI app is created with title, version, and description. CORS middleware is added to allow cross-origin requests from the frontend origin. Routes are included for health checks and the v1 API.
- Versioned routing: The operational API is exposed under /api/v1 via a router that includes both public and protected endpoints.
- Configuration: Centralized settings using Pydantic BaseSettings with environment file support and safe URL construction for PostgreSQL.
- Database: Engine and session factory configured with connection pooling and schema search path; request-scoped session generator ensures proper lifecycle.
- Security: Password hashing and JWT token creation/decoding with configurable algorithm and expiration.
- Dependencies: Shared FastAPI dependencies for current user extraction and repository instantiation.
- Health checks: Simple status and database connectivity checks with schema validation.

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)
- [dependencies.py:24-83](file://backend/app/api/dependencies.py#L24-L83)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)

## Architecture Overview
The request flow starts at the FastAPI app, passes through CORS middleware, then routes to either health or versioned API endpoints. Protected endpoints enforce authentication via Bearer tokens and role-based checks. Data operations go through repositories backed by SQLAlchemy sessions connected to PostgreSQL.

```mermaid
sequenceDiagram
participant Client as "Client"
participant App as "FastAPI App<br/>main.py"
participant Router as "V1 Router<br/>api/routes.py"
participant Deps as "Dependencies<br/>api/dependencies.py"
participant Sec as "Security<br/>core/security.py"
participant Repo as "Repository"
participant DB as "SQLAlchemy Session<br/>core/database.py"
participant PG as "PostgreSQL"
Client->>App : HTTP Request
App->>App : CORS Middleware
App->>Router : Route to /api/v1/...
alt Public endpoint
Router-->>Client : Response
else Protected endpoint
Router->>Deps : get_current_user()
Deps->>Sec : decode_access_token()
Sec-->>Deps : Claims
Deps->>Repo : get_authenticated_user()
Repo->>DB : Query
DB->>PG : SQL
PG-->>DB : Result
DB-->>Repo : User data
Repo-->>Deps : AuthenticatedUser
Deps-->>Router : Current user
Router->>Repo : Business operation
Repo->>DB : Persist/Read
DB->>PG : SQL
PG-->>DB : Result
DB-->>Repo : Data
Repo-->>Router : Domain object
Router-->>Client : JSON Response
end
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)

## Detailed Component Analysis

### Application Initialization and Global Setup
- Creates the FastAPI app with metadata.
- Adds CORS middleware allowing credentials and all methods/headers from the specified origin.
- Includes health and v1 routers.
- Registers exception handlers for domain errors and database errors to return consistent JSON responses.
- Provides a root endpoint returning API info and docs link.

```mermaid
flowchart TD
Start(["App startup"]) --> CreateApp["Create FastAPI app"]
CreateApp --> AddCORS["Add CORSMiddleware"]
AddCORS --> IncludeRouters["Include health and v1 routers"]
IncludeRouters --> RegisterHandlers["Register exception handlers"]
RegisterHandlers --> RootEndpoint["Define root endpoint"]
RootEndpoint --> Ready(["Ready to serve"])
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [main.py:29-63](file://backend/app/main.py#L29-L63)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [main.py:29-63](file://backend/app/main.py#L29-L63)

### API Routing Structure and v1 Versioning
- The operational API is mounted under /api/v1 via a router.
- Public endpoints include account provisioning and login.
- Protected endpoints require a valid Bearer token and operate on patients, visits, triage assessments, queue, beds, alerts, and notifications.
- A separate protected router groups endpoints requiring authentication.
- The v1 package exposes the router for inclusion by the main app.

```mermaid
graph LR
V1["v1 package<br/>api/v1/__init__.py"] --> R["Router '/api/v1'<br/>api/routes.py"]
R --> P["Public endpoints<br/>accounts, auth/login"]
R --> PR["Protected endpoints<br/>patients, visits, queue, beds, etc."]
```

**Diagram sources**
- [v1/__init__.py:9-11](file://backend/app/api/v1/__init__.py#L9-L11)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)

**Section sources**
- [routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [v1/__init__.py:1-11](file://backend/app/api/v1/__init__.py#L1-L11)

### Configuration Management with Pydantic Settings
- Centralized settings class with defaults and environment file loading from repository root and backend directory.
- Sensitive values use SecretStr; validation aliases map environment variables to fields.
- Builds a safe SQLAlchemy URL without interpolating secrets directly.
- Cached singleton via lru_cache for efficient access across the app.

```mermaid
classDiagram
class Settings {
+string app_name
+string app_env
+bool debug
+SecretStr secret_key
+int access_token_expire_minutes
+Literal jwt_algorithm
+string postgres_host
+int postgres_port
+string postgres_db
+string postgres_user
+SecretStr postgres_password
+Literal postgres_schema
+string ai_model_path
+sqlalchemy.URL sqlalchemy_database_url()
}
```

**Diagram sources**
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)

**Section sources**
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)

### Database Layer and Session Lifecycle
- Engine created with pool_pre_ping and pool_recycle for robust connections.
- Search path set to the configured schema plus public fallback.
- Session factory configured without autoflush and without expiring on commit.
- Request-scoped session generator yields a session per request and ensures rollback on exceptions and closure in finally block.

```mermaid
sequenceDiagram
participant EP as "Endpoint"
participant Dep as "get_db()"
participant Sess as "SessionLocal"
participant DB as "PostgreSQL"
EP->>Dep : Depends(get_db)
Dep->>Sess : create session
EP->>DB : Execute queries
DB-->>EP : Results
EP-->>Dep : Return
Dep->>Sess : close session
```

**Diagram sources**
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)

**Section sources**
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)

### Authentication and Authorization
- Login endpoint authenticates users and issues JWT access tokens with configurable algorithm and expiry.
- Protected endpoints rely on a Bearer scheme dependency that decodes tokens, validates required claims, and resolves the authenticated user from the repository.
- Role-based protection can be applied via additional dependencies where needed.
- Errors during JWT configuration or token validation translate to appropriate HTTP statuses.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Login as "/auth/login"
participant Sec as "create_access_token/decode"
participant Dep as "get_current_user"
participant Repo as "Repository"
Client->>Login : POST /api/v1/auth/login
Login->>Repo : authenticate(identifier,password)
Repo-->>Login : user data
Login->>Sec : create_access_token(user)
Sec-->>Login : token, expires_in
Login-->>Client : LoginResponse
Client->>Dep : GET /api/v1/protected (Bearer)
Dep->>Sec : decode_access_token(token)
Sec-->>Dep : claims
Dep->>Repo : get_authenticated_user(sub)
Repo-->>Dep : user
Dep-->>Client : AuthenticatedUser
```

**Diagram sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)

**Section sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)

### Health Checks
- Basic health probe returns a simple status.
- Database health probe executes a query to verify connectivity and validates the active schema against configured settings.

```mermaid
flowchart TD
Start(["/health"]) --> Ok["Return status ok"]
Start2(["/health/database"]) --> TryQuery["Execute SELECT current_*"]
TryQuery --> Success{"Success?"}
Success -- No --> Error503["Raise 503 Service Unavailable"]
Success -- Yes --> CheckSchema{"Schema matches config?"}
CheckSchema -- No --> Error503
CheckSchema -- Yes --> Info["Return db, schema, version"]
```

**Diagram sources**
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)

**Section sources**
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)

### Exception Handling and Error Responses
- Custom domain exceptions (resource not found, conflict, invalid state) are mapped to 404/409 responses with structured detail.
- Database-level SQLAlchemy errors are caught and returned as 503 with a user-friendly message.
- Authentication-related errors raise 401 or 503 depending on configuration or token validity.

```mermaid
flowchart TD
Exc["Exception raised"] --> Type{"Type?"}
Type -- ResourceNotFoundError --> N404["404 Not Found"]
Type -- ConflictError --> C409["409 Conflict"]
Type -- InvalidStateError --> I409["409 Conflict"]
Type -- SQLAlchemyError --> D503["503 Service Unavailable"]
Type -- Other --> Default["Default handler"]
```

**Diagram sources**
- [main.py:29-58](file://backend/app/main.py#L29-L58)

**Section sources**
- [main.py:29-58](file://backend/app/main.py#L29-L58)

### Encounters Endpoint Example (v1)
- Demonstrates a feature-specific router under v1 with role-based access control and service-layer invocation.
- Shows how endpoints integrate with database sessions and services.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Enc as "Encounters Router"
participant Auth as "Role Guard"
participant Svc as "EncounterService"
participant DB as "Session"
Client->>Enc : POST /api/v1/encounters
Enc->>Auth : require_roles("nurse","admin")
Auth-->>Enc : Authorized
Enc->>Svc : create_patient_encounter(db, payload, nurse_id)
Svc->>DB : Persist encounter
DB-->>Svc : Created record
Svc-->>Enc : EncounterResponse
Enc-->>Client : 201 Created
```

**Diagram sources**
- [encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)

**Section sources**
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)

## Dependency Analysis
- main.py depends on health and v1 routers and registers exception handlers.
- routes.py depends on shared dependencies for authentication and repository access.
- dependencies.py depends on core security and database modules.
- security.py depends on configuration for JWT settings.
- database.py depends on configuration for engine and session parameters.

```mermaid
graph TB
M["main.py"] --> H["api/health.py"]
M --> R["api/routes.py"]
R --> D["api/dependencies.py"]
D --> S["core/security.py"]
D --> DB["core/database.py"]
S --> C["core/config.py"]
DB --> C
```

**Diagram sources**
- [main.py:8-26](file://backend/app/main.py#L8-L26)
- [routes.py:7-46](file://backend/app/api/routes.py#L7-L46)
- [dependencies.py:10-17](file://backend/app/api/dependencies.py#L10-L17)
- [security.py:12-13](file://backend/app/core/security.py#L12-L13)
- [database.py:12-22](file://backend/app/core/database.py#L12-L22)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)

**Section sources**
- [main.py:8-26](file://backend/app/main.py#L8-L26)
- [routes.py:7-46](file://backend/app/api/routes.py#L7-L46)
- [dependencies.py:10-17](file://backend/app/api/dependencies.py#L10-L17)
- [security.py:12-13](file://backend/app/core/security.py#L12-L13)
- [database.py:12-22](file://backend/app/core/database.py#L12-L22)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)

## Performance Considerations
- Use connection pooling with pre-ping and recycle to maintain healthy DB connections.
- Cache settings with lru_cache to avoid repeated environment parsing.
- Keep request payloads minimal and leverage response models for serialization efficiency.
- Apply pagination and limits on list endpoints to prevent large result sets.
- Avoid heavy computation inside request handlers; delegate to services and consider background tasks if needed.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- 404 Not Found: Indicates a missing resource; check identifiers and existence in the repository layer.
- 409 Conflict: Indicates state conflicts or invalid transitions; validate business rules before updates.
- 503 Service Unavailable: May indicate JWT misconfiguration or database unavailability; verify secret key and database connectivity.
- 401 Unauthorized: Missing or invalid Bearer token; ensure correct header and token validity.
- Schema mismatch: Database health check may fail if connected to an unexpected schema; confirm schema configuration.

**Section sources**
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [dependencies.py:28-64](file://backend/app/api/dependencies.py#L28-L64)
- [security.py:39-84](file://backend/app/core/security.py#L39-L84)

## Conclusion
The FastAPI application is structured around a clean separation of concerns: configuration, database, security, and API routing. Versioned APIs under /api/v1 provide a stable contract, while centralized settings and dependency injection simplify maintenance. Robust error handling and health checks support reliable operations. Extending the app involves adding routers, dependencies, and services following established patterns.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### How to Add New Middleware
- Import your middleware function.
- Register it with app.add_middleware before including routers.
- Ensure it handles request/response processing and logging as needed.

**Section sources**
- [main.py:17-23](file://backend/app/main.py#L17-L23)

### How to Configure Application Settings
- Define or update fields in the Settings class.
- Provide values via environment variables or .env files located at the repository root or backend directory.
- Access settings via the cached singleton.

**Section sources**
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)

### How to Extend the FastAPI App Instance
- Add new routers under api/v1 or create new versioned packages.
- Include protected or public endpoints as needed.
- Use shared dependencies for authentication and repository access.

**Section sources**
- [routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [v1/__init__.py:9-11](file://backend/app/api/v1/__init__.py#L9-L11)