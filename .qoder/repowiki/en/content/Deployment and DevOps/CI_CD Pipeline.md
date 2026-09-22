# CI/CD Pipeline

<cite>
**Referenced Files in This Document**
- [ci.yml](file://.github/workflows/ci.yml)
- [cd.yml](file://.github/workflows/cd.yml)
- [branch-flow.yml](file://.github/workflows/branch-flow.yml)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/Dockerfile](file://backend/Dockerfile)
- [frontend/Dockerfile](file://frontend/Dockerfile)
- [backend/tests/conftest.py](file://backend/tests/conftest.py)
- [backend/requirements.txt](file://backend/requirements.txt)
- [frontend/package.json](file://frontend/package.json)
- [scripts/build.sh](file://scripts/build.sh)
- [scripts/dev.sh](file://scripts/dev.sh)
- [scripts/setup.sh](file://scripts/setup.sh)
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
This document describes the CI/CD pipeline for the AI-Powered Emergency Triage System. It covers continuous integration (CI) workflows for code quality checks, unit tests, and environment setup; outlines the current state of continuous deployment (CD); explains branch protection rules enforced by GitHub Actions; and documents local development scripts that mirror build and test automation. It also provides recommendations to extend the pipeline with artifact management, coverage reporting, environment-specific builds, and rollback procedures.

## Project Structure
The repository uses a multi-service architecture with backend (Python/FastAPI), frontend (Next.js), and shared Docker Compose orchestration. CI is implemented via GitHub Actions under .github/workflows, and local automation is provided through shell scripts in scripts/.

```mermaid
graph TB
subgraph "GitHub Actions"
A["CI Workflow<br/>.github/workflows/ci.yml"]
B["Branch Flow Check<br/>.github/workflows/branch-flow.yml"]
C["CD Workflow<br/>.github/workflows/cd.yml"]
end
subgraph "Services"
D["Backend Service<br/>backend/Dockerfile"]
E["Frontend Service<br/>frontend/Dockerfile"]
F["Compose Orchestration<br/>docker-compose.yml"]
end
A --> D
A --> E
B --> |"Enforces merge rules"| A
C --> |"Placeholder for release"| D
C --> |"Placeholder for release"| E
F --> D
F --> E
```

**Diagram sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [branch-flow.yml:1-28](file://.github/workflows/branch-flow.yml#L1-L28)
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

**Section sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [branch-flow.yml:1-28](file://.github/workflows/branch-flow.yml#L1-L28)
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

## Core Components
- Continuous Integration (CI): Runs on push and pull requests to main, Developer, and Stagging branches. Executes backend import validation and selected unit tests; installs Node dependencies and runs linting for the frontend.
- Branch Flow Enforcement: Validates allowed source branches for PRs targeting Stagging and main.
- Continuous Deployment (CD): Currently a placeholder triggered by workflow_dispatch or version tags; ready for future deployment targets.
- Local Automation: Scripts to set up environment, start services, and build images using Docker Compose.

Key responsibilities:
- Backend CI: Python 3.12 environment, dependency install, import check, and targeted pytest execution.
- Frontend CI: Node 20 environment, npm ci/install, and lint step.
- Branch flow: Prevents invalid merges into protected branches.
- CD: Placeholder awaiting deployment configuration.

**Section sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [branch-flow.yml:1-28](file://.github/workflows/branch-flow.yml#L1-L28)
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)
- [scripts/dev.sh:1-15](file://scripts/dev.sh#L1-L15)
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)

## Architecture Overview
The CI/CD architecture integrates GitHub Actions with the project’s Dockerized services. CI validates code quality and executes tests against isolated environments. The branch flow workflow enforces merge policies. The CD workflow is prepared for future release automation.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant GH as "GitHub"
participant CI as "CI Workflow"
participant BE as "Backend Job"
participant FE as "Frontend Job"
participant BR as "Branch Flow Job"
Dev->>GH : Push or open PR
GH->>BR : Trigger branch flow check
BR-->>GH : Pass/Fail based on source branch rules
GH->>CI : Trigger CI jobs
CI->>BE : Setup Python, install deps, run import + tests
CI->>FE : Setup Node, install deps, run lint
BE-->>CI : Test results
FE-->>CI : Lint results
CI-->>GH : Status report
```

**Diagram sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [branch-flow.yml:1-28](file://.github/workflows/branch-flow.yml#L1-L28)

## Detailed Component Analysis

### CI Workflow (Continuous Integration)
- Triggers: push and pull_request to main, Developer, and Stagging.
- Backend job:
  - Uses Python 3.12, installs requirements, performs an import check, and runs specific unit tests.
  - Tests include authentication, models/security, and inference readiness.
- Frontend job:
  - Uses Node 20, installs dependencies, and runs linting if package.json exists.

Recommendations:
- Add full test suites for both backend and frontend.
- Add code coverage collection and reporting (e.g., coverage.xml).
- Cache pip and npm dependencies to speed up builds.
- Publish artifacts (e.g., wheel or logs) for debugging.

```mermaid
flowchart TD
Start(["CI Start"]) --> Checkout["Checkout code"]
Checkout --> Backend["Backend job"]
Checkout --> Frontend["Frontend job"]
Backend --> PySetup["Setup Python 3.12"]
PySetup --> InstallDeps["Install requirements"]
InstallDeps --> ImportCheck["Import app.main"]
ImportCheck --> RunTests["Run selected unit tests"]
Frontend --> NodeSetup["Setup Node 20"]
NodeSetup --> NpmInstall["npm ci or install"]
NpmInstall --> Lint["Run lint"]
RunTests --> End(["CI Complete"])
Lint --> End
```

**Diagram sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)

**Section sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)

### Branch Flow Enforcement
- Enforces that:
  - Stagging only accepts PRs from Developer.
  - main only accepts PRs from Stagging or hotfix/* branches.
- Fails the PR check when rules are violated.

```mermaid
flowchart TD
PR["Pull Request"] --> Base{"Base branch?"}
Base --> |Stagging| SrcDev{"Source == Developer?"}
SrcDev --> |No| Fail["Fail PR check"]
SrcDev --> |Yes| Next["Allow"]
Base --> |main| SrcStg{"Source == Stagging or hotfix/*?"}
SrcStg --> |No| Fail
SrcStg --> |Yes| Next
```

**Diagram sources**
- [branch-flow.yml:1-28](file://.github/workflows/branch-flow.yml#L1-L28)

**Section sources**
- [branch-flow.yml:1-28](file://.github/workflows/branch-flow.yml#L1-L28)

### CD Workflow (Continuous Deployment)
- Triggers: manual dispatch and version tags v*.
- Current state: placeholder step indicating deployment target configuration is pending.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant GH as "GitHub"
participant CD as "CD Workflow"
Dev->>GH : Tag release v* or dispatch workflow
GH->>CD : Trigger CD
CD-->>GH : Placeholder message
```

**Diagram sources**
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

**Section sources**
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

### Docker Images and Services
- Backend image:
  - Based on python:3.12-slim, installs requirements, exposes port 8000, runs uvicorn.
- Frontend image:
  - Based on node:20-alpine, installs dependencies, sets entrypoint, exposes port 3000.
- Compose:
  - Orchestrates backend and frontend, injects environment variables, mounts volumes for dev, and configures ports.

```mermaid
graph LR
A["docker-compose.yml"] --> B["backend/Dockerfile"]
A --> C["frontend/Dockerfile"]
B --> D["uvicorn server :8000"]
C --> E["next dev/start :3000"]
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)

### Local Development Scripts
- setup.sh:
  - Creates .env from example if missing, ensures PostgreSQL container status, creates Python virtual environment, and installs backend requirements.
- dev.sh:
  - Starts PostgreSQL container if needed, activates backend venv, and launches uvicorn with reload enabled.
- build.sh:
  - Builds Docker images using docker compose.

```mermaid
flowchart TD
S["setup.sh"] --> Env["Create .env if missing"]
Env --> DB["Check PostgreSQL container"]
DB --> Venv["Create/activate backend venv"]
Venv --> Pip["pip install requirements"]
Dev["dev.sh"] --> StartDB["Start PostgreSQL container"]
StartDB --> Uvicorn["Run uvicorn with reload"]
Build["build.sh"] --> ComposeBuild["docker compose build"]
```

**Diagram sources**
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)
- [scripts/dev.sh:1-15](file://scripts/dev.sh#L1-L15)
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)

**Section sources**
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)
- [scripts/dev.sh:1-15](file://scripts/dev.sh#L1-L15)
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)

### Backend Testing Configuration
- conftest.py clears dependency overrides per test to ensure isolation between tests.

```mermaid
flowchart TD
T["Test starts"] --> Clear["Clear dependency_overrides"]
Clear --> Run["Execute test"]
Run --> Cleanup["Clear dependency_overrides again"]
Cleanup --> End["Test ends"]
```

**Diagram sources**
- [backend/tests/conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)

**Section sources**
- [backend/tests/conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)

## Dependency Analysis
- CI depends on:
  - Python 3.12 runtime and backend requirements.
  - Node 20 runtime and frontend toolchain.
- Branch flow depends on GitHub context variables to enforce merge policies.
- CD currently has no external service dependencies beyond GitHub Actions runners.

```mermaid
graph TB
CI[".github/workflows/ci.yml"] --> REQ["backend/requirements.txt"]
CI --> PKG["frontend/package.json"]
BR[".github/workflows/branch-flow.yml"] --> GH["GitHub Context"]
CD[".github/workflows/cd.yml"] --> RUNNER["GitHub Actions Runner"]
```

**Diagram sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)
- [branch-flow.yml:1-28](file://.github/workflows/branch-flow.yml#L1-L28)
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

**Section sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)
- [branch-flow.yml:1-28](file://.github/workflows/branch-flow.yml#L1-L28)
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

## Performance Considerations
- CI optimization opportunities:
  - Cache pip packages and npm modules to reduce install times.
  - Parallelize backend and frontend jobs (already separate jobs).
  - Use smaller base images where possible and prune caches.
- Local development:
  - Use docker compose volumes to avoid rebuilds during development.
  - Keep watch/reload flags for faster iteration.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- CI failures:
  - Backend import errors: Ensure all required modules are installed and imports are valid.
  - Test failures: Verify database connectivity and environment variables if tests require them.
  - Frontend lint errors: Fix ESLint issues reported by the CI job.
- Branch flow failures:
  - PR rejected due to wrong source branch: Adjust PR source to comply with merge rules.
- Local development:
  - Missing .env: Run setup script to create .env from example.
  - PostgreSQL not running: Ensure container is started before launching backend.
  - Port conflicts: Adjust BACKEND_PORT or FRONTEND_PORT in environment.

**Section sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [branch-flow.yml:1-28](file://.github/workflows/branch-flow.yml#L1-L28)
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)
- [scripts/dev.sh:1-15](file://scripts/dev.sh#L1-L15)

## Conclusion
The repository implements a functional CI pipeline with backend and frontend jobs, branch flow enforcement, and a placeholder CD pipeline. Local scripts streamline environment setup and development. To reach production readiness, extend CI with comprehensive testing and coverage, add artifact publishing, and implement environment-specific CD pipelines with rollback strategies.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Recommended Enhancements
- Artifact Management:
  - Publish backend wheels and frontend build artifacts to a registry or storage bucket.
- Coverage Reporting:
  - Generate and upload coverage reports for backend and frontend.
- Environment-Specific Builds:
  - Use GitHub Environments and secrets to deploy to staging and production.
- Rollback Procedures:
  - Maintain immutable image tags and support quick rollbacks via previous tags.
- Branch Protection Rules:
  - Require status checks (CI) to pass before merging.
  - Restrict direct pushes to protected branches.

[No sources needed since this section provides general guidance]