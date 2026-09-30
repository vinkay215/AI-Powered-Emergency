# API Integration Tests

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [security.py](file://backend/app/core/security.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [emergency_schemas.py](file://backend/app/schemas/emergency.py)
- [config.py](file://backend/app/core/config.py)
- [requirements.txt](file://backend/requirements.txt)
- [conftest.py](file://backend/tests/conftest.py)
- [test_encounter_api.py](file://backend/tests/test_encounter_api.py)
- [test_authentication.py](file://backend/tests/test_authentication.py)
- [test_patient_triage_flow.py](file://backend/tests/test_patient_triage_flow.py)
- [test_vital_signs_schema.py](file://backend/tests/test_vital_signs_schema.py)
- [test_health.py](file://backend/tests/test_health.py)
- [test_postgres_integration.py](file://backend/tests/test_postgres_integration.py)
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
This document explains how to perform integration testing for the emergency triage system’s REST API. It covers strategies for testing patient encounters, authentication flows, data validation, error handling, status code verification, JWT-based authentication, role-based access control, session-like behavior across calls, and end-to-end CRUD operations for patients, visits, vital signs, and triage assessments. It also documents mock strategies for external dependencies, database isolation techniques, test data management, and guidelines for testing API versioning, rate limiting, and performance benchmarks.

## Project Structure
The backend is a FastAPI application with:
- A central app entry point that registers routers and global exception handlers
- Authentication and authorization via JWT and role checks
- Pydantic schemas defining request/response contracts and validation rules
- Test suite using FastAPI TestClient with dependency overrides to isolate behavior

```mermaid
graph TB
subgraph "FastAPI App"
M["main.py"]
R1["v1 endpoints (encounters)"]
D["api/dependencies.py"]
S["core/security.py"]
C["core/config.py"]
end
subgraph "Tests"
T1["test_authentication.py"]
T2["test_encounter_api.py"]
T3["test_patient_triage_flow.py"]
T4["test_vital_signs_schema.py"]
T5["test_health.py"]
T6["test_postgres_integration.py"]
CF["tests/conftest.py"]
end
M --> R1
M --> D
D --> S
D --> C
T1 --> M
T2 --> M
T3 --> M
T4 --> M
T5 --> M
T6 --> M
CF --> M
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [dependencies.py:24-64](file://backend/app/api/dependencies.py#L24-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [encounters.py:14-66](file://backend/app/api/v1/endpoints/encounters.py#L14-L66)
- [test_authentication.py:44-50](file://backend/tests/test_authentication.py#L44-L50)
- [test_encounter_api.py:54-94](file://backend/tests/test_encounter_api.py#L54-L94)
- [test_patient_triage_flow.py:54-122](file://backend/tests/test_patient_triage_flow.py#L54-L122)
- [test_vital_signs_schema.py:41-89](file://backend/tests/test_vital_signs_schema.py#L41-L89)
- [test_health.py:21-31](file://backend/tests/test_health.py#L21-L31)
- [test_postgres_integration.py:19-22](file://backend/tests/test_postgres_integration.py#L19-L22)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [requirements.txt:1-13](file://backend/requirements.txt#L1-L13)

## Core Components
- Application bootstrap and middleware: CORS, health and v1 router registration, global exception handlers for not found, conflicts, invalid state, and database errors.
- Authentication and authorization: JWT creation/decoding, password hashing/verification, current user extraction from Bearer tokens, role enforcement helpers.
- Data contracts: Pydantic models for patients, visits, vital signs, triage assessments, AI predictions, and more; includes validation rules and readiness flags.
- Testing utilities: Conftest fixture to clear dependency overrides between tests; TestClient usage with dependency overrides to isolate repositories and DB sessions.

Key responsibilities:
- End-to-end API flows are tested by sending HTTP requests through TestClient and asserting status codes and response bodies.
- External dependencies (repositories, database) are replaced via dependency overrides to ensure deterministic, fast tests.
- Schema-level validation is verified directly against Pydantic models to catch invalid payloads early.

**Section sources**
- [main.py:11-63](file://backend/app/main.py#L11-L63)
- [security.py:15-84](file://backend/app/core/security.py#L15-L84)
- [dependencies.py:24-64](file://backend/app/api/dependencies.py#L24-L64)
- [emergency_schemas.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)
- [conftest.py:6-10](file://backend/tests/conftest.py#L6-L10)

## Architecture Overview
The integration tests exercise the FastAPI app through its public routes. Authentication is enforced via Bearer tokens derived from JWTs. Role-based access controls restrict certain endpoints to specific roles. Global exception handlers map domain exceptions to consistent HTTP responses.

```mermaid
sequenceDiagram
participant Client as "TestClient"
participant App as "FastAPI App"
participant Auth as "get_current_user"
participant Repo as "Repository (overridden)"
participant Router as "Encounters Router"
Client->>App : POST /api/v1/auth/login
App-->>Client : {access_token, token_type, expires_in, user}
Client->>App : GET /api/v1/encounters/{id} with Authorization : Bearer <token>
App->>Auth : decode JWT, fetch user
Auth->>Repo : get_authenticated_user(user_id)
Repo-->>Auth : AuthenticatedUser
Auth-->>App : CurrentUser
App->>Router : route handler
Router-->>Client : JSON response or error
```

**Diagram sources**
- [test_authentication.py:63-80](file://backend/tests/test_authentication.py#L63-L80)
- [test_authentication.py:118-131](file://backend/tests/test_authentication.py#L118-L131)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [encounters.py:33-43](file://backend/app/api/v1/endpoints/encounters.py#L33-L43)

## Detailed Component Analysis

### Authentication and Authorization Testing
- Login flow: Validates acceptance of username or email, returns bearer token, verifies token claims, and ensures correct user payload.
- Protected endpoints: Missing or tampered tokens result in 401 with WWW-Authenticate header; expired tokens raise appropriate errors.
- Role-based access: Endpoints require specific roles; unauthorized roles are rejected at the dependency layer.

```mermaid
flowchart TD
Start(["Login Request"]) --> Validate["Validate identifier and password"]
Validate --> Valid{"Valid?"}
Valid --> |No| Unauthorized["401 Unauthorized"]
Valid --> |Yes| CreateToken["Create JWT with claims"]
CreateToken --> ReturnToken["Return bearer token + user info"]
ReturnToken --> End(["Done"])
Unauthorized --> End
```

**Diagram sources**
- [test_authentication.py:63-80](file://backend/tests/test_authentication.py#L63-L80)
- [security.py:46-67](file://backend/app/core/security.py#L46-L67)

**Section sources**
- [test_authentication.py:53-180](file://backend/tests/test_authentication.py#L53-L180)
- [security.py:15-84](file://backend/app/core/security.py#L15-L84)
- [dependencies.py:28-64](file://backend/app/api/dependencies.py#L28-L64)

### Patient Encounters CRUD Testing
- Create encounter: Requires nurse or admin role; returns created resource with 201.
- Read encounter: Requires authenticated user; returns encounter details.
- Update encounter: Supports PATCH/PUT; requires doctor, nurse, or admin role; preserves history semantics.

```mermaid
sequenceDiagram
participant TC as "TestClient"
participant ENC as "Encounters Router"
participant SVC as "EncounterService"
participant DB as "Session (overridden)"
TC->>ENC : POST /encounters (role : nurse/admin)
ENC->>SVC : create_patient_encounter(data, nurse_id)
SVC->>DB : persist encounter
DB-->>SVC : Encounter entity
SVC-->>ENC : EncounterResponse
ENC-->>TC : 201 Created
TC->>ENC : GET /encounters/{id} (authenticated)
ENC->>SVC : get_encounter_by_id(id)
SVC-->>ENC : EncounterResponse
ENC-->>TC : 200 OK
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)

### Vital Signs and Triage Assessment Validation
- Vital sign snapshots must be complete and valid to mark an assessment ready for inference.
- Blood pressure constraints are enforced (systolic >= diastolic).
- Client hints cannot override server-side readiness; only fully valid vital snapshots enable inference readiness.

```mermaid
flowchart TD
VS["VitalSignCreate"] --> CheckBP["Validate BP constraint"]
CheckBP --> Complete{"All required fields present<br/>and valid?"}
Complete --> |Yes| Ready["is_complete_for_inference = True"]
Complete --> |No| NotReady["is_complete_for_inference = False"]
Ready --> Assess["TriageAssessmentCreate"]
NotReady --> Assess
Assess --> ServerReadiness["Server derives ready_for_inference"]
```

**Diagram sources**
- [emergency_schemas.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)
- [test_vital_signs_schema.py:41-89](file://backend/tests/test_vital_signs_schema.py#L41-L89)

**Section sources**
- [test_vital_signs_schema.py:41-89](file://backend/tests/test_vital_signs_schema.py#L41-L89)
- [emergency_schemas.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)

### End-to-End Patient Intake Flow
- Creates a patient, then a visit linked to the patient, then a triage assessment including vital signs.
- Uses repository mocks to capture created entities and assert relationships and values.

```mermaid
sequenceDiagram
participant TC as "TestClient"
participant REPO as "FakeEmergencyRepository"
participant APP as "FastAPI App"
TC->>APP : POST /api/v1/patients
APP->>REPO : create_patient(payload)
REPO-->>APP : Patient
APP-->>TC : 201 Created
TC->>APP : POST /api/v1/visits
APP->>REPO : create_visit(payload)
REPO-->>APP : Visit
APP-->>TC : 201 Created
TC->>APP : POST /api/v1/visits/{visit_id}/triage-assessments
APP->>REPO : create_assessment(visit_id, payload)
REPO-->>APP : Assessment
APP-->>TC : 201 Created
```

**Diagram sources**
- [test_patient_triage_flow.py:54-122](file://backend/tests/test_patient_triage_flow.py#L54-L122)

**Section sources**
- [test_patient_triage_flow.py:54-122](file://backend/tests/test_patient_triage_flow.py#L54-L122)
- [test_encounter_api.py:54-94](file://backend/tests/test_encounter_api.py#L54-L94)

### Health and Database Integration Testing
- Health endpoint validates database connectivity and reports schema and version.
- Opt-in PostgreSQL integration tests verify live schema alignment and full CRUD persistence within a transaction that rolls back after each test.

```mermaid
flowchart TD
HStart["Run health check"] --> QueryDB["Query database metadata"]
QueryDB --> Result{"Connection OK?"}
Result --> |Yes| Report["Return status, schema, version"]
Result --> |No| Error["Return 503 Service Unavailable"]
```

**Diagram sources**
- [test_health.py:21-31](file://backend/tests/test_health.py#L21-L31)
- [main.py:53-58](file://backend/app/main.py#L53-L58)

**Section sources**
- [test_health.py:21-31](file://backend/tests/test_health.py#L21-L31)
- [test_postgres_integration.py:19-22](file://backend/tests/test_postgres_integration.py#L19-L22)
- [test_postgres_integration.py:25-39](file://backend/tests/test_postgres_integration.py#L25-L39)
- [test_postgres_integration.py:41-184](file://backend/tests/test_postgres_integration.py#L41-L184)
- [main.py:53-58](file://backend/app/main.py#L53-L58)

## Dependency Analysis
- The app uses FastAPI dependency injection for repositories and database sessions.
- Tests override dependencies to inject fake repositories or in-memory sessions, ensuring isolation and determinism.
- Authentication depends on JWT decoding and user lookup; tests validate both success and failure paths.

```mermaid
graph LR
A["test_* files"] --> B["app.main.app"]
B --> C["api/dependencies.get_repository"]
B --> D["api/dependencies.get_current_user"]
D --> E["core/security.decode_access_token"]
C --> F["repositories (mocked in tests)"]
```

**Diagram sources**
- [conftest.py:6-10](file://backend/tests/conftest.py#L6-L10)
- [test_authentication.py:44-50](file://backend/tests/test_authentication.py#L44-L50)
- [test_encounter_api.py:54-57](file://backend/tests/test_encounter_api.py#L54-L57)
- [test_patient_triage_flow.py:54-57](file://backend/tests/test_patient_triage_flow.py#L54-L57)
- [dependencies.py:24-64](file://backend/app/api/dependencies.py#L24-L64)
- [security.py:70-84](file://backend/app/core/security.py#L70-L84)

**Section sources**
- [conftest.py:6-10](file://backend/tests/conftest.py#L6-L10)
- [dependencies.py:24-64](file://backend/app/api/dependencies.py#L24-L64)
- [security.py:70-84](file://backend/app/core/security.py#L70-L84)

## Performance Considerations
- Use dependency overrides to avoid real database calls in unit/integration tests; reserve live DB tests for opt-in scenarios.
- Keep test payloads minimal but representative to reduce serialization overhead.
- For performance benchmarking:
  - Add dedicated benchmark tests using pytest-benchmark or similar tools to measure latency of critical endpoints (login, create encounter, read encounter).
  - Measure under realistic load with multiple concurrent requests to identify bottlenecks in authentication, DB queries, and serialization.
  - Track p50/p95 latencies and error rates; compare against thresholds per environment.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing or invalid JWT: Ensure secret key and algorithm are configured; tests set a test secret via settings overrides.
- Expired tokens: Tokens with past expiry will fail decoding; generate fresh tokens in tests.
- Role mismatches: Endpoints enforce roles; ensure test users have appropriate roles when calling protected endpoints.
- Database unavailability: Global handler returns 503; confirm DB connection in health checks and integration tests.
- Schema mismatch: Live DB integration tests assert model metadata matches actual Postgres schema; fix migrations if discrepancies appear.

**Section sources**
- [test_authentication.py:152-180](file://backend/tests/test_authentication.py#L152-L180)
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [test_postgres_integration.py:25-39](file://backend/tests/test_postgres_integration.py#L25-L39)

## Conclusion
The test suite demonstrates robust integration testing practices for the emergency triage API:
- End-to-end flows for patient intake and triage assessments are validated with mocked repositories.
- Authentication and authorization are thoroughly covered, including JWT lifecycle and role enforcement.
- Data validation is enforced via Pydantic schemas and verified through targeted tests.
- Database integration tests are opt-in and isolated using transactions to maintain clean state.
For ongoing development, continue to:
- Mock external services and databases to keep tests fast and deterministic.
- Expand coverage for additional endpoints and edge cases.
- Introduce performance benchmarks and rate-limiting tests to ensure reliability under load.

[No sources needed since this section summarizes without analyzing specific files]