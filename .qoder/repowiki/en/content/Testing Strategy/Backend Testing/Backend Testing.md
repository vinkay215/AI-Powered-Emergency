# Backend Testing

<cite>
**Referenced Files in This Document**
- [conftest.py](file://backend/tests/conftest.py)
- [test_encounter_api.py](file://backend/tests/test_encounter_api.py)
- [test_authentication.py](file://backend/tests/test_authentication.py)
- [test_postgres_integration.py](file://backend/tests/test_postgres_integration.py)
- [test_patient_triage_flow.py](file://backend/tests/test_patient_triage_flow.py)
- [test_models_and_security.py](file://backend/tests/test_models_and_security.py)
- [test_vital_signs_schema.py](file://backend/tests/test_vital_signs_schema.py)
- [test_inference_readiness.py](file://backend/tests/test_inference_readiness.py)
- [main.py](file://backend/app/main.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [security.py](file://backend/app/core/security.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [emergency_schemas.py](file://backend/app/schemas/emergency.py)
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

## Introduction
This document explains the backend testing strategy for the AI-Powered Emergency Triage System. It focuses on pytest-based unit and integration tests for FastAPI endpoints, SQLAlchemy models, and business logic services. It covers test organization, fixture management, database testing with PostgreSQL, authentication and authorization testing (JWT tokens and role-based access), API endpoint testing for patient encounters, vital signs, and triage assessment workflows, as well as mocking strategies, test data management, assertion patterns, and guidelines for robust error and edge-case coverage.

## Project Structure
The backend tests live under backend/tests and are organized by feature and concern:
- conftest.py: global fixtures to reset dependency overrides between tests
- Authentication and security: test_authentication.py, test_models_and_security.py
- End-to-end workflow: test_patient_triage_flow.py, test_encounter_api.py
- Schema validation and inference readiness: test_vital_signs_schema.py, test_inference_readness.py
- Database integration: test_postgres_integration.py

```mermaid
graph TB
subgraph "Tests"
A["conftest.py"]
B["test_authentication.py"]
C["test_patient_triage_flow.py"]
D["test_encounter_api.py"]
E["test_vital_signs_schema.py"]
F["test_inference_readiness.py"]
G["test_postgres_integration.py"]
H["test_models_and_security.py"]
end
subgraph "Application"
M["main.py"]
N["api/dependencies.py"]
O["core/security.py"]
P["repositories/emergency.py"]
Q["schemas/emergency.py"]
R["api/v1/endpoints/encounters.py"]
end
B --> N
B --> O
C --> N
C --> P
D --> N
D --> P
E --> Q
F --> Q
G --> N
G --> P
H --> O
H --> Q
A --> M
```

**Diagram sources**
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)
- [test_authentication.py:1-181](file://backend/tests/test_authentication.py#L1-L181)
- [test_patient_triage_flow.py:1-123](file://backend/tests/test_patient_triage_flow.py#L1-L123)
- [test_encounter_api.py:1-95](file://backend/tests/test_encounter_api.py#L1-L95)
- [test_vital_signs_schema.py:1-90](file://backend/tests/test_vital_signs_schema.py#L1-L90)
- [test_inference_readiness.py:1-118](file://backend/tests/test_inference_readiness.py#L1-L118)
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)
- [test_models_and_security.py:1-99](file://backend/tests/test_models_and_security.py#L1-L99)
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)
- [emergency.py:1-591](file://backend/app/repositories/emergency.py#L1-L591)
- [emergency_schemas.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)

**Section sources**
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)
- [test_authentication.py:1-181](file://backend/tests/test_authentication.py#L1-L181)
- [test_patient_triage_flow.py:1-123](file://backend/tests/test_patient_triage_flow.py#L1-L123)
- [test_encounter_api.py:1-95](file://backend/tests/test_encounter_api.py#L1-L95)
- [test_vital_signs_schema.py:1-90](file://backend/tests/test_vital_signs_schema.py#L1-L90)
- [test_inference_readiness.py:1-118](file://backend/tests/test_inference_readiness.py#L1-L118)
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)
- [test_models_and_security.py:1-99](file://backend/tests/test_models_and_security.py#L1-L99)

## Core Components
- Test client and app bootstrap: Tests use FastAPI’s TestClient against the application instance defined in main.py.
- Dependency injection overrides: Tests replace get_repository and get_db via app.dependency_overrides to isolate behavior and avoid real I/O.
- Repository mocks: In-memory or fake repositories simulate persistence and domain rules without a database.
- Schema validators: Pydantic models enforce input contracts; tests assert validation errors and derived properties like inference readiness.
- Security helpers: JWT creation/decoding and password hashing/verification are exercised directly and through endpoints.

Key responsibilities:
- End-to-end triage flow: create patient → visit → triage assessment with vital signs
- Authentication: login, token issuance, protected routes, token tampering/expiry
- Database schema alignment: model metadata vs live PostgreSQL schema
- Inference readiness: server-side decision based on vital-sign completeness and validity

**Section sources**
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)
- [emergency.py:1-591](file://backend/app/repositories/emergency.py#L1-L591)
- [emergency_schemas.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)

## Architecture Overview
The testing architecture layers mirror the application:
- Unit tests validate schemas, security utilities, and repository logic using pure Python objects
- Integration tests exercise FastAPI endpoints with mocked dependencies
- Opt-in PostgreSQL integration tests run against a live database within transactions that roll back changes

```mermaid
sequenceDiagram
participant T as "TestClient"
participant A as "FastAPI App"
participant D as "Dependencies"
participant R as "Repository Mock / DB"
participant S as "Service / Logic"
T->>A : HTTP request (e.g., POST /api/v1/patients)
A->>D : Resolve dependencies (get_repository/get_db)
D-->>R : Provide repository/session
A->>S : Invoke service/handler
S->>R : Persist/read data
R-->>S : Result
S-->>A : Response payload
A-->>T : JSON response + status code
```

**Diagram sources**
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)
- [emergency.py:1-591](file://backend/app/repositories/emergency.py#L1-L591)

## Detailed Component Analysis

### Authentication and Authorization Testing
- Login acceptance and token issuance: verifies bearer token, user claims, and expiration handling
- Protected route enforcement: missing or invalid tokens yield 401 with WWW-Authenticate header
- Token tampering and expiry: malformed or expired tokens are rejected
- Role-based access control: endpoints require specific roles; tests ensure unauthorized roles are blocked

```mermaid
sequenceDiagram
participant Client as "TestClient"
participant Auth as "Auth Endpoint"
participant Sec as "Security Helpers"
participant Repo as "FakeAuthRepository"
Client->>Auth : POST /api/v1/auth/login {username/email, password}
Auth->>Repo : authenticate(identifier, password)
Repo-->>Auth : user dict or None
Auth->>Sec : create_access_token(user)
Sec-->>Auth : token, expires_in
Auth-->>Client : {access_token, token_type, user}
Client->>Auth : GET /api/v1/patients (Authorization : Bearer ...)
Auth->>Sec : decode_access_token(token)
Sec-->>Auth : claims
Auth->>Repo : get_authenticated_user(user_id)
Repo-->>Auth : user or None
Auth-->>Client : 200 or 401
```

**Diagram sources**
- [test_authentication.py:1-181](file://backend/tests/test_authentication.py#L1-L181)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)

**Section sources**
- [test_authentication.py:1-181](file://backend/tests/test_authentication.py#L1-L181)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)

### Patient Encounters and Triage Assessment Workflow
- Create patient, then visit, then triage assessment with vital signs
- Server derives inference readiness from vital-sign completeness and validity
- Assertions verify IDs, timestamps, and derived fields

```mermaid
flowchart TD
Start(["Start"]) --> CreatePatient["POST /api/v1/patients"]
CreatePatient --> CreateVisit["POST /api/v1/visits"]
CreateVisit --> CreateAssessment["POST /api/v1/visits/{visit_id}/triage-assessments"]
CreateAssessment --> DeriveReadiness{"Vitals complete & valid?"}
DeriveReadiness --> |Yes| ReadyTrue["ready_for_inference = True"]
DeriveReadiness --> |No| ReadyFalse["ready_for_inference = False"]
ReadyTrue --> End(["End"])
ReadyFalse --> End
```

**Diagram sources**
- [test_patient_triage_flow.py:1-123](file://backend/tests/test_patient_triage_flow.py#L1-L123)
- [test_encounter_api.py:1-95](file://backend/tests/test_encounter_api.py#L1-L95)
- [emergency_schemas.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)

**Section sources**
- [test_patient_triage_flow.py:1-123](file://backend/tests/test_patient_triage_flow.py#L1-L123)
- [test_encounter_api.py:1-95](file://backend/tests/test_encounter_api.py#L1-L95)
- [emergency_schemas.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)

### Vital Signs Schema Validation and Inference Readiness
- Validates ranges and relationships (e.g., systolic >= diastolic)
- Enforces completeness for inference across required vital-sign fields
- Ensures client hints cannot override server-derived readiness when data is incomplete or invalid

```mermaid
flowchart TD
VStart["Validate VitalSignCreate"] --> CheckRanges["Check numeric ranges"]
CheckRanges --> BPCheck{"Systolic >= Diastolic?"}
BPCheck --> |No| ErrorBP["Raise ValidationError"]
BPCheck --> |Yes| Completeness["All required vitals present?"]
Completeness --> |No| NotReady["is_complete_for_inference = False"]
Completeness --> |Yes| ValidStatus{"validation_status == 'valid'?"}
ValidStatus --> |No| NotReady
ValidStatus --> |Yes| Ready["is_complete_for_inference = True"]
```

**Diagram sources**
- [test_vital_signs_schema.py:1-90](file://backend/tests/test_vital_signs_schema.py#L1-L90)
- [emergency_schemas.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)

**Section sources**
- [test_vital_signs_schema.py:1-90](file://backend/tests/test_vital_signs_schema.py#L1-L90)
- [emergency_schemas.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)

### Inference Readiness Evaluation
- Evaluates latest vital-sign snapshot per assessment
- Rejects assessments with missing or invalid vitals even if client flags readiness
- Allows recovery when a later valid snapshot supersedes earlier invalid ones

```mermaid
flowchart TD
AStart["Assessment received"] --> Latest["Select latest vital-sign snapshot"]
Latest --> IsComplete{"Snapshot complete?"}
IsComplete --> |No| ReasonsMissing["reasons include vital_signs_missing"]
IsComplete --> |Yes| IsValid{"validation_status == 'valid'?"}
IsValid --> |No| ReasonsInvalid["reasons include vital_signs_invalid"]
IsValid --> |Yes| ChiefCheck{"chief_complaint non-blank?"}
ChiefCheck --> |No| ReasonsChief["reasons include chief_complaint_missing"]
ChiefCheck --> |Yes| Ready["ready = True"]
```

**Diagram sources**
- [test_inference_readiness.py:1-118](file://backend/tests/test_inference_readiness.py#L1-L118)
- [emergency_schemas.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)

**Section sources**
- [test_inference_readiness.py:1-118](file://backend/tests/test_inference_readiness.py#L1-L118)
- [emergency_schemas.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)

### Database Integration Testing (PostgreSQL)
- Opt-in via environment variable to prevent accidental writes
- Uses a single outer transaction with savepoints to roll back all changes after each test
- Verifies model metadata matches live schema and exercises full CRUD paths for patients, visits, assessments, and vital signs

```mermaid
sequenceDiagram
participant T as "Test"
participant E as "Engine"
participant TX as "Outer Transaction"
participant DB as "Session"
participant APP as "FastAPI App"
T->>E : connect()
E-->>TX : begin()
T->>DB : Session(bind=connection, autoflush=False)
T->>APP : override get_db -> DB
T->>APP : call endpoints (create patient/visit/assessment)
APP-->>DB : persist entities
T->>TX : rollback()
T->>DB : close()
T->>E : close()
```

**Diagram sources**
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)

**Section sources**
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)

### Models and Security Contracts
- Asserts mapped tables match expected operational set and schema
- Confirms password hashing uses Argon2 and verification works correctly
- Validates presence of key columns for core entities

**Section sources**
- [test_models_and_security.py:1-99](file://backend/tests/test_models_and_security.py#L1-L99)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)

### Health Endpoint Testing
- Uses a fake session to mock database queries and asserts health response structure

**Section sources**
- [test_health.py:1-32](file://backend/tests/test_health.py#L1-L32)

## Dependency Analysis
- FastAPI dependencies provide repository and current user resolution
- Tests override these dependencies to inject fakes or scoped sessions
- Exception handlers map repository/domain errors to consistent HTTP responses

```mermaid
graph LR
Deps["app/api/dependencies.py"] --> Repo["EmergencyRepository"]
Deps --> Sec["core/security.py"]
Main["app/main.py"] --> Deps
Main --> Handlers["Exception Handlers"]
Handlers --> Repo
```

**Diagram sources**
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)
- [emergency.py:1-591](file://backend/app/repositories/emergency.py#L1-L591)

**Section sources**
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [emergency.py:1-591](file://backend/app/repositories/emergency.py#L1-L591)

## Performance Considerations
- Prefer unit tests over integration tests for fast feedback; only enable PostgreSQL integration tests when necessary
- Use minimal payloads and deterministic timestamps to reduce variability
- Avoid heavy fixtures; construct small, focused test data inline
- For integration tests, reuse a single connection and transaction to minimize overhead

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing or incorrect dependency overrides: ensure app.dependency_overrides is cleared between tests using the autouse fixture
- Unexpected database writes: confirm opt-in flag for integration tests and that transactions are rolled back
- Authentication failures in tests: verify secret_key monkeypatching and correct token construction
- Validation errors: check Pydantic model constraints and custom validators for vital signs and assessments
- Role-based access errors: ensure required roles are present in test user context or mocked repository

**Section sources**
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)
- [test_authentication.py:1-181](file://backend/tests/test_authentication.py#L1-L181)
- [test_vital_signs_schema.py:1-90](file://backend/tests/test_vital_signs_schema.py#L1-L90)

## Conclusion
The backend test suite combines unit, integration, and opt-in database tests to validate the FastAPI endpoints, SQLAlchemy models, and business logic. It emphasizes isolation via dependency overrides, strong schema validation, robust authentication and authorization checks, and careful database interaction patterns. Following the patterns and guidelines here will help maintain reliable, fast, and comprehensive tests for the emergency triage system.