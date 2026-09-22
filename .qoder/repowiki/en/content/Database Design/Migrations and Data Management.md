# Migrations and Data Management

<cite>
**Referenced Files in This Document**
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [002_patient_encounter_api.sql](file://database/migrations/002_patient_encounter_api.sql)
- [db.sql](file://database/migrations/db.sql)
- [001_ed_seed.sql](file://database/seed/001_ed_seed.sql)
- [database README](file://database/README.md)
- [database.py](file://backend/app/core/database.py)
- [entities.py](file://backend/app/models/entities.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [DATABASE_SCHEMA.md](file://docs/database/DATABASE_SCHEMA.md)
- [DATABASE_DESIGN.md](file://docs/database/DATABASE_DESIGN.md)
- [PATIENT_ENCOUNTER_DATA_MODEL.md](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md)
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
This document defines the database migration strategy and data management procedures for the AI-Powered Emergency Triage system. It explains how migrations are versioned, how schema evolution is handled, how seed data is managed, and how maintenance, backup/recovery, performance tuning, integrity checks, and compliance (including HIPAA considerations and audit trails) should be implemented. It also clarifies the relationship between prototype SQL files and the production SQLAlchemy mappings used by the backend.

## Project Structure
The database-related assets are organized as follows:
- database/migrations: Prototype migration scripts that define an ED-only schema and API-related extensions.
- database/seed: Seed script to populate roles and initial ED beds for development/testing.
- database/README: Important note that the migration and seed files belong to a prototype schema and must not be run against the operational database; the backend maps to an existing PostgreSQL schema via SQLAlchemy without auto-creating DDL.
- backend/app/core/database.py: Database connection configuration using SQLAlchemy with explicit search path and application name; no DDL execution.
- backend/app/models/entities.py: Canonical ORM models for the operational schema (ai_emergency_research), including entities such as patients, ed_visits, triage_assessments, vital_signs, ai_predictions, clinical_reviews, queue_policies, queue_entries, emergency_beds, bed_assignments, alerts, notifications, and audit_events.
- docs/database: Design and schema documentation describing tables, constraints, indexes, and views.

```mermaid
graph TB
subgraph "Database Assets"
MIG1["migrations/001_initial_ed_schema.sql"]
MIG2["migrations/002_patient_encounter_api.sql"]
DBSQL["migrations/db.sql"]
SEED["seed/001_ed_seed.sql"]
end
subgraph "Backend"
DBPY["core/database.py"]
ENT["models/entities.py"]
end
subgraph "Docs"
DSCH["docs/database/DATABASE_SCHEMA.md"]
DDES["docs/database/DATABASE_DESIGN.md"]
DEMD["docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md"]
end
DBPY --> ENT
DBSQL -. prototype .-> DBPY
MIG1 -. prototype .-> DBPY
MIG2 -. prototype .-> DBPY
SEED -. dev/test only .-> DBPY
DSCH -. reference .-> ENT
DDES -. reference .-> ENT
DEMD -. reference .-> ENT
```

**Diagram sources**
- [database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [db.sql:1-211](file://database/migrations/db.sql#L1-L211)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)
- [DATABASE_SCHEMA.md:1-292](file://docs/database/DATABASE_SCHEMA.md#L1-L292)
- [DATABASE_DESIGN.md:1-91](file://docs/database/DATABASE_DESIGN.md#L1-L91)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:1-20](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L1-L20)

**Section sources**
- [database README:1-18](file://database/README.md#L1-L18)
- [database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [DATABASE_SCHEMA.md:1-292](file://docs/database/DATABASE_SCHEMA.md#L1-L292)
- [DATABASE_DESIGN.md:1-91](file://docs/database/DATABASE_DESIGN.md#L1-L91)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:1-20](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L1-L20)

## Core Components
- Migration scripts (prototype):
  - 001_initial_ed_schema.sql: Defines core ED tables (roles, users, patients, emergency_visits, vital_signs, symptoms, triage_predictions, triage_decisions, queue_entries, beds, bed_assignments, notifications, audit_logs) plus a dashboard view v_ed_dashboard.
  - 002_patient_encounter_api.sql: Adds columns and indexes required by the Patient Encounter API (e.g., chronic_comorbidities on patients, is_ready_for_inference on emergency_visits, recorded_at on symptoms, and composite indexes).
  - db.sql: A consolidated copy of the initial ED schema (same content as 001_initial_ed_schema.sql).
- Seed data:
  - 001_ed_seed.sql: Inserts roles and ED beds G01–G20 for development and testing.
- Operational mapping:
  - entities.py: SQLAlchemy models for the operational schema ai_emergency_research, which differs from the prototype names and structure. The backend does not execute DDL or create_all(); it connects to an existing database.

Key responsibilities:
- Versioning: Use numbered migration files to evolve schema incrementally.
- Rollback: Maintain idempotent up/down logic or paired rollback scripts.
- Schema evolution: Prefer additive changes (new columns, indexes, views) and avoid destructive changes without careful planning.
- Seed data: Keep seed scripts separate from migrations; use them for non-production environments or controlled refreshes.

**Section sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [db.sql:1-211](file://database/migrations/db.sql#L1-L211)
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [database README:1-18](file://database/README.md#L1-L18)

## Architecture Overview
The system uses PostgreSQL 16 with a dedicated schema for operations. The backend connects via SQLAlchemy with a configured search path and application name. There is no automatic DDL execution; migrations are applied externally to the running service.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant DB as "PostgreSQL (ai_emergency)"
participant App as "FastAPI Backend"
participant ORM as "SQLAlchemy Models"
Dev->>DB : Apply migration scripts (up)
Note over Dev,DB : Migrations are applied outside the app lifecycle
App->>ORM : Create engine/session with search_path
ORM-->>App : Ready to query existing schema
App->>DB : Execute queries against mapped tables
DB-->>App : Results
```

**Diagram sources**
- [database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [database README:1-18](file://database/README.md#L1-L18)

**Section sources**
- [database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [database README:1-18](file://database/README.md#L1-L18)

## Detailed Component Analysis

### Migration File Structure and Versioning
- Naming convention: Numeric prefixes ensure deterministic ordering (e.g., 001_, 002_).
- Idempotency: Use IF NOT EXISTS and ADD COLUMN IF NOT EXISTS where applicable to support re-runs safely.
- Scope separation:
  - 001_initial_ed_schema.sql: Base ED schema with constraints, indexes, and a dashboard view.
  - 002_patient_encounter_api.sql: API-driven additions (columns and indexes).
  - db.sql: Consolidated snapshot of the initial schema for reference or environment bootstrap.
- Best practices:
  - Keep each migration focused on a single change set.
  - Include comments explaining intent and dependencies.
  - Avoid destructive changes unless necessary; prefer additive changes and backfill jobs.
  - Maintain paired rollback scripts or down functions for safe reversibility.

```mermaid
flowchart TD
Start([Migration Entry]) --> CheckVersion["Check applied versions"]
CheckVersion --> NextFile{"Next file?"}
NextFile --> |Yes| RunUp["Run up migration<br/>- CREATE/ALTER<br/>- Add indexes<br/>- Create views"]
RunUp --> Validate["Validate constraints/indexes"]
Validate --> Record["Record version applied"]
Record --> NextFile
NextFile --> |No| End([Done])
```

**Section sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)
- [db.sql:1-211](file://database/migrations/db.sql#L1-L211)

### Rollback Procedures
- Strategy:
  - For each up migration, author a corresponding down migration that reverses changes in reverse order.
  - Ensure down scripts are idempotent and safe to run multiple times.
  - Test rollbacks in staging before applying to production.
- Example patterns:
  - Drop added columns or indexes if they were added in the up migration.
  - Recreate or drop views as needed.
  - Revert constraint changes carefully to avoid data loss.

**Section sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [002_patient_encounter_api.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)

### Schema Evolution Best Practices
- Additive changes first: new columns, indexes, and views.
- Backfill data in batches to avoid long locks.
- Use constraints to enforce business rules at the database level.
- Keep backward compatibility during transitions (e.g., dual-write fields, then switch consumers).
- Document schema changes alongside code changes.

**Section sources**
- [DATABASE_SCHEMA.md:1-292](file://docs/database/DATABASE_SCHEMA.md#L1-L292)
- [DATABASE_DESIGN.md:1-91](file://docs/database/DATABASE_DESIGN.md#L1-L91)

### Seed Data Management
- Purpose: Provide consistent baseline data for development, testing, and demos.
- Content:
  - Roles and ED beds (G01–G20) for quick setup.
- Guidelines:
  - Keep seed data separate from migrations.
  - Do not run seed scripts against production unless explicitly approved.
  - Use parameterized or environment-aware seeding for test datasets.
  - Version seed data along with schema changes.

```mermaid
flowchart TD
S([Seed Entry]) --> LoadRoles["Insert roles"]
LoadRoles --> LoadBeds["Insert ED beds G01-G20"]
LoadBeds --> Verify["Verify counts and constraints"]
Verify --> Done([Seed Complete])
```

**Diagram sources**
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)

**Section sources**
- [001_ed_seed.sql:1-31](file://database/seed/001_ed_seed.sql#L1-L31)

### Maintenance Operations, Backup/Recovery, and Performance Tuning
- Maintenance:
  - Regular VACUUM and ANALYZE on high-churn tables (e.g., audit logs, vital signs).
  - Monitor index usage and rebuild when fragmentation is high.
  - Archive old audit events and completed visits periodically.
- Backup/Recovery:
  - Schedule logical backups (pg_dump) with point-in-time recovery enabled.
  - Test restore procedures regularly in a non-production environment.
  - Encrypt backups at rest and in transit; restrict access.
- Performance tuning:
  - Ensure appropriate indexes exist for frequent queries (visit lookups, time ranges, status filters).
  - Tune connection pool settings and statement timeouts in the application layer.
  - Use EXPLAIN ANALYZE to optimize slow queries.

[No sources needed since this section provides general guidance]

### Data Integrity Checks and Constraint Validation
- Enforce domain constraints at the database level (e.g., ESI ranges, visit statuses, dispositions).
- Use foreign keys to maintain referential integrity across related tables.
- Implement check constraints for value ranges and relationships (e.g., blood pressure consistency).
- Validate inputs in the application layer (Pydantic schemas) and rely on database constraints as the final guard.

**Section sources**
- [001_initial_ed_schema.sql:1-211](file://database/migrations/001_initial_ed_schema.sql#L1-L211)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)

### Compliance Requirements and Audit Trail Maintenance
- HIPAA considerations:
  - Minimize PHI exposure; apply least privilege access controls.
  - Encrypt sensitive data at rest and in transit.
  - Maintain audit trails for access and modifications to protected health information.
- Audit trail:
  - Log critical actions with actor, entity type, entity ID, timestamps, and before/after states.
  - Retain audit logs per retention policy and protect from tampering.
  - Provide tools to query and export audit records for compliance reporting.

**Section sources**
- [entities.py:263-274](file://backend/app/models/entities.py#L263-L274)
- [emergency.py:62-105](file://backend/app/repositories/emergency.py#L62-L105)

## Dependency Analysis
The backend depends on an existing PostgreSQL schema and maps to it via SQLAlchemy models. Migration scripts are external to the runtime and should not be executed by the application.

```mermaid
graph LR
MIG["migrations/*.sql"] --> |external process| PG["PostgreSQL (ai_emergency)"]
APP["backend/app/core/database.py"] --> |connect| PG
ORM["backend/app/models/entities.py"] --> |maps| PG
DOCS["docs/database/*"] --> |reference| ORM
```

**Diagram sources**
- [database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [database README:1-18](file://database/README.md#L1-L18)

**Section sources**
- [database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [entities.py:1-274](file://backend/app/models/entities.py#L1-L274)
- [database README:1-18](file://database/README.md#L1-L18)

## Performance Considerations
- Indexing:
  - Composite indexes for common query patterns (e.g., visit_id + recorded_at).
  - Partial indexes for active assignments or waiting queue entries.
- Query optimization:
  - Use views for complex dashboards to simplify queries and improve readability.
  - Limit result sets and paginate where appropriate.
- Storage:
  - Partition large tables (e.g., audit_logs, vital_signs) by time if growth is significant.
  - Archive historical data to reduce working set size.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Migration conflicts:
  - Ensure migrations are idempotent; handle duplicate objects gracefully.
  - Verify version tracking to avoid reapplying migrations.
- Integrity errors:
  - Catch and translate database integrity errors into meaningful application errors.
  - Roll back transactions on failure to maintain consistency.
- Audit logging gaps:
  - Ensure all write paths record audit events with before/after states.
  - Validate that audit events are committed within the same transaction as business changes.

**Section sources**
- [emergency.py:62-105](file://backend/app/repositories/emergency.py#L62-L105)

## Conclusion
The project’s database strategy separates prototype migration scripts from the operational schema mapped by SQLAlchemy. Migrations should be versioned, idempotent, and reversible, while seed data remains isolated for non-production use. Robust integrity constraints, comprehensive audit trails, and disciplined maintenance and backup procedures are essential to meet healthcare compliance requirements and ensure reliable ED workflows.