---
name: sql-database-engineering
description: "Design and maintain relational schemas, SQL queries, indexes, migrations, transactions, and database tests."
---

# SQL & Database Engineering

## Discover
Confirm the actual database engine/version, ORM or query builder, migration tool, schema, constraints, and deployment process. Do not assume PostgreSQL and MySQL syntax or behavior are interchangeable.

## Schema
- Model entities with explicit primary keys, foreign keys, unique constraints, nullability, and suitable data types.
- Normalize by default; denormalize only for a measured reason.
- Define deletion/update behavior intentionally. Avoid cascading destructive changes without understanding dependencies.
- Store timestamps consistently, usually in UTC, and make timezone conversion explicit at the UI boundary.
- Add indexes for real query patterns, especially joins, filters, ordering, and uniqueness. Avoid indexing every column.

## Queries and performance
- Use parameterized queries or the project's ORM.
- Fetch only needed columns; avoid N+1 patterns and unbounded scans.
- Use EXPLAIN/EXPLAIN ANALYZE where supported and safe. Compare plans and realistic data sizes before claiming an optimization.
- Use stable ordering with pagination. Prefer cursor pagination for large or frequently changing datasets when appropriate.
- Never build SQL by concatenating untrusted input.

## Migrations and reliability
- Commit reproducible migrations; do not rely on manual production-only schema edits.
- Review locking, table rewrites, runtime, and backward compatibility for large tables.
- Prefer expand/migrate/contract for zero-downtime changes.
- Use transactions for logically atomic changes where supported.
- Back up before destructive production changes and document rollback limitations.
- Test migrations on representative data and include constraints/indexes in verification.
- Do not print or expose database credentials in logs or generated documentation.
