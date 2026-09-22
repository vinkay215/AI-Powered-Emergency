---
kind: external_dependency
name: PostgreSQL 16 — Operational Database
slug: postgresql-16
category: external_dependency
category_hints:
    - vendor_identity
    - client_constraint
scope:
    - '**'
---

The project's operational datastore is PostgreSQL 16, hosted as an **external container** (not provisioned by `docker-compose.yml`); the compose file only boots backend and frontend services and connects via `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB=ai_emergency`, `POSTGRES_USER=ai_admin`, `POSTGRES_SCHEMA=ai_emergency_research`. The backend uses SQLAlchemy 2.0 + psycopg3 against this schema, which contains ~18 tables plus the `v_ed_dashboard` view. MIMIC-IV-ED CSVs are for AI training only and must never be imported into this DB.

- Verify exact connection env vars and schema name against `.env.example` before provisioning a new instance.