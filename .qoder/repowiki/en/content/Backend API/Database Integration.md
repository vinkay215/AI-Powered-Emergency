# Database Integration

<cite>
**Referenced Files in This Document**
- [database.py](file://backend/app/database.py)
- [core/database.py](file://backend/app/core/database.py)
- [core/config.py](file://backend/app/core/config.py)
- [models/entities.py](file://backend/app/models/entities.py)
- [models/encounter.py](file://backend/app/models/encounter.py)
- [repositories/emergency.py](file://backend/app/repositories/emergency.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [002_patient_encounter_api.sql](file://database/migrations/002_patient_encounter_api.sql)
- [001_ed_seed.sql](file://database/seed/001_ed_seed.sql)
- [DATABASE_SCHEMA.md](file://docs/database/DATABASE_SCHEMA.md)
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
This document explains how the project integrates PostgreSQL with SQLAlchemy ORM for data access, focusing on connection pooling, transaction management, session handling, repository pattern usage, model definitions, migrations, seeding, query optimization, indexing, performance monitoring, and operational procedures such as backup, recovery, and troubleshooting.

The codebase uses two layers of database configuration:
- A legacy-style module-level engine and session factory at backend/app/database.py
- A production-oriented engine and request-scoped session generator at backend/app/core/database.py that sets search path and application name per connection

Models are defined both as a comprehensive mapping to an existing 18-table schema (backend/app/models/entities.py) and as a focused set of models for the Patient Encounter API (backend/app/models/encounter.py). Data access is implemented via a domain-focused repository (backend/app/repositories/emergency.py) that encapsulates transactions, validation, auditing, and concurrency control.

## Project Structure
The database integration spans configuration, engine/session setup, ORM models, repositories, and SQL migrations/seeds:

- Configuration: environment-driven settings and URL construction
- Engine and sessions: connection pooling and request-scoped sessions
- Models: declarative mappings for core ED entities and encounter API entities
- Repositories: transactional data access with audit logging and state transitions
- Migrations and seeds: DDL scripts and seed data for roles and beds

```mermaid
graph TB
subgraph "Configuration"
CFG["core/config.py"]
end
subgraph "Database Layer"
ENG1["app/database.py<br/>Engine + SessionLocal"]
ENG2["app/core/database.py<br/>Engine + get_db()"]
end
subgraph "Models"
M1["models/entities.py<br/>Full ED schema mapping"]
M2["models/encounter.py<br/>Encounter API models"]
end
subgraph "Data Access"
R["repositories/emergency.py<br/>EmergencyRepository"]
end
subgraph "Schema & Data"
S1["migrations/001_initial_ed_schema.sql"]
S2["migrations/002_patient_encounter_api.sql"]
SD["seed/001_ed_seed.sql"]
end
CFG --> ENG1
CFG --> ENG2
ENG1 --> M2
ENG2 --> M1
M1 --> R
M2 --> R
R --> S1
R --> S2
R --> SD
```

**Diagram sources**
- [core/config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [database.py:11-24](file://backend/app/database.py#L11-L24)
- [core/database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [models/entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [repositories/emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)

**Section sources**
- [core/config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [database.py:11-24](file://backend/app/database.py#L11-L24)
- [core/database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [models/entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [repositories/emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)

## Core Components
- Connection pooling and engine configuration:
  - Legacy module: creates engine with pool_pre_ping enabled and a sessionmaker with autoflush disabled and expire_on_commit disabled.
  - Production module: creates engine with pool_pre_ping, pool_recycle, and connect_args to set search_path and application_name; exposes a request-scoped session generator that rolls back on exceptions and always closes the session.
- Settings:
  - Environment-based configuration builds a safe SQLAlchemy URL using drivername, host, port, database, username, and password.
- Models:
  - Full ED schema mapping under a dedicated schema with UUID primary keys, JSONB fields, timestamps, and foreign keys.
  - Encounter API models define relationships and cascades for patient encounters, vital signs, symptoms, predictions, queue entries, and audit logs.
- Repository:
  - Encapsulates all write operations with explicit commit/flush, integrity error handling, audit logging, and concurrency-safe bed assignment using row-level locking.

**Section sources**
- [database.py:11-24](file://backend/app/database.py#L11-L24)
- [core/database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [core/config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [models/entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [repositories/emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)

## Architecture Overview
The system separates concerns across configuration, database layer, models, and repositories:

- Configuration provides environment-driven settings and constructs a secure database URL.
- The database layer initializes engines and session factories, with one providing request-scoped sessions and robust rollback semantics.
- Models map to existing tables and define relationships and constraints.
- Repositories implement business logic around data access, including transaction boundaries, validation, auditing, and concurrency controls.

```mermaid
sequenceDiagram
participant Client as "API / Service"
participant Repo as "EmergencyRepository"
participant DB as "SQLAlchemy Session"
participant PG as "PostgreSQL"
Client->>Repo : create_visit(payload)
Repo->>DB : add(EdVisit), flush()
Repo->>DB : _audit("ED_VISIT_CREATED", ...)
Repo->>DB : commit()
DB-->>PG : INSERT ed_visits, INSERT audit_events
PG-->>DB : OK
DB-->>Repo : success
Repo-->>Client : EdVisit object
```

**Diagram sources**
- [repositories/emergency.py:217-232](file://backend/app/repositories/emergency.py#L217-L232)
- [repositories/emergency.py:84-105](file://backend/app/repositories/emergency.py#L84-L105)
- [core/database.py:33-41](file://backend/app/core/database.py#L33-L41)

## Detailed Component Analysis

### Connection Pooling and Session Handling
- Engine options:
  - pool_pre_ping ensures connections are validated before use.
  - pool_recycle prevents stale connections by recycling after a time threshold.
  - connect_args sets search_path to the application schema and public, and sets application_name for observability.
- Session factory:
  - autoflush=False avoids implicit flushes; expire_on_commit=False keeps objects alive post-commit for reuse within the same unit of work.
- Request-scoped session:
  - get_db yields a session per request, rolling back on exception and closing the session in finally.

```mermaid
flowchart TD
Start(["Request Start"]) --> NewSession["Create Session from SessionLocal"]
NewSession --> TryBlock["Try block executes handler"]
TryBlock --> Success{"Exception?"}
Success -- "No" --> Commit["Commit if needed"]
Success -- "Yes" --> Rollback["Rollback"]
Commit --> Close["Close session"]
Rollback --> Close
Close --> End(["Request End"])
```

**Diagram sources**
- [core/database.py:33-41](file://backend/app/core/database.py#L33-L41)
- [core/database.py:15-30](file://backend/app/core/database.py#L15-L30)

**Section sources**
- [core/database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [database.py:11-24](file://backend/app/database.py#L11-L24)
- [core/config.py:39-49](file://backend/app/core/config.py#L39-L49)

### Transaction Management
- Explicit transaction boundaries:
  - _flush performs flush with IntegrityError handling and rollback.
  - _commit commits with IntegrityError handling and rollback.
- Audit events are added within the same transaction and committed together with business changes.
- Concurrency safety:
  - Bed assignment and transitions use SELECT ... FOR UPDATE to lock rows during updates.

```mermaid
sequenceDiagram
participant Repo as "EmergencyRepository"
participant DB as "Session"
participant PG as "PostgreSQL"
Repo->>DB : select EmergencyBed with FOR UPDATE
DB-->>PG : SELECT ... FOR UPDATE
PG-->>DB : locked row
Repo->>DB : add(BedAssignment), update(EmergencyBed)
Repo->>DB : _audit(...)
Repo->>DB : commit()
DB-->>PG : INSERT/UPDATE, COMMIT
PG-->>DB : OK
DB-->>Repo : success
```

**Diagram sources**
- [repositories/emergency.py:464-507](file://backend/app/repositories/emergency.py#L464-L507)
- [repositories/emergency.py:509-559](file://backend/app/repositories/emergency.py#L509-L559)
- [repositories/emergency.py:70-82](file://backend/app/repositories/emergency.py#L70-L82)

**Section sources**
- [repositories/emergency.py:70-82](file://backend/app/repositories/emergency.py#L70-L82)
- [repositories/emergency.py:464-559](file://backend/app/repositories/emergency.py#L464-L559)

### Repository Pattern Implementation
- Base concepts:
  - RepositoryError and specialized exceptions (ResourceNotFoundError, ConflictError, InvalidStateError) provide domain-safe failure modes.
  - _audit records actor, entity type, entity id, visit context, and before/after states for traceability.
- Specialized repository:
  - EmergencyRepository implements CRUD and complex workflows for accounts, patients, visits, assessments, AI predictions, clinical reviews, queue entries, beds, alerts, and notifications.
  - Validation includes existence checks, state transitions, and business rules (e.g., only succeeded predictions can be reviewed; confirmed review must keep AI ESI value).

```mermaid
classDiagram
class RepositoryError
class ResourceNotFoundError
class ConflictError
class InvalidStateError
class EmergencyRepository {
+create_account(payload)
+authenticate(username, password)
+create_patient(payload)
+create_visit(payload)
+create_assessment(visit_id, payload)
+create_prediction(assessment_id, payload)
+create_review(prediction_id, payload)
+create_queue_entry(visit_id, payload)
+assign_bed(bed_id, payload)
+transition_bed_assignment(assignment_id, payload)
+create_alert(payload)
+create_notification(payload)
-_commit()
-_flush()
-_audit(action, entity_type, entity_id, ...)
}
ResourceNotFoundError --|> RepositoryError
ConflictError --|> RepositoryError
InvalidStateError --|> RepositoryError
EmergencyRepository ..> RepositoryError : "raises"
```

**Diagram sources**
- [repositories/emergency.py:50-105](file://backend/app/repositories/emergency.py#L50-L105)
- [repositories/emergency.py:107-591](file://backend/app/repositories/emergency.py#L107-L591)

**Section sources**
- [repositories/emergency.py:50-105](file://backend/app/repositories/emergency.py#L50-L105)
- [repositories/emergency.py:107-591](file://backend/app/repositories/emergency.py#L107-L591)

### Model Definitions, Relationships, Constraints, and Validation
- Full ED schema mapping:
  - Base class sets metadata schema to ai_emergency_research.
  - Entities include users, accounts, patients, emergency contacts, ed_visits, triage_assessments, vital_signs, model_versions, ai_predictions, clinical_reviews, queue_policies, queue_entries, emergency_beds, bed_assignments, alerts, notifications, and audit_events.
  - Primary keys are UUID or identity-based integers; timestamps use TIMESTAMPTZ; JSONB used for flexible payloads.
  - Foreign keys enforce referential integrity; some have cascade behaviors.
- Encounter API models:
  - Define relationships between Patient, EmergencyVisit, VitalSign, Symptom, TriagePrediction, QueueEntry, and AuditLog.
  - Use cascades for child collections and order_by for consistent retrieval.

```mermaid
erDiagram
PATIENTS ||--o{ EMERGENCY_VISITS : "has many"
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "records"
EMERGENCY_VISITS ||--o{ SYMPTOMS : "documents"
EMERGENCY_VISITS ||--|| QUEUE_ENTRIES : "queues"
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "generates"
TRIAGE_PREDICTIONS ||--|| CLINICAL_REVIEWS : "reviewed_by"
USERS ||--o{ ACCOUNTS : "owns"
USERS ||--o{ BED_ASSIGNMENTS : "assigned_by"
BEDS ||--o{ BED_ASSIGNMENTS : "assigned_to"
```

**Diagram sources**
- [models/entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

**Section sources**
- [models/entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

### Migration Strategies, Schema Evolution, and Data Seeding
- Initial schema:
  - Creates core tables for roles, users, patients, emergency visits, vital signs, symptoms, predictions, decisions, queue entries, beds, bed assignments, notifications, and audit logs.
  - Defines indexes and a dashboard view aggregating current ED status.
- Incremental migration:
  - Adds columns and indexes required by the Patient Encounter API.
- Seed data:
  - Inserts roles and initial ED beds with zones and statuses.

```mermaid
flowchart TD
Init["Apply 001_initial_ed_schema.sql"] --> CreateTables["Create tables, constraints, indexes"]
CreateTables --> View["Create v_ed_dashboard view"]
View --> Incr["Apply 002_patient_encounter_api.sql"]
Incr --> AddCols["Add columns and indexes"]
AddCols --> Seed["Run 001_ed_seed.sql"]
Seed --> Ready["Database ready for app"]
```

**Diagram sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)

**Section sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)
- [DATABASE_SCHEMA.md:1-292](file://docs/database/DATABASE_SCHEMA.md#L1-L292)

### Query Optimization Techniques and Indexing Strategies
- Indexes:
  - Users: role_id and email indexes.
  - Visits: patient_id, status, arrival_at.
  - Predictions: visit_id.
  - Queue: priority index for efficient ordering.
  - Vital signs and symptoms: composite indexes on visit_id and recorded_at.
  - Audit logs: entity_type, entity_id, created_at composite index.
- Views:
  - Dashboard view aggregates latest prediction and decision per visit, active bed assignment, and waiting queue entry.
- Query patterns:
  - Ordered queries with limit/offset for pagination.
  - Aggregations using functions like max/coalesce for sequential numbering.
  - Filtering by status sets and ordering by computed scores.

```mermaid
flowchart TD
QStart["Query Entry"] --> ChooseIndex["Select appropriate index"]
ChooseIndex --> Filter["Apply filters (status, IDs, dates)"]
Filter --> Order["Order by score/date"]
Order --> Limit["Limit results"]
Limit --> Return["Return dataset"]
```

**Diagram sources**
- [001_initial_ed_schema.sql:63-66](file://database/migrations/001_initial_ed_schema.sql#L63-L66)
- [001_initial_ed_schema.sql:98-99](file://database/migrations/001_initial_ed_schema.sql#L98-L99)
- [001_initial_ed_schema.sql:122-123](file://database/migrations/001_initial_ed_schema.sql#L122-L123)
- [002_patient_encounter_api.sql:12-19](file://database/migrations/002_patient_encounter_api.sql#L12-L19)
- [repositories/emergency.py:179-187](file://backend/app/repositories/emergency.py#L179-L187)
- [repositories/emergency.py:421-429](file://backend/app/repositories/emergency.py#L421-L429)

**Section sources**
- [001_initial_ed_schema.sql:63-66](file://database/migrations/001_initial_ed_schema.sql#L63-L66)
- [001_initial_ed_schema.sql:98-99](file://database/migrations/001_initial_ed_schema.sql#L98-L99)
- [001_initial_ed_schema.sql:122-123](file://database/migrations/001_initial_ed_schema.sql#L122-L123)
- [002_patient_encounter_api.sql:12-19](file://database/migrations/002_patient_encounter_api.sql#L12-L19)
- [repositories/emergency.py:179-187](file://backend/app/repositories/emergency.py#L179-L187)
- [repositories/emergency.py:421-429](file://backend/app/repositories/emergency.py#L421-L429)

### Examples of Complex Queries, Bulk Operations, and Transactions
- Complex queries:
  - Authentication joins Account, User, Role and verifies status and password.
  - Assessment creation computes next assessment number using max/coalesce and updates visit status.
  - Queue listing filters by status set and orders by computed priority score.
- Bulk operations:
  - Creating a patient with multiple emergency contacts in a single transaction.
  - Creating an assessment with multiple vital signs in a single transaction.
- Transactions:
  - All write methods use explicit flush and commit with integrity error handling and audit logging.

```mermaid
sequenceDiagram
participant Client as "Caller"
participant Repo as "EmergencyRepository"
participant DB as "Session"
participant PG as "PostgreSQL"
Client->>Repo : create_assessment(visit_id, payload)
Repo->>DB : compute next assessment_number
Repo->>DB : add(TriageAssessment), add(VitalSign x N)
Repo->>DB : update EdVisit status, timestamp
Repo->>DB : _audit("TRIAGE_ASSESSMENT_CREATED")
Repo->>DB : commit()
DB-->>PG : INSERT/UPDATE, COMMIT
PG-->>DB : OK
DB-->>Repo : TriageAssessment
Repo-->>Client : TriageAssessment
```

**Diagram sources**
- [repositories/emergency.py:240-286](file://backend/app/repositories/emergency.py#L240-L286)
- [repositories/emergency.py:84-105](file://backend/app/repositories/emergency.py#L84-L105)

**Section sources**
- [repositories/emergency.py:107-130](file://backend/app/repositories/emergency.py#L107-L130)
- [repositories/emergency.py:157-177](file://backend/app/repositories/emergency.py#L157-L177)
- [repositories/emergency.py:240-286](file://backend/app/repositories/emergency.py#L240-L286)
- [repositories/emergency.py:421-429](file://backend/app/repositories/emergency.py#L421-L429)

### Performance Monitoring and Observability
- Application name:
  - Set via connect_args to identify connections in server-side logs and monitoring tools.
- Search path:
  - Ensures queries target the correct schema without fully qualifying table names.
- Auditing:
  - Every significant write records actor, entity type, entity id, visit context, and before/after state for analysis.

**Section sources**
- [core/database.py:15-23](file://backend/app/core/database.py#L15-L23)
- [repositories/emergency.py:84-105](file://backend/app/repositories/emergency.py#L84-L105)

## Dependency Analysis
The dependencies flow from configuration to database layer, then to models and repositories:

```mermaid
graph LR
CFG["core/config.py"] --> ENG1["app/database.py"]
CFG --> ENG2["app/core/database.py"]
ENG1 --> M2["models/encounter.py"]
ENG2 --> M1["models/entities.py"]
M1 --> R["repositories/emergency.py"]
M2 --> R
R --> S1["migrations/001_initial_ed_schema.sql"]
R --> S2["migrations/002_patient_encounter_api.sql"]
R --> SD["seed/001_ed_seed.sql"]
```

**Diagram sources**
- [core/config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [database.py:11-24](file://backend/app/database.py#L11-L24)
- [core/database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [models/entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [repositories/emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)

**Section sources**
- [core/config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [database.py:11-24](file://backend/app/database.py#L11-L24)
- [core/database.py:15-41](file://backend/app/core/database.py#L15-L41)
- [models/entities.py:31-274](file://backend/app/models/entities.py#L31-L274)
- [models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [repositories/emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)

## Performance Considerations
- Connection pooling:
  - Use pool_pre_ping to detect dead connections early.
  - Configure pool_recycle to avoid long-lived stale connections.
- Query design:
  - Prefer indexed columns for filtering and ordering.
  - Use limit/offset for pagination to reduce memory pressure.
  - Leverage views for complex read paths (e.g., dashboard).
- Concurrency:
  - Use SELECT ... FOR UPDATE for critical sections (bed assignment transitions).
- Auditing overhead:
  - Keep audit payloads minimal and targeted to essential before/after states.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Integrity errors:
  - Repository wraps IntegrityError in domain-specific ConflictError and rolls back automatically.
- Resource not found:
  - Methods raise ResourceNotFoundError when referenced entities do not exist.
- Invalid state transitions:
  - Methods raise InvalidStateError when transitions violate allowed states (e.g., bed status changes).
- Session leaks:
  - Ensure get_db is used to obtain sessions; exceptions trigger rollback and close in finally.
- Connection failures:
  - Verify pool_pre_ping and pool_recycle settings; check network and credentials.

**Section sources**
- [repositories/emergency.py:50-82](file://backend/app/repositories/emergency.py#L50-L82)
- [repositories/emergency.py:189-193](file://backend/app/repositories/emergency.py#L189-L193)
- [repositories/emergency.py:310-317](file://backend/app/repositories/emergency.py#L310-L317)
- [repositories/emergency.py:519-528](file://backend/app/repositories/emergency.py#L519-L528)
- [core/database.py:33-41](file://backend/app/core/database.py#L33-L41)

## Conclusion
The project implements a robust database integration using SQLAlchemy ORM with clear separation of configuration, engine/session management, models, and repository-based data access. Transactions are explicitly managed with strong error handling and auditing. Migrations and seeds evolve the schema safely, while indexes and views optimize reads. Concurrency is handled through row-level locking where necessary. Operational practices such as application naming and search path configuration improve observability and correctness.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Backup and Recovery Procedures
- Logical backups:
  - Use pg_dump to export schemas and data for disaster recovery and testing.
- Point-in-time recovery:
  - Configure WAL archiving and restore to a desired timeline.
- Schema evolution:
  - Apply migrations incrementally; test against a staging database before production.
- Seed data:
  - Re-run seed scripts to reset reference data in non-production environments.

[No sources needed since this section provides general guidance]

### Connection Troubleshooting Checklist
- Verify environment variables for host, port, database, user, and password.
- Confirm search_path includes the application schema.
- Check pool settings (pre_ping, recycle) and connection limits.
- Inspect application logs for authentication and query errors.
- Validate indexes and constraints if performance degrades.

**Section sources**
- [core/config.py:30-49](file://backend/app/core/config.py#L30-L49)
- [core/database.py:15-23](file://backend/app/core/database.py#L15-L23)