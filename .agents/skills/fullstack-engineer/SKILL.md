---
name: fullstack-engineer
description: "Coordinate end-to-end implementation across frontend, backend, database, testing, and deployment. Use for full-stack features or cross-layer changes."
---

# Full-Stack Engineer

Use this skill for end-to-end changes spanning UI, API, business logic, persistence, and deployment.

## Workflow
1. Inspect the repository before changing anything: read README, package manifests, folder structure, environment examples, tests, and project instructions.
2. Identify the existing framework, runtime, database, ORM, auth model, deployment target, and conventions. Preserve them unless the task explicitly asks for a migration.
3. Trace the full request path: UI -> server action/API -> validation/auth -> domain logic -> database -> response/UI state.
4. Write a concise plan for multi-file or risky work. Make the smallest coherent change; avoid unrelated refactors.
5. Implement types and validation at boundaries. Keep secrets server-only. Enforce authorization on the server, not only in the UI.
6. Add or update tests for happy paths, validation failures, unauthorized access, and relevant regressions.
7. Run available lint, typecheck, tests, and build. If a command cannot run, state why; never claim it passed.
8. Review the diff for accidental files, secrets, debug output, breaking API changes, and unfinished TODOs.

## Engineering rules
- Follow the project's established patterns instead of introducing a second architecture.
- Do not invent environment variables, database columns, API contracts, or framework capabilities. Verify them in source/docs.
- Use parameterized database queries or a maintained ORM; never concatenate untrusted input into SQL.
- Use transactions for multi-step writes that must succeed or fail together.
- Handle loading, empty, error, and success states in UI.
- Keep logs useful but never log passwords, tokens, cookies, or secret connection strings.
- For destructive migrations or data changes, explain impact and provide a safe rollback/back-up plan.
- Prefer maintainable, typed, testable code over clever abstractions.
