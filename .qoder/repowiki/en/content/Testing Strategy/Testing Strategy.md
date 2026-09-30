# Testing Strategy

<cite>
**Referenced Files in This Document**
- [ci.yml](file://.github/workflows/ci.yml)
- [cd.yml](file://.github/workflows/cd.yml)
- [requirements.txt](file://backend/requirements.txt)
- [conftest.py](file://backend/tests/conftest.py)
- [test_encounter_api.py](file://backend/tests/test_encounter_api.py)
- [test_authentication.py](file://backend/tests/test_authentication.py)
- [test_models_and_security.py](file://backend/tests/test_models_and_security.py)
- [test_postgres_integration.py](file://backend/tests/test_postgres_integration.py)
- [vitest.config.ts](file://frontend/vitest.config.ts)
- [package.json](file://frontend/package.json)
- [setup.ts](file://frontend/tests/setup.ts)
- [shap-waterfall.test.tsx](file://frontend/tests/shap-waterfall.test.tsx)
- [queue-targets.test.ts](file://frontend/tests/queue-targets.test.ts)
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
This document describes the complete testing strategy for the AI-Powered Emergency Triage System across backend (Python/FastAPI), frontend (React/Next.js), and database integration layers. It covers unit tests, API contract tests, authentication flows, schema validation, end-to-end workflows such as patient intake and triage assessment, CI pipelines, coverage expectations, and maintenance guidelines.

## Project Structure
The repository organizes tests by layer:
- Backend tests under backend/tests use pytest with FastAPI TestClient to exercise endpoints and domain logic.
- Frontend tests under frontend/tests use Vitest with jsdom and React Testing Library to validate UI components and business logic modules.
- Integration tests are opt-in against a live PostgreSQL instance behind an environment flag.
- CI runs backend import checks and selected test suites; frontend linting is included in CI.

```mermaid
graph TB
subgraph "Backend Tests"
B1["pytest + TestClient"]
B2["Schema & Security Tests"]
B3["Integration Tests (PostgreSQL)"]
end
subgraph "Frontend Tests"
F1["Vitest + jsdom"]
F2["React Testing Library"]
F3["Business Logic Tests"]
end
subgraph "CI"
C1["GitHub Actions CI"]
end
C1 --> B1
C1 --> F1
B1 --> B2
B1 --> B3
F1 --> F2
F1 --> F3
```

**Section sources**
- [ci.yml:10-27](file://.github/workflows/ci.yml#L10-L27)
- [vitest.config.ts:5-11](file://frontend/vitest.config.ts#L5-L11)
- [package.json:10-18](file://frontend/package.json#L10-L18)

## Core Components
- Backend unit/API tests:
  - Authentication and authorization flows validated via login, token handling, and protected endpoints.
  - Encounter workflow tested through patient, visit, and triage assessment creation, including inference readiness derivation.
  - Schema and model contracts ensure mapped tables match expected operational tables and columns.
- Frontend unit tests:
  - SHAP waterfall component renders correctly with empty and populated features.
  - Queue target evaluation logic validates wait-time thresholds and status labels.
- Database integration tests:
  - Opt-in tests verify schema alignment and persistence of patient, visit, assessment, and vital signs data using a real PostgreSQL instance within a transaction that rolls back on completion.

**Section sources**
- [test_authentication.py:29-50](file://backend/tests/test_authentication.py#L29-L50)
- [test_encounter_api.py:13-57](file://backend/tests/test_encounter_api.py#L13-L57)
- [test_models_and_security.py:28-31](file://backend/tests/test_models_and_security.py#L28-L31)
- [test_postgres_integration.py:19-29](file://backend/tests/test_postgres_integration.py#L19-L29)
- [shap-waterfall.test.tsx:5-41](file://frontend/tests/shap-waterfall.test.tsx#L5-L41)
- [queue-targets.test.ts:8-58](file://frontend/tests/queue-targets.test.ts#L8-L58)

## Architecture Overview
Testing spans multiple layers with clear boundaries:
- Unit tests isolate services and models using mocks or lightweight in-memory constructs.
- API tests drive endpoints via TestClient, overriding dependencies to avoid external systems.
- Integration tests connect to a real database with transactional isolation and rollback.
- Frontend tests render components in jsdom and assert user-visible behavior.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant CI as "GitHub Actions CI"
participant PyTest as "pytest (FastAPI)"
participant Vitest as "Vitest (React)"
participant DB as "PostgreSQL (opt-in)"
Dev->>CI : Push/Pull Request
CI->>PyTest : Install deps and run auth/security tests
CI->>Vitest : Install deps and lint
PyTest-->>CI : Results
Vitest-->>CI : Results
Note over PyTest,DB : Integration tests run only when enabled
Dev->>DB : RUN_DATABASE_INTEGRATION_TESTS=1
DB-->>Dev : Pass/Fail
```

**Diagram sources**
- [ci.yml:10-27](file://.github/workflows/ci.yml#L10-L27)
- [test_postgres_integration.py:19-22](file://backend/tests/test_postgres_integration.py#L19-L22)

**Section sources**
- [ci.yml:10-27](file://.github/workflows/ci.yml#L10-L27)
- [test_postgres_integration.py:19-22](file://backend/tests/test_postgres_integration.py#L19-L22)

## Detailed Component Analysis

### Backend Authentication and Authorization Tests
- Purpose: Validate password hashing, login acceptance of email/username, bearer token issuance, protected endpoint access, tampered/expired token rejection, and current-user resolution.
- Mocking strategy: A fake repository implements authentication and user retrieval; dependency overrides inject it into the app for each test.
- Data management: JWT secret and expiration are patched per test to ensure deterministic tokens.

```mermaid
sequenceDiagram
participant Client as "TestClient"
participant App as "FastAPI App"
participant Repo as "FakeAuthRepository"
participant Sec as "Security Module"
Client->>App : POST /api/v1/auth/login
App->>Repo : authenticate(identifier, password)
Repo-->>App : User object or None
App->>Sec : create_access_token(user)
Sec-->>App : token
App-->>Client : {token_type, access_token, expires_in, user}
Client->>App : GET /api/v1/patients (with Bearer token)
App->>Sec : decode_access_token(token)
Sec-->>App : claims
App-->>Client : 200 []
```

**Diagram sources**
- [test_authentication.py:63-80](file://backend/tests/test_authentication.py#L63-L80)
- [test_authentication.py:118-131](file://backend/tests/test_authentication.py#L118-L131)
- [test_authentication.py:152-180](file://backend/tests/test_authentication.py#L152-L180)

**Section sources**
- [test_authentication.py:29-50](file://backend/tests/test_authentication.py#L29-L50)
- [test_authentication.py:53-180](file://backend/tests/test_authentication.py#L53-L180)

### Backend Encounter Workflow Tests
- Purpose: Ensure creating a patient, visit, and triage assessment returns correct status codes and derives inference readiness based on provided vital signs.
- Mocking strategy: A CaptureRepository intercepts repository calls and records created objects without touching a database.
- Assertions: Status codes and derived fields like ready_for_inference are verified.

```mermaid
flowchart TD
Start(["Start"]) --> CreatePatient["POST /api/v1/patients"]
CreatePatient --> CreateVisit["POST /api/v1/visits"]
CreateVisit --> CreateAssessment["POST /api/v1/visits/{id}/triage-assessments"]
CreateAssessment --> CheckReadiness{"ready_for_inference derived?"}
CheckReadiness --> |Yes| AssertTrue["Assert True"]
CheckReadiness --> |No| Fail["Fail assertion"]
AssertTrue --> End(["End"])
Fail --> End
```

**Diagram sources**
- [test_encounter_api.py:54-95](file://backend/tests/test_encounter_api.py#L54-L95)

**Section sources**
- [test_encounter_api.py:13-57](file://backend/tests/test_encounter_api.py#L13-L57)
- [test_encounter_api.py:54-95](file://backend/tests/test_encounter_api.py#L54-L95)

### Backend Model and Security Contract Tests
- Purpose: Verify that SQLAlchemy models map to expected operational tables and required columns exist for patients, visits, assessments, and vital signs. Also confirm password hashing uses Argon2.
- Approach: Inspect Base.metadata and openapi paths to ensure API surface matches persistence contracts.

```mermaid
classDiagram
class ModelsContract {
+tables_expected : set
+columns_patient : set
+columns_visit : set
+columns_assessment : set
+columns_vitals : set
}
class SecurityContract {
+hash_password()
+verify_password()
}
ModelsContract <.. SecurityContract : "used by tests"
```

**Diagram sources**
- [test_models_and_security.py:28-31](file://backend/tests/test_models_and_security.py#L28-L31)
- [test_models_and_security.py:34-41](file://backend/tests/test_models_and_security.py#L34-L41)
- [test_models_and_security.py:44-99](file://backend/tests/test_models_and_security.py#L44-L99)

**Section sources**
- [test_models_and_security.py:28-99](file://backend/tests/test_models_and_security.py#L28-L99)

### Backend PostgreSQL Integration Tests
- Purpose: Confirm schema alignment between SQLAlchemy models and live PostgreSQL, and validate full CRUD-like flows for patient, visit, assessment, and vital signs within a transaction that rolls back.
- Isolation: Uses a single outer transaction with savepoints; dependency overrides inject a session-scoped database connection.
- Gate: Opt-in via environment variable to prevent accidental writes during normal CI.

```mermaid
sequenceDiagram
participant Test as "Integration Test"
participant App as "FastAPI App"
participant DB as "PostgreSQL"
Test->>DB : Begin outer transaction
Test->>App : Override get_db with scoped Session
App->>DB : Health check (/health/database)
Test->>App : POST /api/v1/patients
App->>DB : Insert patient
Test->>App : POST /api/v1/visits
App->>DB : Insert visit
Test->>App : POST /api/v1/visits/{id}/triage-assessments
App->>DB : Insert assessment + vitals
Test->>App : GET resources to verify
Test->>DB : Rollback outer transaction
```

**Diagram sources**
- [test_postgres_integration.py:25-39](file://backend/tests/test_postgres_integration.py#L25-L39)
- [test_postgres_integration.py:41-185](file://backend/tests/test_postgres_integration.py#L41-L185)

**Section sources**
- [test_postgres_integration.py:19-22](file://backend/tests/test_postgres_integration.py#L19-L22)
- [test_postgres_integration.py:25-185](file://backend/tests/test_postgres_integration.py#L25-L185)

### Frontend Vitest Configuration and Setup
- Environment: jsdom for DOM APIs.
- Setup file: Registers jest-dom matchers and ensures cleanup after each test to keep DOM isolated.
- Include pattern: All files matching tests/**/*.test.{ts,tsx}.

```mermaid
flowchart TD
VCfg["Vitest Config"] --> Env["jsdom environment"]
VCfg --> Setup["tests/setup.ts"]
VCfg --> Include["Include pattern"]
Setup --> RTL["@testing-library/react cleanup"]
```

**Diagram sources**
- [vitest.config.ts:5-11](file://frontend/vitest.config.ts#L5-L11)
- [setup.ts:1-9](file://frontend/tests/setup.ts#L1-L9)

**Section sources**
- [vitest.config.ts:5-11](file://frontend/vitest.config.ts#L5-L11)
- [setup.ts:1-9](file://frontend/tests/setup.ts#L1-L9)

### Frontend Component Tests: SHAP Waterfall
- Purpose: Validate rendering of empty explanations, predicted ESI display, confidence percentage, feature list, base value, and total contribution calculations.
- Approach: Render component with controlled props and assert visible text content.

```mermaid
flowchart TD
R1["Render ShapWaterfall with empty features"] --> A1["Assert explanation message present"]
R2["Render with features and confidence"] --> A2["Assert predicted ESI and confidence"]
R3["Render with multiple features"] --> A3["Assert base value, features, total contribution"]
```

**Diagram sources**
- [shap-waterfall.test.tsx:5-41](file://frontend/tests/shap-waterfall.test.tsx#L5-L41)

**Section sources**
- [shap-waterfall.test.tsx:5-41](file://frontend/tests/shap-waterfall.test.tsx#L5-L41)

### Frontend Business Logic Tests: Queue Targets
- Purpose: Validate ESI wait targets, evaluateWait logic for immediate/on_track/at_risk/breached states, and presence of localized labels.
- Approach: Import module functions and assert numerical relationships and state transitions.

```mermaid
flowchart TD
Q1["ESI_WAIT_TARGETS[1] == 0"] --> P1["Immediate for ESI 1"]
Q2["evaluateWait(2, 5) -> on_track"] --> P2["Remaining minutes computed"]
Q3["evaluateWait(2, 12) -> at_risk"] --> P3["Threshold at 80%"]
Q4["evaluateWait(3, 75) -> breached"] --> P4["Over-by minutes computed"]
```

**Diagram sources**
- [queue-targets.test.ts:8-58](file://frontend/tests/queue-targets.test.ts#L8-L58)

**Section sources**
- [queue-targets.test.ts:8-58](file://frontend/tests/queue-targets.test.ts#L8-L58)

## Dependency Analysis
- Backend test dependencies:
  - pytest and httpx are declared in requirements for running tests and making HTTP requests via TestClient.
  - FastAPI TestClient drives endpoints without starting a server process.
- Frontend test dependencies:
  - Vitest, jsdom, and React Testing Library provide unit testing infrastructure for React components and utilities.
- CI pipeline:
  - Runs Python import verification and specific backend test files.
  - Installs Node dependencies and runs linting for the frontend.

```mermaid
graph LR
Req["backend/requirements.txt"] --> PyTest["pytest + httpx"]
NPM["frontend/package.json"] --> Vitest["Vitest + jsdom + RTL"]
CI[".github/workflows/ci.yml"] --> RunTests["Run backend/frontend tests/lint"]
```

**Diagram sources**
- [requirements.txt:11-12](file://backend/requirements.txt#L11-L12)
- [package.json:39-55](file://frontend/package.json#L39-L55)
- [ci.yml:10-47](file://.github/workflows/ci.yml#L10-L47)

**Section sources**
- [requirements.txt:11-12](file://backend/requirements.txt#L11-L12)
- [package.json:39-55](file://frontend/package.json#L39-L55)
- [ci.yml:10-47](file://.github/workflows/ci.yml#L10-L47)

## Performance Considerations
- Prefer unit tests over integration tests for speed; integration tests are opt-in to avoid slow DB setup in standard CI.
- Use dependency overrides to avoid network calls and heavy I/O in unit tests.
- Keep test datasets minimal and deterministic; generate unique identifiers where needed to avoid collisions.
- For frontend tests, limit re-renders and mock asynchronous operations to reduce flakiness and execution time.

## Troubleshooting Guide
- Backend:
  - If dependency overrides persist across tests, ensure autouse fixtures clear overrides before/after each test.
  - Authentication failures often stem from incorrect secrets or expired tokens; patch settings in fixtures for deterministic behavior.
- Frontend:
  - If DOM state leaks between tests, rely on the setup file’s cleanup hook to reset the environment.
  - Missing globals in Vitest require explicit imports for testing libraries.
- Integration:
  - If integration tests fail due to schema mismatch, inspect table/column sets and ensure migrations are applied to the test database.
  - Ensure the environment variable enabling integration tests is set; otherwise tests will be skipped.

**Section sources**
- [conftest.py:6-10](file://backend/tests/conftest.py#L6-L10)
- [test_authentication.py:44-50](file://backend/tests/test_authentication.py#L44-L50)
- [setup.ts:1-9](file://frontend/tests/setup.ts#L1-L9)
- [test_postgres_integration.py:19-22](file://backend/tests/test_postgres_integration.py#L19-L22)

## Conclusion
The testing strategy combines fast, isolated unit tests with targeted API contract tests and opt-in database integration tests. Frontend tests focus on component rendering and business logic correctness. CI enforces basic quality gates by running backend tests and frontend linting. To strengthen reliability, consider expanding CI to include frontend tests, adding coverage reporting, and introducing end-to-end tests for critical workflows like patient intake and triage assessment.

## Appendices

### Continuous Integration and Quality Gates
- CI jobs:
  - Backend: installs Python dependencies, verifies import, and runs authentication/security/inference readiness tests.
  - Frontend: installs Node dependencies and runs linting.
- CD placeholder:
  - Deployment pipeline is a placeholder awaiting configuration.

```mermaid
flowchart TD
PR["Pull Request"] --> CI["CI Job"]
CI --> Backend["Run backend tests"]
CI --> Frontend["Lint frontend"]
Backend --> Gate{"Pass?"}
Frontend --> Gate
Gate --> |Yes| Merge["Allow merge"]
Gate --> |No| Fix["Fix issues"]
```

**Diagram sources**
- [ci.yml:10-47](file://.github/workflows/ci.yml#L10-L47)
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

**Section sources**
- [ci.yml:10-47](file://.github/workflows/ci.yml#L10-L47)
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

### Guidelines for Writing Effective Tests
- Backend:
  - Use TestClient to hit endpoints; override dependencies to isolate external systems.
  - Keep assertions focused on status codes, response shapes, and derived business values.
  - Patch configuration (e.g., JWT secrets) to ensure deterministic behavior.
- Frontend:
  - Render components with realistic props; assert visible text and interactions.
  - Use jsdom environment and ensure cleanup to avoid cross-test pollution.
  - Test pure logic modules directly without UI overhead.
- Integration:
  - Wrap writes in transactions and roll back to maintain a clean database state.
  - Gate integration tests behind environment variables to control execution cost.

### Maintaining Test Suites
- Organize tests by feature and layer; co-locate tests with source where practical.
- Regularly review and update tests when schemas or APIs change.
- Add regression tests for critical failure modes (e.g., invalid payloads, unauthorized access).
- Keep test data minimal and generated deterministically.

### Debugging Test Failures
- Backend:
  - Print or log request/response bodies when assertions fail; inspect dependency overrides.
  - Validate that fixtures clear overrides to prevent leakage.
- Frontend:
  - Use console logs sparingly; prefer assertions on rendered output.
  - Check setup file for missing globals or incomplete cleanup.
- Integration:
  - Verify database schema and migration state; ensure environment flags are set.
  - Inspect transaction boundaries and session lifecycles.