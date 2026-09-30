# Integration Testing

<cite>
**Referenced Files in This Document**
- [docker-compose.yml](file://docker-compose.yml)
- [ci.yml](file://.github/workflows/ci.yml)
- [conftest.py](file://backend/tests/conftest.py)
- [test_postgres_integration.py](file://backend/tests/test_postgres_integration.py)
- [test_authentication.py](file://backend/tests/test_authentication.py)
- [test_inference_readiness.py](file://backend/tests/test_inference_readiness.py)
- [inference_readiness.py](file://backend/app/validators/inference_readiness.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [entities.py](file://backend/app/models/entities.py)
- [socket-client.ts](file://frontend/src/lib/realtime/socket-client.ts)
- [useWebSocket.ts](file://frontend/src/lib/hooks/useWebSocket.ts)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [socket-client.test.ts](file://frontend/tests/socket-client.test.ts)
- [realtime-events.test.ts](file://frontend/tests/realtime-events.test.ts)
- [vitest.config.ts](file://frontend/vitest.config.ts)
- [setup.ts](file://frontend/tests/setup.ts)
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
This document provides comprehensive integration testing guidance for the full-stack emergency triage application. It covers:
- API integration between frontend and backend services
- Database integration tests with PostgreSQL
- Third-party service integrations (via mocked dependencies)
- Authentication flows across services
- Data consistency checks and transaction handling
- Real-time features including WebSocket connections, event broadcasting, and multi-user collaboration scenarios
- AI/ML model integration, inference readiness checks, and prediction accuracy validation
- Test utilities for service orchestration, environment setup, and data isolation strategies
- Guidelines for maintaining test suites and debugging integration failures

## Project Structure
The repository is a monorepo with separate frontend and backend components, shared configuration via Docker Compose, and CI pipelines that run targeted tests.

```mermaid
graph TB
subgraph "Frontend"
FE_SRC["src/lib/realtime/socket-client.ts"]
FE_HOOKS["src/lib/hooks/useWebSocket.ts"]
FE_UI["src/components/status-indicators.tsx"]
FE_TESTS["tests/*.test.{ts,tsx}"]
end
subgraph "Backend"
BE_APP["app/main.py"]
BE_REPO["app/repositories/emergency.py"]
BE_VALIDATOR["app/validators/inference_readiness.py"]
BE_MODELS["app/models/entities.py"]
BE_TESTS["tests/*.py"]
end
subgraph "Infrastructure"
DC["docker-compose.yml"]
CI[".github/workflows/ci.yml"]
end
FE_TESTS --> FE_SRC
FE_TESTS --> FE_HOOKS
FE_TESTS --> FE_UI
BE_TESTS --> BE_REPO
BE_TESTS --> BE_VALIDATOR
BE_TESTS --> BE_MODELS
FE_SRC --> DC
FE_HOOKS --> DC
BE_REPO --> DC
CI --> BE_TESTS
CI --> FE_TESTS
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [ci.yml:1-46](file://.github/workflows/ci.yml#L1-L46)
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [status-indicators.tsx:1-57](file://frontend/src/components/status-indicators.tsx#L1-L57)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [ci.yml:1-46](file://.github/workflows/ci.yml#L1-L46)

## Core Components
- Backend FastAPI app with dependency injection and test client usage
- PostgreSQL integration tests using SQLAlchemy engine and session scoping
- Frontend real-time socket client with singleton pattern and ref-counting
- Inference readiness validator ensuring safe AI model inputs
- Repository layer enforcing state constraints before creating AI predictions
- CI pipeline orchestrating backend and frontend test execution

Key responsibilities:
- Ensure API endpoints behave correctly under realistic conditions
- Validate database schema alignment and data persistence
- Verify authentication and authorization flows
- Confirm real-time connection lifecycle and event handling
- Guard AI inference with strict input validation and state checks

**Section sources**
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)
- [test_authentication.py:1-181](file://backend/tests/test_authentication.py#L1-L181)
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)

## Architecture Overview
Integration testing spans multiple layers:
- Frontend uses a shared WebSocket singleton to connect to the backend’s real-time endpoint; tests mock the underlying socket.io-client to validate behavior without a live server
- Backend exposes REST APIs protected by JWT-based authentication; tests use TestClient and dependency overrides to simulate authenticated contexts and external repositories
- Database integration tests run against a live PostgreSQL instance, asserting schema alignment and end-to-end CRUD operations within rolled-back transactions
- AI inference readiness is enforced server-side; repository logic prevents predictions unless assessments are complete and valid

```mermaid
sequenceDiagram
participant FE as "Frontend Tests"
participant WS as "Socket Client"
participant BE as "Backend App"
participant DB as "PostgreSQL"
participant AI as "AI Prediction Repo"
FE->>WS : acquireSocket()
WS-->>FE : connection status updates
FE->>BE : POST /api/v1/auth/login
BE-->>FE : bearer token
FE->>BE : GET /api/v1/patients (with token)
BE->>DB : query patients
DB-->>BE : results
BE-->>FE : patient list
FE->>BE : POST /api/v1/visits/{id}/triage-assessments
BE->>DB : persist assessment + vitals
DB-->>BE : persisted IDs
BE->>AI : create_prediction(assessment_id, payload)
AI-->>BE : success or error
BE-->>FE : response
```

**Diagram sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [test_authentication.py:63-131](file://backend/tests/test_authentication.py#L63-L131)
- [test_postgres_integration.py:41-185](file://backend/tests/test_postgres_integration.py#L41-L185)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)

## Detailed Component Analysis

### PostgreSQL Integration Tests
Strategy:
- Opt-in execution guarded by an environment variable to avoid running against production databases
- Use SQLAlchemy engine inspection to assert mapped models match live schema tables and columns
- Wrap write operations in an outer transaction with savepoints; rollback at the end to ensure data isolation
- Override database dependency to inject a test-scoped session into the FastAPI app
- Exercise full workflows: health check, role lookup, user creation, patient visit creation, triage assessment creation, retrieval, and vital sign verification

```mermaid
flowchart TD
Start(["Start Integration Test"]) --> CheckEnv{"RUN_DATABASE_INTEGRATION_TESTS=1?"}
CheckEnv --> |No| Skip["Skip test"]
CheckEnv --> |Yes| Connect["Connect to PostgreSQL"]
Connect --> Inspect["Inspect live schema vs mapped models"]
Inspect --> AssertSchema{"Schema matches?"}
AssertSchema --> |No| Fail["Fail assertion"]
AssertSchema --> |Yes| BeginTx["Begin outer transaction"]
BeginTx --> InjectDB["Override get_db with test session"]
InjectDB --> HealthCheck["GET /health/database"]
HealthCheck --> CreateData["Create roles/users/patients/visits/assessments"]
CreateData --> ReadBack["Read back entities via API"]
ReadBack --> AssertData{"Assertions pass?"}
AssertData --> |No| Rollback["Rollback transaction"]
AssertData --> |Yes| Rollback
Rollback --> End(["End test"])
```

**Diagram sources**
- [test_postgres_integration.py:19-22](file://backend/tests/test_postgres_integration.py#L19-L22)
- [test_postgres_integration.py:25-39](file://backend/tests/test_postgres_integration.py#L25-L39)
- [test_postgres_integration.py:41-185](file://backend/tests/test_postgres_integration.py#L41-L185)

**Section sources**
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)

### Authentication Flow Integration Tests
Strategy:
- Use TestClient to call login endpoints with both email and username fields
- Mock repository via dependency override to isolate authentication from database
- Validate token issuance, claims decoding, and protection of endpoints
- Verify rejection of invalid credentials, missing identifiers, tampered tokens, and expired tokens

```mermaid
sequenceDiagram
participant T as "TestClient"
participant A as "Auth Endpoint"
participant R as "FakeAuthRepository"
participant S as "Security Module"
T->>A : POST /api/v1/auth/login {username/email, password}
A->>R : authenticate(identifier, password)
R-->>A : user object or None
A->>S : create_access_token(user)
S-->>A : token
A-->>T : {token_type, access_token, expires_in, user}
T->>A : GET /api/v1/patients (Authorization : Bearer token)
A-->>T : 200 OK or 401 Unauthorized
```

**Diagram sources**
- [test_authentication.py:29-50](file://backend/tests/test_authentication.py#L29-L50)
- [test_authentication.py:63-131](file://backend/tests/test_authentication.py#L63-L131)
- [test_authentication.py:152-181](file://backend/tests/test_authentication.py#L152-L181)

**Section sources**
- [test_authentication.py:1-181](file://backend/tests/test_authentication.py#L1-L181)

### Real-Time Features Integration Tests
Strategy:
- Mock socket.io-client to simulate connection lifecycle, event emission, and listener management
- Validate singleton behavior with ref-counting: acquire/release semantics, connection status transitions, and subscriber notifications
- Verify event contract constants align with backend events
- Use Vitest environment and setup to ensure clean DOM and isolated test runs

```mermaid
sequenceDiagram
participant T as "Vitest Test"
participant SC as "Socket Client"
participant UI as "Status Indicators"
T->>SC : resetSocketForTests()
T->>SC : acquireSocket()
SC-->>T : status = "connecting"
T->>SC : emit("connect")
SC-->>T : status = "connected"
T->>UI : render component
UI->>SC : subscribeConnectionStatus(listener)
SC-->>UI : notify connected/disconnected
T->>SC : releaseSocket()
SC-->>T : status = "disconnected"
```

**Diagram sources**
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [status-indicators.tsx:1-57](file://frontend/src/components/status-indicators.tsx#L1-L57)

**Section sources**
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)
- [realtime-events.test.ts:1-85](file://frontend/tests/realtime-events.test.ts#L1-L85)
- [vitest.config.ts:1-17](file://frontend/vitest.config.ts#L1-L17)
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)

### AI/ML Model Integration and Inference Readiness
Strategy:
- Validate inference readiness based on latest vital-sign snapshot completeness and validation status
- Enforce required vital fields and reject incomplete or invalid snapshots
- Prevent AI predictions when assessments are not ready; repository enforces state constraints
- Ensure AI prediction payloads include non-empty input snapshots and adhere to schema constraints

```mermaid
flowchart TD
Start(["Assessment Input"]) --> CheckChief{"Chief complaint present?"}
CheckChief --> |No| MarkMissing["Add reason: chief_complaint_missing"]
CheckChief --> |Yes| LatestVital["Find latest vital_sign"]
LatestVital --> HasVitals{"Any vitals?"}
HasVitals --> |No| AddMissing["Add reason: vital_signs_missing"]
HasVitals --> |Yes| CheckStatus{"validation_status valid?"}
CheckStatus --> |invalid/incomplete| AddInvalid["Add reason: vital_signs_{status}"]
CheckStatus --> |valid| CheckFields["Check required vital fields"]
CheckFields --> AnyMissing{"Any missing fields?"}
AnyMissing --> |Yes| AddFieldMissing["Add reasons: field_missing"]
AnyMissing --> |No| Ready["ready = True"]
AddMissing --> ReadyFalse["ready = False"]
AddInvalid --> ReadyFalse
AddFieldMissing --> ReadyFalse
ReadyFalse --> End(["Return InferenceReadiness"])
Ready --> End
```

**Diagram sources**
- [inference_readiness.py:13-65](file://backend/app/validators/inference_readiness.py#L13-L65)
- [test_inference_readiness.py:49-118](file://backend/tests/test_inference_readiness.py#L49-L118)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)

**Section sources**
- [test_inference_readiness.py:1-118](file://backend/tests/test_inference_readiness.py#L1-L118)
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [entities.py:151-166](file://backend/app/models/entities.py#L151-L166)

### Service Orchestration and Environment Setup
- Docker Compose defines backend and frontend services, exposing ports and environment variables for database connectivity and API URLs
- CI pipeline installs dependencies and runs backend unit and integration tests, plus frontend linting and tests
- Frontend Vitest config sets jsdom environment, includes setup files, and resolves aliases for tests

```mermaid
graph TB
CI[".github/workflows/ci.yml"]
DC["docker-compose.yml"]
VCFG["frontend/vitest.config.ts"]
SETUP["frontend/tests/setup.ts"]
CI --> |"Runs backend tests"| DC
CI --> |"Runs frontend tests"| VCFG
VCFG --> SETUP
```

**Diagram sources**
- [ci.yml:1-46](file://.github/workflows/ci.yml#L1-L46)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [vitest.config.ts:1-17](file://frontend/vitest.config.ts#L1-L17)
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [ci.yml:1-46](file://.github/workflows/ci.yml#L1-L46)
- [vitest.config.ts:1-17](file://frontend/vitest.config.ts#L1-L17)
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)

## Dependency Analysis
- Backend tests depend on FastAPI TestClient and SQLAlchemy engine/session for database interactions
- Frontend tests depend on Vitest, jsdom, and mocking of socket.io-client
- CI pipeline coordinates test execution across services
- Docker Compose orchestrates runtime services for local development and integration testing

```mermaid
graph LR
BE_TESTS["backend/tests/*.py"] --> BE_APP["FastAPI App"]
BE_TESTS --> DB["PostgreSQL"]
FE_TESTS["frontend/tests/*.test.*"] --> FE_WS["socket-client.ts"]
FE_TESTS --> FE_HOOKS["useWebSocket.ts"]
CI[".github/workflows/ci.yml"] --> BE_TESTS
CI --> FE_TESTS
DC["docker-compose.yml"] --> BE_APP
DC --> FE_WS
```

**Diagram sources**
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)
- [ci.yml:1-46](file://.github/workflows/ci.yml#L1-L46)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

**Section sources**
- [ci.yml:1-46](file://.github/workflows/ci.yml#L1-L46)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

## Performance Considerations
- Prefer opt-in database integration tests to avoid slow or flaky runs in default CI
- Use dependency overrides to isolate expensive or external services during tests
- Keep WebSocket tests deterministic by mocking network calls and emitting events explicitly
- Minimize test scope to critical paths; rely on unit tests for fast feedback and integration tests for end-to-end guarantees

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Database integration tests skipped: ensure RUN_DATABASE_INTEGRATION_TESTS=1 is set
- Schema mismatch errors: verify SQLAlchemy Base metadata matches live PostgreSQL schema
- Authentication failures: confirm secret key and token expiration settings in tests; validate token claims
- WebSocket tests failing: reset socket state before each test and clear listeners; verify mock emits expected events
- AI inference readiness false positives: check latest vital-sign snapshot validity and required fields; ensure repository checks are satisfied

**Section sources**
- [test_postgres_integration.py:19-22](file://backend/tests/test_postgres_integration.py#L19-L22)
- [test_postgres_integration.py:25-39](file://backend/tests/test_postgres_integration.py#L25-L39)
- [test_authentication.py:63-131](file://backend/tests/test_authentication.py#L63-L131)
- [socket-client.test.ts:47-54](file://frontend/tests/socket-client.test.ts#L47-L54)
- [inference_readiness.py:35-65](file://backend/app/validators/inference_readiness.py#L35-L65)

## Conclusion
The integration testing strategy combines opt-in database tests, robust authentication coverage, deterministic real-time event validation, and strict AI inference readiness checks. With Docker Compose and CI orchestration, teams can maintain reliable, scalable test suites that validate cross-service contracts, data consistency, and real-time behaviors while keeping performance and isolation in mind.

[No sources needed since this section summarizes without analyzing specific files]