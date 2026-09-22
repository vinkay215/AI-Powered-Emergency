# Database Integration Tests

<cite>
**Referenced Files in This Document**
- [test_postgres_integration.py](file://backend/tests/test_postgres_integration.py)
- [database.py](file://backend/app/core/database.py)
- [config.py](file://backend/app/core/config.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [002_patient_encounter_api.sql](file://database/migrations/002_patient_encounter_api.sql)
- [001_ed_seed.sql](file://database/seed/001_ed_seed.sql)
- [docker-compose.yml](file://docker-compose.yml)
- [conftest.py](file://backend/tests/conftest.py)
- [health.py](file://backend/app/api/health.py)
- [entities.py](file://backend/app/models/entities.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [requirements.txt](file://backend/requirements.txt)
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
This document provides comprehensive guidance for database integration testing with PostgreSQL in the AI-Powered Emergency project. It covers strategies for validating migrations and schema, ensuring data integrity, testing transaction handling, connection pooling, concurrent operations, complex queries, stored procedures/functions (via views), entity relationships, foreign key constraints, and test environment setup using Docker. It also includes guidelines for performance testing, indexing effectiveness, backup/recovery scenarios, and rollback procedures.

## Project Structure
The repository organizes database-related code and tests across several directories:
- Backend application code defines SQLAlchemy models, database configuration, and API endpoints that interact with PostgreSQL.
- Migrations define the live schema and indexes; seed scripts provide baseline data.
- Tests include opt-in integration tests against a real PostgreSQL instance, plus unit-style tests that mock database access.
- Docker Compose orchestrates services and exposes environment variables for database connectivity.

```mermaid
graph TB
subgraph "Backend"
A["API Endpoints<br/>encounters.py"]
B["Database Layer<br/>database.py"]
C["Models<br/>entities.py"]
D["Config<br/>config.py"]
E["Health Endpoint<br/>health.py"]
end
subgraph "PostgreSQL"
F["Schema & Indexes<br/>migrations/*.sql"]
G["Seed Data<br/>seed/*.sql"]
end
subgraph "Tests"
H["Integration Tests<br/>test_postgres_integration.py"]
I["Unit-style DB Health Test<br/>test_health.py"]
J["Pytest Config<br/>conftest.py"]
end
subgraph "Runtime"
K["Docker Compose<br/>docker-compose.yml"]
end
H --> A
A --> B
B --> C
B --> D
E --> B
H --> F
H --> G
K --> B
K --> F
```

**Diagram sources**
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [health.py:1-47](file://backend/app/api/health.py#L1-L47)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)
- [test_health.py:1-32](file://backend/tests/test_health.py#L1-L32)
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)
- [test_health.py:1-32](file://backend/tests/test_health.py#L1-L32)
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)

## Core Components
- Database engine and session management: The application uses SQLAlchemy to connect to PostgreSQL with connection pool tuning and search path configuration. Sessions are request-scoped and rolled back on exceptions.
- Configuration: Settings load from environment files and expose a safe SQLAlchemy URL builder. The default schema is enforced via settings and connection arguments.
- Models: Declarative ORM mappings define entities such as Patient, EdVisit, TriageAssessment, VitalSign, and related tables, all scoped to the configured schema.
- Health endpoint: Validates database connectivity and ensures the connected schema matches the expected one.
- Integration tests: Opt-in tests run against a live PostgreSQL instance, validate schema alignment, and exercise full CRUD flows through the API while rolling back changes.

**Section sources**
- [database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [health.py:1-47](file://backend/app/api/health.py#L1-L47)
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)

## Architecture Overview
The integration testing architecture connects FastAPI endpoints to SQLAlchemy sessions bound to a PostgreSQL instance. Tests can either use a real database or mock sessions. The health endpoint serves as a probe to verify connectivity and schema correctness.

```mermaid
sequenceDiagram
participant Test as "Test Client"
participant API as "FastAPI App"
participant Health as "Health Endpoint"
participant DB as "SQLAlchemy Session"
participant PG as "PostgreSQL"
Test->>API : GET /health/database
API->>DB : execute(SELECT current_database(), current_schema(), server_version)
DB->>PG : Query
PG-->>DB : Row {database, schema, version}
DB-->>API : Row
API->>API : Validate schema == settings.postgres_schema
API-->>Test : JSON {status, database, schema, postgres_version}
```

**Diagram sources**
- [health.py:20-47](file://backend/app/api/health.py#L20-L47)
- [database.py:33-42](file://backend/app/core/database.py#L33-L42)
- [config.py:30-49](file://backend/app/core/config.py#L30-L49)

## Detailed Component Analysis

### Schema Validation and Migration Testing
- Strategy: Compare mapped table names and columns against the live PostgreSQL schema using SQLAlchemy inspector. Assert equality to detect drift between models and migrations.
- Scope: Validate both table presence and column-level details within the configured schema.
- Execution: Run only when an environment flag enables integration tests, preventing accidental writes to production-like databases.

```mermaid
flowchart TD
Start(["Start"]) --> Inspect["Inspect live tables and columns"]
Inspect --> Compare{"Mapped tables/columns match live?"}
Compare --> |Yes| Pass["Pass schema validation"]
Compare --> |No| Fail["Fail with mismatch details"]
Pass --> End(["End"])
Fail --> End
```

**Diagram sources**
- [test_postgres_integration.py:25-39](file://backend/tests/test_postgres_integration.py#L25-L39)
- [entities.py:31-33](file://backend/app/models/entities.py#L31-L33)

**Section sources**
- [test_postgres_integration.py:25-39](file://backend/tests/test_postgres_integration.py#L25-L39)
- [entities.py:31-33](file://backend/app/models/entities.py#L31-L33)

### Data Integrity and Entity Relationship Testing
- Strategy: Use the API to create a patient, visit, triage assessment, and vital signs, then read them back to assert referential integrity and correct associations.
- Focus: Verify foreign key relationships (e.g., visit belongs to patient, assessment belongs to visit, vitals belong to assessment) and ensure cascading behaviors and constraints hold.
- Isolation: Wrap writes in an outer transaction and roll back at the end to keep the database clean.

```mermaid
sequenceDiagram
participant T as "Test"
participant API as "Encounter Endpoints"
participant S as "Service"
participant DB as "Session"
participant PG as "PostgreSQL"
T->>API : POST /api/v1/patients
API->>S : Create patient
S->>DB : INSERT patients
DB->>PG : Persist
PG-->>DB : patient_id
DB-->>S : Patient
S-->>API : Response
API-->>T : 201 Created
T->>API : POST /api/v1/visits
API->>S : Create visit (patient_id FK)
S->>DB : INSERT ed_visits
DB->>PG : Persist
PG-->>DB : visit_id
DB-->>S : Visit
S-->>API : Response
API-->>T : 201 Created
T->>API : POST /api/v1/visits/{id}/triage-assessments
API->>S : Create assessment (visit_id FK)
S->>DB : INSERT triage_assessments
DB->>PG : Persist
PG-->>DB : assessment_id
DB-->>S : Assessment
S-->>API : Response
API-->>T : 201 Created
T->>API : GET /api/v1/triage-assessments/{id}/vital-signs
API->>S : Read vitals (assessment_id FK)
S->>DB : SELECT vital_signs WHERE assessment_id = ?
DB->>PG : Query
PG-->>DB : Vitals[]
DB-->>S : List
S-->>API : Response
API-->>T : 200 OK
```

**Diagram sources**
- [test_postgres_integration.py:41-185](file://backend/tests/test_postgres_integration.py#L41-L185)
- [entities.py:64-134](file://backend/app/models/entities.py#L64-L134)

**Section sources**
- [test_postgres_integration.py:41-185](file://backend/tests/test_postgres_integration.py#L41-L185)
- [entities.py:64-134](file://backend/app/models/entities.py#L64-L134)

### Transaction Handling and Rollback
- Strategy: Open an outer transaction around the entire test flow and explicitly roll it back after assertions. This ensures no residual data affects subsequent tests.
- Implementation: Use SQLAlchemy’s connection.begin() and Session with autoflush disabled and join_transaction_mode set to create savepoints for nested operations.

```mermaid
flowchart TD
Begin(["Begin Test"]) --> Txn["Begin Outer Transaction"]
Txn --> Ops["Perform API calls and DB writes"]
Ops --> Asserts{"Assertions pass?"}
Asserts --> |Yes| Rollback["Rollback Transaction"]
Asserts --> |No| Rollback
Rollback --> Cleanup["Close Session and Connection"]
Cleanup --> End(["End"])
```

**Diagram sources**
- [test_postgres_integration.py:41-55](file://backend/tests/test_postgres_integration.py#L41-L55)
- [test_postgres_integration.py:180-185](file://backend/tests/test_postgres_integration.py#L180-L185)

**Section sources**
- [test_postgres_integration.py:41-55](file://backend/tests/test_postgres_integration.py#L41-L55)
- [test_postgres_integration.py:180-185](file://backend/tests/test_postgres_integration.py#L180-L185)

### Connection Pooling and Concurrency
- Strategy: Configure connection pool parameters (pre-ping and recycle) to maintain healthy connections under load. For concurrency testing, run multiple parallel tests or requests and observe pool behavior and error rates.
- Notes: The engine sets pool_pre_ping and pool_recycle to mitigate stale connections. Tests should be isolated per process or use separate schemas/databases to avoid contention.

```mermaid
classDiagram
class Engine {
+pool_pre_ping
+pool_recycle
+connect_args
}
class SessionLocal {
+autoflush
+expire_on_commit
}
Engine --> SessionLocal : "creates sessions"
```

**Diagram sources**
- [database.py:15-30](file://backend/app/core/database.py#L15-L30)

**Section sources**
- [database.py:15-30](file://backend/app/core/database.py#L15-L30)

### Complex Queries and Views
- Strategy: Validate views and complex queries by asserting their outputs through API responses or direct reads. The initial migration defines a dashboard view aggregating visits, predictions, decisions, beds, and queue entries.
- Approach: Use integration tests to query endpoints that rely on these views or run ad-hoc SQL checks to ensure correctness and performance.

```mermaid
graph LR
A["Emergency Visits"] --> V["Dashboard View"]
B["Patients"] --> V
C["Triage Predictions"] --> V
D["Triage Decisions"] --> V
E["Bed Assignments"] --> V
F["Beds"] --> V
G["Queue Entries"] --> V
```

**Diagram sources**
- [001_initial_ed_schema.sql:175-211](file://database/migrations/001_initial_ed_schema.sql#L175-L211)

**Section sources**
- [001_initial_ed_schema.sql:175-211](file://database/migrations/001_initial_ed_schema.sql#L175-L211)

### Stored Procedures and Functions
- Strategy: While no explicit functions/procedures are present in the provided files, any PL/pgSQL routines should be tested similarly to views: invoke them via SQL statements in tests and assert results. Ensure they respect transactions and constraints.

[No sources needed since this section provides general guidance]

### Test Environment Setup with Docker and Seeding
- Strategy: Use Docker Compose to run backend and frontend services. Provide environment variables for PostgreSQL host, port, database name, user, password, and schema. Seed baseline data using provided SQL scripts before running integration tests.
- Isolation: Prefer dedicated test databases or schemas per test run to avoid cross-test contamination.

```mermaid
graph TB
DC["docker-compose.yml"] --> BE["Backend Service"]
DC --> FE["Frontend Service"]
BE --> ENV["Environment Variables"]
ENV --> PG["PostgreSQL Instance"]
PG --> MIG["Migrations"]
PG --> SEED["Seed Data"]
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)

### Test Data Isolation and Seeding Strategies
- Strategy: Seed roles and beds to support role-based access and bed assignment workflows. Use unique identifiers (UUIDs) and timestamps to avoid collisions.
- Isolation: Combine seeding with per-test transactions and rollbacks to ensure each test starts from a known state without side effects.

**Section sources**
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)
- [test_postgres_integration.py:41-55](file://backend/tests/test_postgres_integration.py#L41-L55)

### Testing Foreign Key Constraints and Consistency
- Strategy: Rely on PostgreSQL constraints to enforce referential integrity. Integration tests should attempt invalid operations (e.g., creating records with missing referenced entities) and assert failures where appropriate.
- Focus: Ensure cascade behaviors (e.g., ON DELETE CASCADE) work as expected for dependent records like vital signs and assessments.

**Section sources**
- [001_initial_ed_schema.sql:67-141](file://database/migrations/001_initial_ed_schema.sql#L67-L141)
- [entities.py:64-134](file://backend/app/models/entities.py#L64-L134)

### Testing Backup/Recovery and Rollback Procedures
- Strategy: For backup/recovery, export schema and data using pg_dump and restore into a test database. Validate recovery by running schema validation and integration tests against the restored instance.
- Rollback: Use migration tools (e.g., Alembic) to revert changes and confirm tests still pass. Ensure seed data aligns with the target migration state.

[No sources needed since this section provides general guidance]

## Dependency Analysis
The following diagram shows how components depend on each other during integration testing and runtime.

```mermaid
graph TB
T["Integration Tests<br/>test_postgres_integration.py"] --> A["API Endpoints<br/>encounters.py"]
A --> Svc["Services"]
Svc --> DB["Session<br/>database.py"]
DB --> CFG["Config<br/>config.py"]
DB --> MODELS["Models<br/>entities.py"]
A --> HEALTH["Health Endpoint<br/>health.py"]
HEALTH --> DB
MODELS --> SCHEMA["Schema<br/>migrations/*.sql"]
T --> SEED["Seed Data<br/>seed/*.sql"]
RUNTIME["Docker Compose<br/>docker-compose.yml"] --> DB
```

**Diagram sources**
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [health.py:1-47](file://backend/app/api/health.py#L1-L47)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

**Section sources**
- [test_postgres_integration.py:1-185](file://backend/tests/test_postgres_integration.py#L1-L185)
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [health.py:1-47](file://backend/app/api/health.py#L1-L47)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

## Performance Considerations
- Indexing: Validate indexes defined in migrations (e.g., on visit_id, recorded_at, status) to ensure queries perform well under load. Use EXPLAIN ANALYZE in tests to check execution plans for critical paths.
- Connection Pool: Monitor pool usage and tune pool size/recycle based on workload. Pre-ping helps detect dead connections early.
- Query Optimization: Add targeted indexes for frequent filters and joins. Avoid N+1 queries by using eager loading where appropriate.
- Concurrency: Run parallel tests cautiously; isolate databases/schemas to prevent lock contention.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Health endpoint failures: If /health/database returns 503, check database connectivity and schema mismatch errors. Ensure settings.postgres_schema matches the connected schema.
- Schema mismatches: If model-to-schema validation fails, review migrations and model definitions to align table/column names and types.
- Test isolation issues: Ensure dependency overrides are cleared between tests to avoid leaking state.

**Section sources**
- [health.py:20-47](file://backend/app/api/health.py#L20-L47)
- [test_health.py:21-32](file://backend/tests/test_health.py#L21-L32)
- [conftest.py:6-11](file://backend/tests/conftest.py#L6-L11)

## Conclusion
The project implements robust integration testing practices for PostgreSQL, including schema validation, transactional test flows, and health probes. By combining Docker-based environments, migrations, seed data, and careful test isolation, teams can confidently validate database behavior, constraints, and performance characteristics. Extending tests to cover backups, rollbacks, and advanced query patterns will further strengthen reliability.

## Appendices

### Environment Variables and Configuration
- Database connection: Host, port, database, user, password, and schema are loaded from environment files and passed to the engine.
- Application name and search path: Set via connect_args to route queries to the intended schema.

**Section sources**
- [config.py:30-49](file://backend/app/core/config.py#L30-L49)
- [database.py:15-23](file://backend/app/core/database.py#L15-L23)

### Dependencies
- Core libraries include FastAPI, SQLAlchemy, psycopg, Pydantic, Alembic, pytest, and httpx.

**Section sources**
- [requirements.txt:1-13](file://backend/requirements.txt#L1-L13)