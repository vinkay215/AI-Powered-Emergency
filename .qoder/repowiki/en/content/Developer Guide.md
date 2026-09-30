# Developer Guide

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [.editorconfig](file://.editorconfig)
- [.gitattributes](file://.gitattributes)
- [docker-compose.yml](file://docker-compose.yml)
- [scripts/setup.sh](file://scripts/setup.sh)
- [backend/requirements.txt](file://backend/requirements.txt)
- [frontend/package.json](file://frontend/package.json)
- [frontend/eslint.config.mjs](file://frontend/eslint.config.mjs)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/api/routes.py](file://backend/app/api/routes.py)
- [backend/tests/conftest.py](file://backend/tests/conftest.py)
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
- [.github/workflows/branch-flow.yml](file://.github/workflows/branch-flow.yml)
- [docs/architecture/ARCHITECTURE.md](file://docs/architecture/ARCHITECTURE.md)
- [docs/sprints/SPRINT_0.md](file://docs/sprints/SPRINT_0.md)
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
This guide helps contributors set up the development environment, follow coding standards and conventions, understand the Git workflow, and maintain code quality across the AI-Powered Emergency Triage System. It covers backend (FastAPI), frontend (Next.js), database (PostgreSQL), CI/CD, and repository-wide configuration.

## Project Structure
The repository is a monorepo with clear separation of concerns:
- Frontend: Next.js application with TypeScript, Tailwind CSS, and shadcn/ui components.
- Backend: FastAPI service exposing REST endpoints for patient intake, triage, queue, bed management, and authentication.
- Database: PostgreSQL schema under versioned migrations and seed data.
- AI: Machine learning assets for triage prediction and explainability.
- Docs: Centralized documentation including architecture, API, testing, deployment, and sprint plans.
- Scripts and Docker Compose: Local development and container orchestration.

```mermaid
graph TB
subgraph "Frontend"
FE["Next.js App"]
end
subgraph "Backend"
API["FastAPI App"]
DB["PostgreSQL"]
end
subgraph "AI"
ML["ML Models & Notebooks"]
end
FE --> API
API --> DB
API -.-> ML
```

**Diagram sources**
- [docs/architecture/ARCHITECTURE.md:1-126](file://docs/architecture/ARCHITECTURE.md#L1-L126)

**Section sources**
- [docs/architecture/ARCHITECTURE.md:1-126](file://docs/architecture/ARCHITECTURE.md#L1-L126)

## Core Components
- Backend entrypoint registers middleware, routers, and global exception handlers to standardize error responses.
- API routes define protected endpoints for accounts, patients, visits, triage assessments, AI predictions, clinical reviews, queue, beds, alerts, and notifications.
- Frontend uses ESLint configured via Next.js presets; scripts provide dev, build, lint, typecheck, test, and OpenAPI client generation.
- CI runs backend import checks and selected unit tests, plus frontend linting.
- Docker Compose orchestrates backend and frontend services and connects to an existing PostgreSQL instance.

Key responsibilities:
- Authentication and authorization are enforced via dependencies on protected routes.
- Repository pattern abstracts persistence operations behind clean interfaces.
- Schemas validate request/response payloads using Pydantic models.

**Section sources**
- [backend/app/main.py:1-64](file://backend/app/main.py#L1-L64)
- [backend/app/api/routes.py:1-334](file://backend/app/api/routes.py#L1-L334)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

## Architecture Overview
The system follows a layered architecture:
- Presentation: Next.js UI communicates with backend APIs.
- Application: FastAPI routes coordinate business logic through services and repositories.
- Domain: Entities and schemas model emergency department workflows (patients, visits, triage assessments, queue, beds).
- Infrastructure: PostgreSQL stores persistent state; Docker Compose manages runtime services.

```mermaid
sequenceDiagram
participant Client as "Browser"
participant FE as "Next.js"
participant API as "FastAPI"
participant Repo as "Repository"
participant DB as "PostgreSQL"
Client->>FE : User action
FE->>API : HTTP request
API->>Repo : Business operation
Repo->>DB : Query/Command
DB-->>Repo : Result
Repo-->>API : Domain object
API-->>FE : JSON response
FE-->>Client : Render UI
```

**Diagram sources**
- [backend/app/api/routes.py:1-334](file://backend/app/api/routes.py#L1-L334)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

## Detailed Component Analysis

### Backend API Layer
- The FastAPI app configures CORS, includes health and v1 routers, and defines global exception handlers for not found, conflict, invalid state, and database errors.
- Protected routes require authentication via dependency injection; public routes include account provisioning and login.
- Endpoints cover the full ED workflow: patients, contacts, visits, triage assessments, vital signs, AI predictions, clinical reviews, queue entries, bed assignments, alerts, and notifications.

```mermaid
flowchart TD
Start(["Request"]) --> Auth{"Protected route?"}
Auth --> |No| Route["Route handler"]
Auth --> |Yes| DepAuth["Dependency: get_current_user"]
DepAuth --> Valid{"Valid token?"}
Valid --> |No| Err401["HTTP 401 Unauthorized"]
Valid --> |Yes| Route
Route --> Repo["Repository call"]
Repo --> DB["Database"]
DB --> Repo
Repo --> Resp["JSON Response"]
Err401 --> End(["Exit"])
Resp --> End
```

**Diagram sources**
- [backend/app/main.py:1-64](file://backend/app/main.py#L1-L64)
- [backend/app/api/routes.py:1-334](file://backend/app/api/routes.py#L1-L334)

**Section sources**
- [backend/app/main.py:1-64](file://backend/app/main.py#L1-L64)
- [backend/app/api/routes.py:1-334](file://backend/app/api/routes.py#L1-L334)

### Testing and Test Configuration
- Backend tests use pytest with a fixture that clears dependency overrides between tests to ensure isolation.
- CI executes a subset of backend tests focused on models, security, and inference readiness.

```mermaid
flowchart TD
TStart(["pytest run"]) --> Clear["Clear dependency overrides"]
Clear --> RunTests["Execute tests"]
RunTests --> Cleanup["Clear dependency overrides"]
Cleanup --> TEnd(["Done"])
```

**Diagram sources**
- [backend/tests/conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)

**Section sources**
- [backend/tests/conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)

### Frontend Linting and Scripts
- ESLint is configured using Next.js presets with custom ignores for build artifacts.
- Scripts support development, building, linting, type checking, testing, and generating an OpenAPI-based TypeScript client from the backend spec.

**Section sources**
- [frontend/eslint.config.mjs:1-19](file://frontend/eslint.config.mjs#L1-L19)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)

### Environment and Runtime Setup
- Use Docker Compose to run backend and frontend while connecting to an existing PostgreSQL container.
- Backend requires Python virtual environment and pinned dependencies; frontend requires Node and npm within specified ranges.
- A setup script creates .env if missing, ensures a virtual environment exists, and installs backend requirements.

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)
- [README.md:14-124](file://README.md#L14-L124)

## Dependency Analysis
- Backend depends on FastAPI, SQLAlchemy, psycopg, Pydantic, JWT, Alembic, and testing libraries.
- Frontend depends on Next.js, React, TypeScript, Tailwind, and utilities like TanStack Query, Zod, and Zustand.
- CI enforces branch flow and runs backend import checks plus selected tests, and frontend linting.

```mermaid
graph LR
FE["Frontend"] --> API["Backend API"]
API --> DB["PostgreSQL"]
API --> JWT["JWT Security"]
API --> ORM["SQLAlchemy"]
CI["CI Pipeline"] --> FE
CI --> API
```

**Diagram sources**
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)

**Section sources**
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)

## Performance Considerations
- Keep requests small and idempotent; paginate list endpoints where applicable.
- Avoid N+1 queries by eager loading related entities in repository methods.
- Cache frequently accessed read-only data at the application layer when appropriate.
- Use connection pooling and tune database parameters for concurrent workloads.
- Profile hot paths in the backend and optimize serialization/deserialization overhead.
- Minimize frontend bundle size and leverage code splitting; avoid heavy computations on the main thread.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Database connectivity failures: Ensure PostgreSQL is running and accessible; verify host/port/db/user/password in .env and Docker Compose settings.
- Authentication misconfiguration: JWT must be properly configured; otherwise, login returns a service unavailable error.
- CORS errors: Confirm allowed origins match the frontend URL during development.
- File encoding conflicts: Use LF line endings across platforms; .gitattributes and .editorconfig enforce consistent formatting.
- Dependency mismatches: Pin versions in requirements.txt and package.json; install via provided scripts or CI environments.

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/main.py:1-64](file://backend/app/main.py#L1-L64)
- [.gitattributes:1-22](file://.gitattributes#L1-L22)
- [.editorconfig:1-22](file://.editorconfig#L1-L22)

## Conclusion
Follow the established coding standards, Git workflow, and CI checks to maintain consistency and reliability. Use Docker Compose for local development, adhere to branching rules, and keep changes focused and well-tested. When adding features, align with the layered architecture and repository pattern, and update documentation accordingly.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Development Environment Setup
- Copy environment template and set required variables, especially POSTGRES_PASSWORD.
- Start the existing PostgreSQL container and run backend and frontend locally or via Docker Compose.
- Use the setup script to bootstrap the backend virtual environment and install dependencies.

**Section sources**
- [README.md:14-124](file://README.md#L14-L124)
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)

### Coding Standards and Conventions
- EditorConfig enforces UTF-8, LF line endings, trailing newline, and language-specific indentation.
- .gitattributes ensures consistent line endings and treats binary assets correctly.
- Frontend uses ESLint with Next.js presets; run lint and typecheck before committing.

**Section sources**
- [.editorconfig:1-22](file://.editorconfig#L1-L22)
- [.gitattributes:1-22](file://.gitattributes#L1-L22)
- [frontend/eslint.config.mjs:1-19](file://frontend/eslint.config.mjs#L1-L19)

### Git Workflow
- Branching strategy: feature branches merge into Developer; only Developer can merge into Stagging; only Stagging or hotfix/* can merge into main.
- Commit messages follow Conventional Commits.
- Pull Requests must have clear titles, link tasks, describe changes, include screenshots for UI changes, add tests for logic changes, pass builds, and preserve backward compatibility.

**Section sources**
- [.github/workflows/branch-flow.yml:1-27](file://.github/workflows/branch-flow.yml#L1-L27)
- [docs/sprints/SPRINT_0.md:563-612](file://docs/sprints/SPRINT_0.md#L563-L612)

### Adding New Features
- Create a feature branch following naming conventions.
- Implement changes in the appropriate layer (routes, services, repositories, schemas).
- Add tests for new logic and update documentation.
- Ensure CI passes and PR adheres to review guidelines.

**Section sources**
- [docs/sprints/SPRINT_0.md:563-612](file://docs/sprints/SPRINT_0.md#L563-L612)

### Modifying Existing Functionality
- Identify affected endpoints and schemas; update tests accordingly.
- Preserve backward compatibility by deprecating fields gradually and maintaining old behavior where possible.
- Update API documentation and user-facing docs if behaviors change.

**Section sources**
- [backend/app/api/routes.py:1-334](file://backend/app/api/routes.py#L1-L334)

### Maintaining Backward Compatibility
- Version APIs under /api/v1 and introduce new versions for breaking changes.
- Use optional fields and default values to avoid breaking clients.
- Validate inputs strictly but respond with clear error messages.

**Section sources**
- [backend/app/api/routes.py:1-334](file://backend/app/api/routes.py#L1-L334)

### Debugging Techniques
- Use FastAPI’s automatic OpenAPI docs at /docs for endpoint inspection.
- Log structured information in services and repositories; avoid logging secrets.
- Inspect database state via direct queries when necessary; prefer migrations for schema changes.

**Section sources**
- [backend/app/main.py:1-64](file://backend/app/main.py#L1-L64)

### Code Review Process
- Ensure PRs meet checklist items: title, task linkage, description, screenshots, tests, no secrets, successful build, and no breaking changes.
- Verify CI passes and branch flow rules are respected.

**Section sources**
- [docs/sprints/SPRINT_0.md:563-612](file://docs/sprints/SPRINT_0.md#L563-L612)
- [.github/workflows/branch-flow.yml:1-27](file://.github/workflows/branch-flow.yml#L1-L27)

### Testing Requirements
- Backend: pytest with isolated dependency overrides; CI runs critical tests.
- Frontend: Vitest for unit tests; ESLint for static analysis; typecheck with TypeScript.

**Section sources**
- [backend/tests/conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)

### Documentation Standards
- Keep architecture, API, database, and deployment docs aligned with code changes.
- Place new feature documentation under docs with descriptive filenames.

**Section sources**
- [docs/architecture/ARCHITECTURE.md:1-126](file://docs/architecture/ARCHITECTURE.md#L1-L126)