# Unit Testing

<cite>
**Referenced Files in This Document**
- [conftest.py](file://backend/tests/conftest.py)
- [test_models_and_security.py](file://backend/tests/test_models_and_security.py)
- [test_vital_signs_schema.py](file://backend/tests/test_vital_signs_schema.py)
- [test_encounter_api.py](file://backend/tests/test_encounter_api.py)
- [test_patient_triage_flow.py](file://backend/tests/test_patient_triage_flow.py)
- [test_authentication.py](file://backend/tests/test_authentication.py)
- [test_health.py](file://backend/tests/test_health.py)
- [test_inference_readiness.py](file://backend/tests/test_inference_readiness.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [security.py](file://backend/app/core/security.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [entities.py](file://backend/app/models/entities.py)
- [encounter.py](file://backend/app/models/encounter.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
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
This document explains the unit testing strategy for the AI-Powered Emergency Triage System backend. It focuses on pytest-based tests for SQLAlchemy models, Pydantic schemas, and business logic services. It covers test organization patterns, mocking external dependencies (database and repositories), and assertion best practices. It also details validation testing for patient encounters, vital signs, triage data structures, and security components such as password hashing and token validation. The goal is to guide writing isolated tests that cover edge cases, error scenarios, and business rules without requiring a live database.

## Project Structure
The backend tests are organized under backend/tests and target FastAPI endpoints, Pydantic schemas, SQLAlchemy models, and repository/service logic. A global fixture clears dependency overrides between tests to ensure isolation. Tests use FastAPI TestClient for endpoint-level verification and mock repositories or database sessions via dependency overrides.

```mermaid
graph TB
subgraph "Tests"
T1["test_authentication.py"]
T2["test_encounter_api.py"]
T3["test_patient_triage_flow.py"]
T4["test_vital_signs_schema.py"]
T5["test_inference_readiness.py"]
T6["test_models_and_security.py"]
T7["test_health.py"]
C["conftest.py"]
end
subgraph "Application"
S["schemas/emergency.py"]
M["models/entities.py"]
R["repositories/emergency.py"]
D["api/dependencies.py"]
SEC["core/security.py"]
SVC["services/encounter_service.py"]
end
T1 --> D
T1 --> SEC
T2 --> D
T3 --> D
T4 --> S
T5 --> S
T6 --> M
T6 --> SEC
T7 --> D
```

**Diagram sources**
- [test_authentication.py:1-181](file://backend/tests/test_authentication.py#L1-L181)
- [test_encounter_api.py:1-95](file://backend/tests/test_encounter_api.py#L1-L95)
- [test_patient_triage_flow.py:1-123](file://backend/tests/test_patient_triage_flow.py#L1-L123)
- [test_vital_signs_schema.py:1-90](file://backend/tests/test_vital_signs_schema.py#L1-L90)
- [test_inference_readiness.py:1-118](file://backend/tests/test_inference_readiness.py#L1-L118)
- [test_models_and_security.py:1-99](file://backend/tests/test_models_and_security.py#L1-L99)
- [test_health.py:1-32](file://backend/tests/test_health.py#L1-L32)
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)
- [emergency.py:1-591](file://backend/app/repositories/emergency.py#L1-L591)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)
- [encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)

**Section sources**
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)
- [test_encounter_api.py:1-95](file://backend/tests/test_encounter_api.py#L1-L95)
- [test_patient_triage_flow.py:1-123](file://backend/tests/test_patient_triage_flow.py#L1-L123)
- [test_vital_signs_schema.py:1-90](file://backend/tests/test_vital_signs_schema.py#L1-L90)
- [test_inference_readiness.py:1-118](file://backend/tests/test_inference_readiness.py#L1-L118)
- [test_models_and_security.py:1-99](file://backend/tests/test_models_and_security.py#L1-L99)
- [test_health.py:1-32](file://backend/tests/test_health.py#L1-L32)

## Core Components
- Pydantic schemas define validated contracts for patients, visits, triage assessments, vital signs, model versions, predictions, clinical reviews, queue entries, beds, alerts, and notifications. They enforce ranges, enums, and cross-field constraints.
- SQLAlchemy models map to an 18-table PostgreSQL schema under a dedicated schema. Tests assert table names and column presence to maintain persistence contracts.
- Repository layer encapsulates transactional operations with domain errors (e.g., InvalidStateError, ResourceNotFoundError, ConflictError).
- Security module provides password hashing and JWT creation/decoding with strict claim requirements.
- API dependencies handle authentication, authorization, and repository injection; tests override these to isolate behavior.
- Services implement business logic around encounter lifecycle and vital sign snapshots.

**Section sources**
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [emergency.py:1-591](file://backend/app/repositories/emergency.py#L1-L591)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)
- [encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)

## Architecture Overview
The tests exercise three layers:
- Endpoint layer: FastAPI routes invoked via TestClient.
- Dependency layer: Authentication and repository injection overridden for isolation.
- Domain layer: Repositories and services with explicit domain exceptions and state checks.

```mermaid
sequenceDiagram
participant Client as "TestClient"
participant Routes as "FastAPI Routes"
participant Deps as "api/dependencies.py"
participant Repo as "repositories/emergency.py"
participant Sec as "core/security.py"
Client->>Routes : HTTP request
Routes->>Deps : get_repository() / get_current_user()
alt Authenticated path
Deps->>Sec : decode_access_token(token)
Sec-->>Deps : claims
Deps->>Repo : repository method call
Repo-->>Deps : result or domain error
Deps-->>Routes : response
else Unauthenticated
Deps-->>Routes : 401 Unauthorized
end
Routes-->>Client : JSON response
```

**Diagram sources**
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)
- [emergency.py:1-591](file://backend/app/repositories/emergency.py#L1-L591)

## Detailed Component Analysis

### Pydantic Schema Validation: Vital Signs and Triage Readiness
- VitalSignCreate enforces ranges and blood pressure ordering. It exposes a property indicating completeness for inference based on required fields and validation status.
- TriageAssessmentCreate derives readiness from its vital signs list; client-provided ready_for_inference is a deprecated hint and does not override server-side decisions.
- AiPredictionCreate requires a non-empty input snapshot.

```mermaid
flowchart TD
Start(["VitalSignCreate"]) --> CheckBP["Validate systolic >= diastolic"]
CheckBP --> RangeCheck{"All required fields present?"}
RangeCheck --> |No| NotReady["is_complete_for_inference = False"]
RangeCheck --> |Yes| StatusCheck{"validation_status == 'valid'?"}
StatusCheck --> |No| NotReady
StatusCheck --> |Yes| Ready["is_complete_for_inference = True"]
```

**Diagram sources**
- [emergency.py:141-184](file://backend/app/schemas/emergency.py#L141-L184)

**Section sources**
- [test_vital_signs_schema.py:1-90](file://backend/tests/test_vital_signs_schema.py#L1-L90)
- [emergency.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)

### Inference Readiness Evaluation
- The readiness evaluator considers latest vital snapshots, their validation status, and chief complaint presence. Missing or invalid vitals prevent readiness even if a client hint suggests otherwise.

```mermaid
flowchart TD
A["Assessment"] --> B["Inspect latest vital snapshot"]
B --> C{"Snapshot valid and complete?"}
C --> |No| D["ready=False<br/>reasons include missing/incomplete/invalid"]
C --> |Yes| E{"Chief complaint present?"}
E --> |No| D
E --> |Yes| F["ready=True"]
```

**Diagram sources**
- [test_inference_readiness.py:1-118](file://backend/tests/test_inference_readiness.py#L1-L118)
- [emergency.py:191-217](file://backend/app/schemas/emergency.py#L191-L217)

**Section sources**
- [test_inference_readiness.py:1-118](file://backend/tests/test_inference_readiness.py#L1-L118)

### Repository Business Rules and State Guards
- create_prediction enforces that the assessment must be ready for inference before accepting a prediction; otherwise raises a domain error.
- Bed assignment and transitions validate allowed state transitions and resource availability.
- Reviews validate decision consistency with predicted values.

```mermaid
sequenceDiagram
participant Caller as "Caller"
participant Repo as "EmergencyRepository"
participant DB as "Session"
Caller->>Repo : create_prediction(assessment_id, payload)
Repo->>DB : load TriageAssessment
DB-->>Repo : assessment
Repo->>Repo : check ready_for_inference
alt Not ready
Repo-->>Caller : InvalidStateError
else Ready
Repo->>DB : save AiPrediction
Repo-->>Caller : prediction
end
```

**Diagram sources**
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)

**Section sources**
- [test_vital_signs_schema.py:73-89](file://backend/tests/test_vital_signs_schema.py#L73-L89)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)

### Authentication and Token Handling
- Password hashing uses Argon2; verification returns false for wrong passwords or invalid hashes.
- Login flow issues a bearer token with required claims; protected endpoints reject missing or tampered tokens.
- Expired tokens raise a specific authentication error when decoded.

```mermaid
sequenceDiagram
participant Client as "TestClient"
participant Auth as "auth/login"
participant Repo as "FakeAuthRepository"
participant Sec as "core/security.py"
Client->>Auth : POST login {email/username, password}
Auth->>Repo : authenticate(identifier, password)
Repo-->>Auth : user dict or None
alt Success
Auth->>Sec : create_access_token(...)
Sec-->>Auth : token, expires_in
Auth-->>Client : 200 {access_token, user}
else Failure
Auth-->>Client : 401 Unauthorized
end
```

**Diagram sources**
- [test_authentication.py:1-181](file://backend/tests/test_authentication.py#L1-L181)
- [security.py:26-85](file://backend/app/core/security.py#L26-L85)

**Section sources**
- [test_authentication.py:1-181](file://backend/tests/test_authentication.py#L1-L181)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)

### End-to-End Encounter Flow with Mocked Repository
- Tests create a patient, visit, and triage assessment using TestClient while overriding the repository dependency. Assertions verify derived readiness and correct field propagation.

```mermaid
sequenceDiagram
participant TC as "TestClient"
participant Routes as "Encounter Routes"
participant Deps as "get_repository()"
participant Repo as "Fake/CaptureRepository"
TC->>Routes : POST /patients
Routes->>Deps : get_repository()
Deps-->>Routes : Repo
Routes->>Repo : create_patient(payload)
Repo-->>Routes : Patient
TC->>Routes : POST /visits
Routes->>Repo : create_visit(payload)
Repo-->>Routes : Visit
TC->>Routes : POST /visits/{id}/triage-assessments
Routes->>Repo : create_assessment(visit_id, payload)
Repo-->>Routes : Assessment
Routes-->>TC : 201 {ready_for_inference}
```

**Diagram sources**
- [test_encounter_api.py:1-95](file://backend/tests/test_encounter_api.py#L1-L95)
- [test_patient_triage_flow.py:1-123](file://backend/tests/test_patient_triage_flow.py#L1-L123)
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)

**Section sources**
- [test_encounter_api.py:1-95](file://backend/tests/test_encounter_api.py#L1-L95)
- [test_patient_triage_flow.py:1-123](file://backend/tests/test_patient_triage_flow.py#L1-L123)

### Database Health Endpoint with Session Override
- The health endpoint queries database metadata; tests provide a fake session to assert expected schema and version reporting without a real database.

**Section sources**
- [test_health.py:1-32](file://backend/tests/test_health.py#L1-L32)

### Model Persistence Contract Tests
- Tests assert that SQLAlchemy Base metadata maps exactly to the expected operational tables and that key columns exist for core entities like patients, visits, assessments, and vital signs.

**Section sources**
- [test_models_and_security.py:1-99](file://backend/tests/test_models_and_security.py#L1-L99)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)

## Dependency Analysis
- Tests rely on FastAPI’s dependency injection to swap repositories and database sessions.
- conftest ensures dependency_overrides are cleared per test to avoid leakage.
- Authentication depends on settings for secret keys and algorithm configuration; tests monkeypatch settings where needed.

```mermaid
graph LR
Conf["conftest.py"] --> App["FastAPI app"]
App --> Deps["api/dependencies.py"]
Deps --> Repo["repositories/emergency.py"]
Deps --> Sec["core/security.py"]
Tests["backend/tests/*"] --> App
```

**Diagram sources**
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)
- [emergency.py:1-591](file://backend/app/repositories/emergency.py#L1-L591)
- [security.py:1-85](file://backend/app/core/security.py#L1-L85)

**Section sources**
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)
- [dependencies.py:1-83](file://backend/app/api/dependencies.py#L1-L83)

## Performance Considerations
- Keep tests fast by mocking I/O-bound dependencies (database, network). Use lightweight FakeRepository implementations that return SimpleNamespace objects.
- Prefer in-process assertions over heavy fixtures; clear dependency overrides to avoid setup overhead.
- Validate only what is necessary per test to minimize coupling and execution time.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- If tests fail due to leftover dependency overrides, ensure conftest clears them around each test.
- For authentication failures, verify that settings.secret_key and algorithm are set during tests and that tokens are created/decoded with matching parameters.
- When encountering domain errors (InvalidStateError, ResourceNotFoundError, ConflictError), confirm that preconditions (e.g., readiness, existence, availability) are satisfied in test setup.
- For schema validation errors, inspect Pydantic validators and ensure payloads satisfy range and cross-field constraints.

**Section sources**
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)
- [test_authentication.py:1-181](file://backend/tests/test_authentication.py#L1-L181)
- [emergency.py:50-63](file://backend/app/repositories/emergency.py#L50-L63)
- [emergency.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)

## Conclusion
The backend test suite demonstrates robust strategies for isolating behavior, validating contracts, and enforcing business rules without database dependencies. By leveraging FastAPI TestClient, dependency overrides, and carefully designed mocks, tests cover critical paths including authentication, schema validation, inference readiness, and repository state guards. Following these patterns ensures reliable, fast, and maintainable unit tests for the emergency triage system.