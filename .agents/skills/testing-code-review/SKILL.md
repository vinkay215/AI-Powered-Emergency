---
name: testing-code-review
description: "Review code and validate changes with unit, integration, end-to-end, security, and regression tests."
---

# Testing & Code Review

## Test strategy
- Inspect the existing test runner and conventions before adding dependencies.
- Unit-test pure business logic and boundary conditions.
- Integration-test API, database, migrations, and auth/authorization behavior.
- Use E2E tests for critical user journeys and direct navigation.
- Include negative tests: malformed input, missing auth, insufficient permissions, not-found resources, duplicate requests, and dependency failures where relevant.
- Prefer deterministic fixtures and isolated test data. Do not run destructive tests against production systems.

## Review checklist
- Correctness: Does the change satisfy the request and preserve existing behavior?
- Security: Are inputs validated, permissions checked, and secrets protected?
- Data: Are transactions, constraints, migrations, and rollback implications correct?
- Reliability: Are timeouts, errors, retries, and partial failures handled?
- Performance: Are there avoidable N+1 queries, waterfalls, large payloads, or rerender loops?
- Maintainability: Is the code consistent with the repository and free of unnecessary abstractions?
- UX: Are loading, empty, error, success, keyboard, and responsive states covered?

## Reporting
Run the relevant checks and report exact commands and outcomes. Distinguish tests not run from tests that failed. List remaining risks and avoid asserting that a fix works without verification.
