# Integration Testing

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [health.py](file://backend/app/api/health.py)
- [database.py](file://backend/app/core/database.py)
- [config.py](file://backend/app/core/config.py)
- [conftest.py](file://backend/tests/conftest.py)
- [test_encounter_api.py](file://backend/tests/test_encounter_api.py)
- [test_patient_triage_flow.py](file://backend/tests/test_patient_triage_flow.py)
- [test_postgres_integration.py](file://backend/tests/test_postgres_integration.py)
- [test_vital_signs_schema.py](file://backend/tests/test_vital_signs_schema.py)
- [test_inference_readiness.py](file://backend/tests/test_inference_readiness.py)
- [test_authentication.py](file://backend/tests/test_authentication.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [entities.py](file://backend/app/models/entities.py)
- [emergency_schemas.py](file://backend/app/schemas/emergency.py)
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
This document provides comprehensive integration testing guidance for the FastAPI-based Emergency Triage API, focusing on:
- Using TestClient to exercise endpoints and validate requests/responses and status codes
- Integrating with PostgreSQL using test databases, transaction management, and data cleanup strategies
- Verifying health check endpoints and service dependencies
- Testing CRUD operations for patient encounters, vital signs, and triage workflows
- Guidelines for testing migrations, connection pooling, and performance considerations in integration tests

The repository implements a layered architecture with FastAPI routers, Pydantic schemas, SQLAlchemy models, and repositories. Tests use dependency overrides to isolate behavior and ensure deterministic outcomes.

## Project Structure
Key areas relevant to integration testing:
- Application entrypoint and exception handlers
- Health endpoints that probe application and database connectivity
- Database engine and session management
- Schemas and models defining contracts and persistence
- Endpoints for patient encounters and triage
- Tests covering unit, schema validation, authentication, and opt-in PostgreSQL integration

```mermaid
graph TB
subgraph "FastAPI App"
A["main.py"]
B["health.py"]
C["encounters.py"]
end
subgraph "Data Layer"
D["database.py"]
E["entities.py"]
F["config.py"]
end
subgraph "Tests"
G["conftest.py"]
H["test_encounter_api.py"]
I["test_patient_triage_flow.py"]
J["test_postgres_integration.py"]
K["test_vital_signs_schema.py"]
L["test_inference_readiness.py"]
M["test_authentication.py"]
end
A --> B
A --> C
B --> D
C --> D
D --> F
H --> A
I --> A
J --> A
K --> E
L --> E
M --> A
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [entities.py:31-133](file://backend/app/models/entities.py#L31-L133)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [conftest.py:6-10](file://backend/tests/conftest.py#L6-L10)
- [test_encounter_api.py:54-94](file://backend/tests/test_encounter_api.py#L54-L94)
- [test_patient_triage_flow.py:54-122](file://backend/tests/test_patient_triage_flow.py#L54-L122)
- [test_postgres_integration.py:19-81](file://backend/tests/test_postgres_integration.py#L19-L81)
- [test_vital_signs_schema.py:16-89](file://backend/tests/test_vital_signs_schema.py#L16-L89)
- [test_inference_readiness.py:49-117](file://backend/tests/test_inference_readiness.py#L49-L117)
- [test_authentication.py:44-131](file://backend/tests/test_authentication.py#L44-L131)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [entities.py:31-133](file://backend/app/models/entities.py#L31-L133)
- [conftest.py:6-10](file://backend/tests/conftest.py#L6-L10)

## Core Components
- FastAPI app and routers: The main application registers routers and global exception handlers for domain errors and database errors.
- Health probes: A simple application health endpoint and a database health endpoint that validates connectivity and schema configuration.
- Database layer: Engine creation with connection pooling options and request-scoped sessions via a generator dependency.
- Schemas and models: Pydantic schemas define validated request/response contracts; SQLAlchemy models map to the live PostgreSQL schema.
- Endpoints: Patient encounter endpoints demonstrate CRUD patterns secured by role-based dependencies.
- Tests: Use TestClient with dependency overrides to isolate behavior, validate responses, and assert status codes. Opt-in PostgreSQL integration tests run against a real database within a rollback transaction.

**Section sources**
- [main.py:29-63](file://backend/app/main.py#L29-L63)
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [emergency_schemas.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)
- [entities.py:64-133](file://backend/app/models/entities.py#L64-L133)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)

## Architecture Overview
Integration tests interact with the FastAPI app through TestClient. Requests traverse middleware, routers, and dependencies (e.g., database sessions). Tests can override dependencies to inject fakes or share transactions with a live database.

```mermaid
sequenceDiagram
participant T as "TestClient"
participant A as "FastAPI App"
participant R as "Router /health"
participant DB as "Database Session"
T->>A : GET "/health/database"
A->>R : Route handler
R->>DB : Execute query to verify connectivity/schema
DB-->>R : Row with database info
R-->>T : 200 OK with health payload
```

**Diagram sources**
- [health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [database.py:33-41](file://backend/app/core/database.py#L33-L41)

## Detailed Component Analysis

### Health Check Endpoint Testing
- Purpose: Validate application readiness and database connectivity.
- Strategy:
  - Use TestClient to call "/health" and "/health/database".
  - For database health, override get_db to return a fake session when not running live tests.
  - Assert status code 200 and expected fields such as database name, schema, and Postgres version.
- Example references:
  - Health endpoint definition and response shape.
  - Test overriding get_db and asserting response structure.

```mermaid
flowchart TD
Start(["Start test"]) --> CallHealth["Call GET /health/database"]
CallHealth --> OverrideDB{"Override get_db?"}
OverrideDB --> |Yes| FakeSession["Use FakeSession"]
OverrideDB --> |No| RealDB["Use real DB session"]
FakeSession --> Assert200["Assert 200 OK"]
RealDB --> Assert200
Assert200 --> AssertFields["Assert schema/version fields"]
AssertFields --> End(["End test"])
```

**Diagram sources**
- [health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [test_health.py:21-31](file://backend/tests/test_health.py#L21-L31)

**Section sources**
- [health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [test_health.py:7-31](file://backend/tests/test_health.py#L7-L31)

### PostgreSQL Integration Testing with Transactions and Cleanup
- Purpose: Verify end-to-end persistence and retrieval against a live PostgreSQL instance.
- Strategy:
  - Wrap writes in an outer transaction and use savepoints so all changes are rolled back after each test.
  - Override get_db to supply a session bound to the outer transaction.
  - Optionally set up fixtures like roles/users required by endpoints.
  - Skip these tests unless RUN_DATABASE_INTEGRATION_TESTS=1 is set.
- Example references:
  - Opt-in marker and environment variable gating.
  - Outer transaction and session override pattern.
  - Full CRUD flow across patients, visits, assessments, and vital signs.

```mermaid
sequenceDiagram
participant P as "pytest"
participant T as "Test"
participant C as "TestClient"
participant A as "App"
participant DB as "PostgreSQL"
P->>T : Run test (opt-in)
T->>DB : Begin outer transaction
T->>A : Override get_db with session bound to outer tx
T->>C : POST /api/v1/patients
C->>A : Create patient
A->>DB : Insert patient
T->>C : POST /api/v1/visits
C->>A : Create visit
A->>DB : Insert visit
T->>C : POST triage-assessment with vitals
C->>A : Create assessment + vitals
A->>DB : Insert assessment + vitals
T->>C : GET resources to verify
C->>A : Read resources
A->>DB : Select rows
DB-->>C : Data
T->>DB : Rollback outer transaction
```

**Diagram sources**
- [test_postgres_integration.py:19-81](file://backend/tests/test_postgres_integration.py#L19-L81)
- [test_postgres_integration.py:82-185](file://backend/tests/test_postgres_integration.py#L82-L185)
- [database.py:33-41](file://backend/app/core/database.py#L33-L41)

**Section sources**
- [test_postgres_integration.py:19-81](file://backend/tests/test_postgres_integration.py#L19-L81)
- [test_postgres_integration.py:82-185](file://backend/tests/test_postgres_integration.py#L82-L185)
- [database.py:33-41](file://backend/app/core/database.py#L33-L41)

### Testing CRUD Operations for Encounters, Vitals, and Triage Workflows
- Encounters:
  - Endpoints create, read, and update encounters with role-based access.
  - Tests should assert status codes (e.g., 201 for created), response model fields, and authorization behavior.
- Vitals and Triage Assessments:
  - Use TestClient to create patients, visits, and assessments including vital sign snapshots.
  - Validate derived fields such as readiness for inference based on vital completeness.
  - Assert relationships between entities (visit_id, assessment_id) and vital counts.
- Example references:
  - Encounter endpoints and their response models.
  - Tests creating full triage flows and validating outcomes.
  - Schema-level validations for vital signs and assessment readiness.

```mermaid
sequenceDiagram
participant T as "Test"
participant C as "TestClient"
participant E as "Encounters Router"
participant S as "Service"
participant DB as "Repository/DB"
T->>C : POST /api/v1/patients
C->>E : Create patient
E->>S : Create patient encounter
S->>DB : Persist patient
DB-->>S : Patient id
S-->>E : Response
E-->>C : 201 Created
T->>C : POST /api/v1/visits
C->>E : Create visit
E->>S : Create visit
S->>DB : Persist visit
DB-->>S : Visit id
S-->>E : Response
E-->>C : 201 Created
T->>C : POST triage-assessment with vitals
C->>E : Create assessment
E->>S : Create assessment + vitals
S->>DB : Persist assessment + vitals
DB-->>S : Assessment id
S-->>E : Response
E-->>C : 201 Created
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [test_encounter_api.py:54-94](file://backend/tests/test_encounter_api.py#L54-L94)
- [test_patient_triage_flow.py:54-122](file://backend/tests/test_patient_triage_flow.py#L54-L122)

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [test_encounter_api.py:54-94](file://backend/tests/test_encounter_api.py#L54-L94)
- [test_patient_triage_flow.py:54-122](file://backend/tests/test_patient_triage_flow.py#L54-L122)
- [emergency_schemas.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)

### Validation and Inference Readiness
- Vital Sign Validation:
  - Enforce ranges and constraints (e.g., systolic >= diastolic).
  - Ensure completeness checks for inference readiness.
- Inference Readiness:
  - Server derives readiness from vital snapshots; client hints cannot force readiness if vitals are incomplete or invalid.
  - Tests cover scenarios with missing, incomplete, or invalid vitals and confirm readiness flags accordingly.
- Example references:
  - VitalSignCreate validators and properties.
  - Tests asserting validation errors and readiness logic.

```mermaid
flowchart TD
Start(["Assessment received"]) --> CheckVitals["Check vital snapshots"]
CheckVitals --> AnyComplete{"Any complete & valid vital?"}
AnyComplete --> |Yes| Ready["Ready for inference = True"]
AnyComplete --> |No| NotReady["Ready for inference = False"]
NotReady --> Reasons["Collect reasons:<br/>missing, incomplete, invalid"]
Ready --> End(["Return assessment"])
Reasons --> End
```

**Diagram sources**
- [emergency_schemas.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)
- [test_vital_signs_schema.py:41-89](file://backend/tests/test_vital_signs_schema.py#L41-L89)
- [test_inference_readiness.py:49-117](file://backend/tests/test_inference_readiness.py#L49-L117)

**Section sources**
- [emergency_schemas.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)
- [test_vital_signs_schema.py:41-89](file://backend/tests/test_vital_signs_schema.py#L41-L89)
- [test_inference_readiness.py:49-117](file://backend/tests/test_inference_readiness.py#L49-L117)

### Authentication and Authorization Testing
- Strategy:
  - Use TestClient to exercise login and protected endpoints.
  - Override settings for JWT secrets and token expiration in tests.
  - Inject fake repositories to control user lookup and authentication results.
- Assertions:
  - Status codes for successful login, unauthorized access, and invalid tokens.
  - Token claims and user identity in responses.
- Example references:
  - Fixture setup with monkeypatched settings and repository override.
  - Login flow and protected resource access.

```mermaid
sequenceDiagram
participant T as "Test"
participant C as "TestClient"
participant A as "Auth Router"
participant R as "Fake Repository"
T->>C : POST /api/v1/auth/login
C->>A : Authenticate
A->>R : Lookup user
R-->>A : User or None
A-->>C : 200 with token or 401
T->>C : GET /api/v1/patients with Bearer token
C->>A : Protected route
A-->>C : 200 or 401
```

**Diagram sources**
- [test_authentication.py:44-131](file://backend/tests/test_authentication.py#L44-L131)

**Section sources**
- [test_authentication.py:44-131](file://backend/tests/test_authentication.py#L44-L131)

## Dependency Analysis
- Test isolation:
  - conftest clears dependency_overrides before and after each test to prevent cross-test contamination.
- Dependency overrides:
  - get_db overridden to inject fake sessions or shared transactions.
  - get_repository and get_current_user overridden to control business logic and identity.
- External dependencies:
  - PostgreSQL via SQLAlchemy engine configured with pool_pre_ping and pool_recycle.
  - Environment-driven configuration for database URL and schema.

```mermaid
graph LR
T["Tests"] --> O["Dependency Overrides"]
O --> GDB["get_db"]
O --> GREPO["get_repository"]
O --> GCURR["get_current_user"]
GDB --> ENG["SQLAlchemy Engine"]
ENG --> CFG["Settings (config.py)"]
```

**Diagram sources**
- [conftest.py:6-10](file://backend/tests/conftest.py#L6-L10)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)

**Section sources**
- [conftest.py:6-10](file://backend/tests/conftest.py#L6-L10)
- [database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)

## Performance Considerations
- Connection pooling:
  - Engine uses pool_pre_ping to detect stale connections and pool_recycle to refresh connections periodically.
  - Tests should be aware of pool limits and reuse patterns when running many integration tests.
- Transactional tests:
  - Use outer transactions with savepoints to avoid committing test data and to keep tests fast and isolated.
- Request scoping:
  - get_db yields a session per request; ensure tests do not leak sessions across requests.
- Schema validation:
  - Pydantic validators reduce server-side work by rejecting invalid payloads early.
- Recommendations:
  - Keep opt-in PostgreSQL tests minimal and focused on critical paths.
  - Prefer unit tests with fakes for high-frequency assertions.
  - Batch related assertions to minimize network calls to the database.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Common issues:
  - Missing or incorrect environment variables for PostgreSQL connection details.
  - Schema mismatch between models and live database.
  - Unauthorized access due to missing or invalid tokens.
  - Validation errors from Pydantic schemas.
- Debugging steps:
  - Verify health endpoints return expected status and fields.
  - Confirm schema alignment by inspecting tables and columns.
  - Use dependency overrides to isolate failures to specific layers.
  - Review exception handlers for standardized error responses.
- Example references:
  - Database health endpoint raising 503 on connection issues.
  - Global exception handlers mapping domain errors to HTTP status codes.
  - Tests asserting validation errors and auth behaviors.

**Section sources**
- [health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [main.py:29-63](file://backend/app/main.py#L29-L63)
- [test_vital_signs_schema.py:58-89](file://backend/tests/test_vital_signs_schema.py#L58-L89)
- [test_authentication.py:92-131](file://backend/tests/test_authentication.py#L92-L131)

## Conclusion
The integration testing strategy combines lightweight unit-style tests with opt-in PostgreSQL integration tests. TestClient enables robust endpoint verification, while dependency overrides provide isolation and determinism. Transactional wrapping ensures clean state between tests. Health checks and schema validation safeguard reliability. Following these practices will help maintain confidence in API correctness, data integrity, and system readiness.

[No sources needed since this section summarizes without analyzing specific files]