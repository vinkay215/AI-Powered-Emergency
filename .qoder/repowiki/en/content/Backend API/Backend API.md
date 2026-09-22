# Backend API

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [routes.py](file://backend/app/api/routes.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [config.py](file://backend/app/core/config.py)
- [database.py](file://backend/app/core/database.py)
- [security.py](file://backend/app/core/security.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [health.py](file://backend/app/api/health.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [entities.py](file://backend/app/models/entities.py)
- [emergency_schemas.py](file://backend/app/schemas/emergency.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [encounter_models.py](file://backend/app/models/encounter.py)
- [encounter_schemas.py](file://backend/app/schemas/encounter.py)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)
10. [Appendices](#appendices)

## Introduction
This document provides comprehensive documentation for the FastAPI backend API that supports emergency department workflows, including patient encounters, triage assessments, AI predictions, queue management, bed assignments, alerts, and notifications. It explains the application structure, API endpoints organization, middleware configuration, error handling patterns, repository pattern implementation, service layer architecture, dependency injection, authentication and authorization with JWT tokens, role-based permissions, API versioning, request/response schemas using Pydantic, validation rules, database integration with SQLAlchemy ORM, connection pooling, transaction management, and guidelines for adding new endpoints, implementing business logic, and testing API functionality.

## Project Structure
The backend is organized into clear layers:
- Application entry point and global configuration (FastAPI app, CORS, routers, exception handlers)
- API layer (versioned routers, shared dependencies, health checks)
- Service layer (transactional business logic)
- Repository layer (data access with domain-safe errors)
- Schemas (Pydantic models for request/response validation)
- Models (SQLAlchemy ORM mappings)
- Core utilities (configuration, security, database sessions)

```mermaid
graph TB
A["FastAPI App<br/>main.py"] --> B["Routers<br/>routes.py, encounters.py"]
B --> C["Dependencies<br/>dependencies.py"]
C --> D["Security<br/>security.py"]
C --> E["Database Session<br/>database.py"]
B --> F["Service Layer<br/>encounter_service.py"]
F --> G["Repository Layer<br/>emergency.py"]
G --> H["ORM Models<br/>entities.py, encounter_models.py"]
A --> I["Health Endpoints<br/>health.py"]
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [encounters.py:14-15](file://backend/app/api/v1/endpoints/encounters.py#L14-L15)
- [dependencies.py:24-25](file://backend/app/api/dependencies.py#L24-L25)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [encounter_service.py:67-76](file://backend/app/services/encounter_service.py#L67-L76)
- [emergency.py:66-83](file://backend/app/repositories/emergency.py#L66-L83)
- [entities.py:31-33](file://backend/app/models/entities.py#L31-L33)
- [encounter_models.py:20-75](file://backend/app/models/encounter.py#L20-L75)
- [health.py:12-17](file://backend/app/api/health.py#L12-L17)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [encounters.py:14-15](file://backend/app/api/v1/endpoints/encounters.py#L14-L15)
- [health.py:12-17](file://backend/app/api/health.py#L12-L17)

## Core Components
- Application bootstrap and middleware:
  - FastAPI app creation, CORS middleware, router inclusion, root endpoint, and global exception handlers for domain and database errors.
- API routing and versioning:
  - Versioned router under /api/v1; protected routes grouped via a router with authentication dependency.
- Authentication and authorization:
  - JWT token creation and decoding, bearer scheme parsing, current user extraction, provisioning key header check, and role-based guards.
- Database integration:
  - Engine creation with connection pooling options, session factory, request-scoped session generator, and schema-aware connection arguments.
- Repository pattern:
  - Centralized data access with domain-safe exceptions, audit logging, and transaction boundaries.
- Service layer:
  - Transactional business logic encapsulated in a service class with explicit commit/rollback and rich queries.
- Schemas and validation:
  - Pydantic models for requests and responses, field constraints, custom validators, and computed properties to enforce business rules.

**Section sources**
- [main.py:11-63](file://backend/app/main.py#L11-L63)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)
- [dependencies.py:24-83](file://backend/app/api/dependencies.py#L24-L83)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [emergency.py:50-83](file://backend/app/repositories/emergency.py#L50-L83)
- [encounter_service.py:67-76](file://backend/app/services/encounter_service.py#L67-L76)
- [emergency_schemas.py:30-81](file://backend/app/schemas/emergency.py#L30-L81)
- [encounter_schemas.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)

## Architecture Overview
The system follows a layered architecture:
- API layer exposes REST endpoints with Pydantic validation and returns typed responses.
- Dependencies provide authentication, authorization, and repository instances.
- Service layer orchestrates transactions and enforces business rules.
- Repository layer abstracts data access and maps domain errors to HTTP semantics.
- ORM models define the database schema and relationships.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "FastAPI Router"
participant Deps as "Dependencies"
participant Sec as "Security"
participant Repo as "EmergencyRepository"
participant DB as "SQLAlchemy Session"
Client->>API : POST /api/v1/auth/login
API->>Repo : authenticate(identifier, password)
Repo->>DB : Query accounts/users/roles
DB-->>Repo : User data or None
Repo-->>API : AuthenticatedUser dict or None
API->>Sec : create_access_token(user_id, username, role, display_name)
Sec-->>API : {access_token, expires_in}
API-->>Client : LoginResponse
```

**Diagram sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [emergency.py:132-155](file://backend/app/repositories/emergency.py#L132-L155)
- [security.py:46-67](file://backend/app/core/security.py#L46-L67)

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Encounters Router"
participant Deps as "get_db, require_roles"
participant Service as "EncounterService"
participant DB as "SQLAlchemy Session"
Client->>API : POST /encounters
API->>Deps : get_db()
API->>Deps : require_roles("nurse","admin")
API->>Service : create_patient_encounter(db, payload, nurse_id)
Service->>DB : Create Patient/Visit/Symptoms/Vitals + AuditLog
DB-->>Service : Committed entities
Service-->>API : EncounterResponse
API-->>Client : 201 Created
```

**Diagram sources**
- [encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [database.py:33-41](file://backend/app/core/database.py#L33-L41)

**Section sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)

## Detailed Component Analysis

### API Endpoints Organization
- Health endpoints:
  - Simple status probe and database connectivity check with schema validation.
- Versioned core endpoints (/api/v1):
  - Accounts, authentication, patients, visits, triage assessments, vital signs, model versions, AI predictions, clinical reviews, queue entries, beds, alerts, notifications.
  - Protected routes are grouped under a router requiring authentication.
- Encounters endpoints (/encounters):
  - Create, read, update patient encounters with role-based access control.

Key behaviors:
- Input validation via Pydantic schemas.
- Role-based guards on sensitive operations.
- Consistent response models for structured outputs.

**Section sources**
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [routes.py:49-333](file://backend/app/api/routes.py#L49-L333)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)

### Middleware Configuration
- CORS middleware configured to allow frontend origin and credentials.
- Global exception handlers map domain and database errors to appropriate HTTP status codes.

Best practices:
- Keep CORS origins minimal and explicit.
- Use global handlers to centralize error formatting.

**Section sources**
- [main.py:17-23](file://backend/app/main.py#L17-L23)
- [main.py:29-58](file://backend/app/main.py#L29-L58)

### Error Handling Patterns
- Domain-specific exceptions:
  - ResourceNotFoundError, ConflictError, InvalidStateError raised by repositories.
- Database errors:
  - SQLAlchemyError mapped to 503 Service Unavailable.
- Authentication errors:
  - Missing or invalid tokens return 401 Unauthorized with WWW-Authenticate header.
  - Security misconfiguration returns 503 Service Unavailable.

Guidelines:
- Prefer domain exceptions in repositories to keep HTTP concerns out of data access.
- Use consistent JSON error payloads with detail messages.

**Section sources**
- [emergency.py:50-83](file://backend/app/repositories/emergency.py#L50-L83)
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [dependencies.py:28-64](file://backend/app/api/dependencies.py#L28-L64)

### Repository Pattern Implementation
- Centralized EmergencyRepository encapsulates all data operations.
- Transaction boundaries:
  - _flush and _commit methods wrap flush/commit with IntegrityError handling and rollback.
- Audit logging:
  - _audit records actor, action, entity type/id, visit context, and before/after states.
- Domain safety:
  - Raises ResourceNotFoundError, ConflictError, InvalidStateError for invalid operations.

Examples:
- Account creation with role lookup, user/account persistence, hashing, and audit.
- Visit and assessment creation with state transitions and readiness flags.
- Bed assignment with locking and state machine enforcement.

**Section sources**
- [emergency.py:66-155](file://backend/app/repositories/emergency.py#L66-L155)
- [emergency.py:157-232](file://backend/app/repositories/emergency.py#L157-L232)
- [emergency.py:240-286](file://backend/app/repositories/emergency.py#L240-L286)
- [emergency.py:306-373](file://backend/app/repositories/emergency.py#L306-L373)
- [emergency.py:375-453](file://backend/app/repositories/emergency.py#L375-L453)
- [emergency.py:464-559](file://backend/app/repositories/emergency.py#L464-L559)
- [emergency.py:561-590](file://backend/app/repositories/emergency.py#L561-L590)

### Service Layer Architecture
- EncounterService encapsulates transactional business logic for encounters.
- Methods:
  - create_patient_encounter: creates or updates patient, encounter, symptoms, vital signs, sets inference readiness, and logs audit.
  - get_encounter_by_id: retrieves encounter with related data.
  - update_encounter: updates fields, appends symptoms, manages vital sign snapshots, and enforces state constraints.
- Data integrity:
  - Uses selectinload for efficient eager loading.
  - Validates completeness of vital signs for inference readiness.

**Section sources**
- [encounter_service.py:67-76](file://backend/app/services/encounter_service.py#L67-L76)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter_service.py:152-160](file://backend/app/services/encounter_service.py#L152-L160)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)

### Dependency Injection Patterns
- Database sessions:
  - get_db yields a scoped SQLAlchemy session per request with automatic close and rollback on exceptions.
- Repository injection:
  - get_repository constructs an EmergencyRepository bound to the current session.
- Authentication:
  - get_current_user parses Bearer token, decodes claims, validates against stored account, and returns AuthenticatedUser.
- Authorization:
  - require_roles ensures the current user has one of the specified roles.
- Provisioning:
  - require_provisioning_key validates a secure header for account provisioning endpoints.

**Section sources**
- [database.py:33-41](file://backend/app/core/database.py#L33-L41)
- [dependencies.py:24-25](file://backend/app/api/dependencies.py#L24-L25)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [dependencies.py:67-83](file://backend/app/api/dependencies.py#L67-L83)

### Authentication and Authorization
- Password hashing and verification:
  - Argon2-based hashing and safe verification without side effects.
- JWT tokens:
  - create_access_token encodes claims with subject, username, role, display name, issued at, and expiration.
  - decode_access_token verifies signature, expiry, and required claims.
- Bearer scheme:
  - HTTPBearer extracts credentials; missing or invalid tokens raise 401 Unauthorized.
- Role-based permissions:
  - require_roles decorator enforces minimum roles for endpoints.

Security best practices:
- Store secret keys securely and validate presence before use.
- Require strong passwords and limit token lifetime.
- Validate roles and usernames consistently across requests.

**Section sources**
- [security.py:26-84](file://backend/app/core/security.py#L26-L84)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)

### API Versioning Strategy
- Versioned router prefix:
  - All core endpoints are under /api/v1 to support future evolution without breaking clients.
- Encounters endpoints:
  - Separate router for encounter workflows, allowing independent versioning if needed.

Recommendations:
- Maintain backward compatibility within major versions.
- Deprecate endpoints gracefully with headers and documentation.

**Section sources**
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [encounters.py:14-15](file://backend/app/api/v1/endpoints/encounters.py#L14-L15)

### Request/Response Schemas and Validation
- Pydantic models define strict contracts:
  - LoginRequest accepts either username or email with mutual exclusion and normalization.
  - VitalSignCreate enforces ranges and blood pressure consistency.
  - TriageAssessmentCreate computes readiness based on vital signs completeness.
  - ClinicalReviewCreate validates override reasons and decision constraints.
- Response models:
  - Read models extend base schemas with ORM mapping enabled for serialization.

Validation highlights:
- Field-level constraints (min/max, ranges).
- Model-level validators for cross-field rules.
- Enumerated literals for controlled values.

**Section sources**
- [emergency_schemas.py:30-81](file://backend/app/schemas/emergency.py#L30-L81)
- [emergency_schemas.py:141-184](file://backend/app/schemas/emergency.py#L141-L184)
- [emergency_schemas.py:191-233](file://backend/app/schemas/emergency.py#L191-L233)
- [emergency_schemas.py:286-305](file://backend/app/schemas/emergency.py#L286-L305)
- [encounter_schemas.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [encounter_schemas.py:76-124](file://backend/app/schemas/encounter.py#L76-L124)

### Database Integration with SQLAlchemy ORM
- Engine and pooling:
  - create_engine with pool_pre_ping and pool_recycle for robust connections.
  - Connection args set search path and application name.
- Session management:
  - sessionmaker with autoflush disabled and expire_on_commit False for predictable behavior.
  - get_db yields sessions and rolls back on exceptions.
- ORM models:
  - entities.py defines the full ED schema (users, accounts, patients, visits, assessments, vital signs, model versions, predictions, reviews, queues, beds, assignments, alerts, notifications, audits).
  - encounter_models.py defines encounter-centric models used by services.

Transaction management:
- Repositories explicitly manage flush/commit and handle IntegrityError with rollback.
- Services commit after successful operations and log audit events.

**Section sources**
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [entities.py:31-33](file://backend/app/models/entities.py#L31-L33)
- [entities.py:35-274](file://backend/app/models/entities.py#L35-L274)
- [encounter_models.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [emergency.py:70-83](file://backend/app/repositories/emergency.py#L70-L83)

## Dependency Analysis
The following diagram shows how components depend on each other:

```mermaid
graph LR
Main["main.py"] --> Routes["routes.py"]
Main --> Health["health.py"]
Routes --> Deps["dependencies.py"]
Routes --> Schemas["schemas/emergency.py"]
Routes --> Repo["repositories/emergency.py"]
Routes --> Sec["core/security.py"]
Encounters["v1/endpoints/encounters.py"] --> Service["services/encounter_service.py"]
Encounters --> SchemasEnc["schemas/encounter.py"]
Service --> ModelsEnc["models/encounter.py"]
Repo --> ModelsEnt["models/entities.py"]
Deps --> Sec
Deps --> DB["core/database.py"]
DB --> Config["core/config.py"]
```

**Diagram sources**
- [main.py:8-26](file://backend/app/main.py#L8-L26)
- [routes.py:7-42](file://backend/app/api/routes.py#L7-L42)
- [encounters.py:9-12](file://backend/app/api/v1/endpoints/encounters.py#L9-L12)
- [encounter_service.py:13-14](file://backend/app/services/encounter_service.py#L13-L14)
- [emergency.py:12-47](file://backend/app/repositories/emergency.py#L12-L47)
- [dependencies.py:10-18](file://backend/app/api/dependencies.py#L10-L18)
- [database.py:8-16](file://backend/app/core/database.py#L8-L16)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)

**Section sources**
- [main.py:8-26](file://backend/app/main.py#L8-L26)
- [routes.py:7-42](file://backend/app/api/routes.py#L7-L42)
- [encounters.py:9-12](file://backend/app/api/v1/endpoints/encounters.py#L9-L12)
- [encounter_service.py:13-14](file://backend/app/services/encounter_service.py#L13-L14)
- [emergency.py:12-47](file://backend/app/repositories/emergency.py#L12-L47)
- [dependencies.py:10-18](file://backend/app/api/dependencies.py#L10-L18)
- [database.py:8-16](file://backend/app/core/database.py#L8-L16)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)

## Performance Considerations
- Connection pooling:
  - Use pool_pre_ping and pool_recycle to maintain healthy connections and avoid stale handles.
- Query efficiency:
  - Use selectinload in services to eagerly load related entities and reduce N+1 queries.
- Pagination:
  - Enforce limit and offset parameters for list endpoints to prevent large result sets.
- Locking:
  - Use row-level locking (with_for_update) for critical resources like beds to avoid race conditions.
- Validation:
  - Leverage Pydantic validators to fail fast on invalid inputs and reduce downstream processing.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures:
  - Ensure SECRET_KEY is configured; otherwise, JWT operations return 503 Service Unavailable.
  - Verify Bearer token presence and validity; invalid/expired tokens return 401 Unauthorized.
- Database connectivity:
  - Health endpoint checks schema and version; unexpected schema returns 503 Service Unavailable.
  - Global handler maps SQLAlchemyError to 503 Service Unavailable.
- Domain conflicts:
  - IntegrityError in repositories raises ConflictError; ensure unique constraints and state transitions are respected.
- State violations:
  - InvalidStateError indicates illegal transitions (e.g., bed not available, review constraints).

Debugging tips:
- Inspect error detail messages from global handlers.
- Check audit logs for actor actions and entity changes.
- Use health endpoints to verify environment configuration.

**Section sources**
- [security.py:39-43](file://backend/app/core/security.py#L39-L43)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [emergency.py:70-83](file://backend/app/repositories/emergency.py#L70-L83)

## Conclusion
The FastAPI backend implements a clean, layered architecture with robust authentication, authorization, validation, and transaction management. The repository pattern isolates data access and enforces domain safety, while the service layer encapsulates complex business logic. Pydantic schemas ensure reliable request/response contracts, and SQLAlchemy ORM integrates efficiently with PostgreSQL. Following the provided guidelines will help you add new endpoints, implement business logic, and test functionality effectively.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Guidelines for Adding New Endpoints
- Define Pydantic schemas for input and output in the appropriate schemas module.
- Add route definitions in the versioned router or a dedicated sub-router.
- Use dependencies for authentication, authorization, and repository injection.
- Implement business logic in the service layer when multiple steps or validations are required.
- Persist changes via the repository with proper audit logging and transaction boundaries.
- Return typed response models and handle domain errors consistently.

**Section sources**
- [routes.py:49-333](file://backend/app/api/routes.py#L49-L333)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [emergency.py:66-83](file://backend/app/repositories/emergency.py#L66-L83)
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)

### Guidelines for Implementing Business Logic
- Encapsulate multi-step operations in service methods.
- Use selectinload to optimize queries involving related entities.
- Enforce state machines and constraints in both service and repository layers.
- Log audit events for visibility and compliance.
- Commit transactions only after all operations succeed; roll back on errors.

**Section sources**
- [encounter_service.py:67-76](file://backend/app/services/encounter_service.py#L67-L76)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [emergency.py:70-83](file://backend/app/repositories/emergency.py#L70-L83)

### Guidelines for Testing API Functionality
- Test authentication flows:
  - Verify login returns tokens and protected endpoints reject unauthenticated requests.
- Test validation:
  - Submit invalid payloads to ensure Pydantic validators catch errors early.
- Test repository operations:
  - Assert domain exceptions for conflicts and invalid states.
- Test service transactions:
  - Confirm commits occur on success and rollbacks happen on failure.
- Use health endpoints to validate environment setup during tests.

**Section sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [emergency_schemas.py:30-81](file://backend/app/schemas/emergency.py#L30-L81)
- [emergency.py:70-83](file://backend/app/repositories/emergency.py#L70-L83)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)