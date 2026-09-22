# Deployment and DevOps

<cite>
**Referenced Files in This Document**
- [docker-compose.yml](file://docker-compose.yml)
- [backend/Dockerfile](file://backend/Dockerfile)
- [frontend/Dockerfile](file://frontend/Dockerfile)
- [frontend/docker-entrypoint.sh](file://frontend/docker-entrypoint.sh)
- [backend/.dockerignore](file://backend/.dockerignore)
- [frontend/.dockerignore](file://frontend/.dockerignore)
- [backend/app/core/config.py](file://backend/app/core/config.py)
- [backend/app/api/health.py](file://backend/app/api/health.py)
- [backend/app/core/database.py](file://backend/app/core/database.py)
- [database/README.md](file://database/README.md)
- [scripts/build.sh](file://scripts/build.sh)
- [scripts/dev.sh](file://scripts/dev.sh)
- [scripts/setup.sh](file://scripts/setup.sh)
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
- [.github/workflows/cd.yml](file://.github/workflows/cd.yml)
- [.github/workflows/branch-flow.yml](file://.github/workflows/branch-flow.yml)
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
This document provides comprehensive deployment and DevOps guidance for the AI-Powered Emergency Triage System. It covers containerization with Docker, environment configuration and secrets handling, CI/CD automation using GitHub Actions, health checks, monitoring and logging strategies, scaling and load balancing considerations, disaster recovery procedures, and cloud deployment guidelines. The goal is to enable reliable, repeatable deployments across development, staging, and production environments while maintaining security and performance.

## Project Structure
The repository includes:
- Backend (FastAPI + SQLAlchemy + PostgreSQL)
- Frontend (Next.js)
- Database schema and seed scripts under database/
- Docker Compose orchestration for local development
- GitHub Actions workflows for CI and CD
- Utility scripts for setup, build, and development

```mermaid
graph TB
subgraph "Local Development"
DC["Docker Compose"]
BE["Backend Service<br/>uvicorn on :8000"]
FE["Frontend Service<br/>Next dev on :3000"]
DB["PostgreSQL Container"]
end
DC --> BE
DC --> FE
DC --> DB
FE --> BE
BE --> DB
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)
- [scripts/dev.sh:1-15](file://scripts/dev.sh#L1-L15)
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)

## Core Components
- Container images:
  - Backend image based on Python slim runtime, installs dependencies from requirements.txt, exposes port 8000, runs uvicorn.
  - Frontend image based on Node Alpine, uses an entrypoint to synchronize dependencies and cache Next artifacts, exposes port 3000.
- Orchestration:
  - Docker Compose defines backend, frontend, and environment variables; binds ports; mounts volumes for hot reload; sets depends_on relationships.
- Configuration:
  - Backend settings loaded via Pydantic Settings from environment variables and .env files; builds a safe SQLAlchemy URL; supports secret fields.
- Health checks:
  - /health returns application status.
  - /health/database validates database connectivity and expected schema.

**Section sources**
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [frontend/docker-entrypoint.sh:1-28](file://frontend/docker-entrypoint.sh#L1-L28)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [backend/app/api/health.py:1-47](file://backend/app/api/health.py#L1-L47)

## Architecture Overview
The system consists of a FastAPI backend serving API endpoints and a Next.js frontend that proxies requests to the backend. Both are containerized and orchestrated via Docker Compose for local development. The backend connects to a PostgreSQL instance configured through environment variables.

```mermaid
graph TB
Client["Client Browser"]
FE["Frontend Container<br/>Next.js :3000"]
BE["Backend Container<br/>FastAPI :8000"]
PG["PostgreSQL Container"]
Client --> FE
FE --> BE
BE --> PG
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:1-58](file://backend/app/core/config.py#L1-L58)

## Detailed Component Analysis

### Docker Images and Optimization
- Backend image:
  - Uses a slim Python base image to reduce size.
  - Installs dependencies once per layer to leverage caching.
  - Exposes port 8000 and runs uvicorn directly.
  - Ignores sensitive or unnecessary files via .dockerignore.
- Frontend image:
  - Uses Node Alpine base image.
  - Caches node_modules and Next build artifacts.
  - Entrypoint synchronizes dependencies when package-lock.json changes and clears stale Next cache.
  - Ignores env files and build artifacts via .dockerignore.

```mermaid
flowchart TD
Start(["Build Image"]) --> CopyLock["Copy lock file"]
CopyLock --> Install["Install deps (cached)"]
Install --> CopySrc["Copy source code"]
CopySrc --> Expose["Expose port"]
Expose --> CMD["Set CMD/ENTRYPOINT"]
CMD --> End(["Image Ready"])
```

**Diagram sources**
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [frontend/docker-entrypoint.sh:1-28](file://frontend/docker-entrypoint.sh#L1-L28)

**Section sources**
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [frontend/docker-entrypoint.sh:1-28](file://frontend/docker-entrypoint.sh#L1-L28)
- [backend/.dockerignore:1-12](file://backend/.dockerignore#L1-L12)
- [frontend/.dockerignore:1-11](file://frontend/.dockerignore#L1-L11)

### Environment Configuration and Secrets
- Backend settings:
  - Loaded from environment variables and .env files located at repository root and backend directory.
  - Supports secret fields for sensitive values like passwords and tokens.
  - Builds a secure SQLAlchemy URL without interpolating secrets into strings.
- Docker Compose:
  - Passes database credentials and other settings via environment variables.
  - Requires POSTGRES_PASSWORD to be set; otherwise startup fails.
- Best practices:
  - Use separate .env files per environment.
  - Inject secrets via orchestrator or secrets manager in production.
  - Avoid committing secrets to version control.

```mermaid
sequenceDiagram
participant App as "Backend App"
participant Conf as "Settings"
participant DB as "PostgreSQL"
App->>Conf : Load settings from env/.env
Conf-->>App : sqlalchemy_database_url
App->>DB : Connect with connection args
DB-->>App : Connection established
```

**Diagram sources**
- [backend/app/core/config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

**Section sources**
- [backend/app/core/config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [database/README.md:1-18](file://database/README.md#L1-L18)

### Health Checks and Readiness
- Application health:
  - GET /health returns a simple status indicator.
- Database health:
  - GET /health/database executes a query to verify connectivity and schema alignment.
  - Returns 503 if the database is unreachable or connected to an unexpected schema.
- Integration:
  - Use these endpoints for liveness/readiness probes in container orchestration.

```mermaid
sequenceDiagram
participant Probe as "Orchestrator"
participant BE as "Backend"
participant DB as "PostgreSQL"
Probe->>BE : GET /health
BE-->>Probe : {status : ok}
Probe->>BE : GET /health/database
BE->>DB : Execute query
DB-->>BE : Result or error
alt Success
BE-->>Probe : {status : ok, ...}
else Failure
BE-->>Probe : 503 Service Unavailable
end
```

**Diagram sources**
- [backend/app/api/health.py:1-47](file://backend/app/api/health.py#L1-L47)
- [backend/app/core/database.py:1-42](file://backend/app/core/database.py#L1-L42)

**Section sources**
- [backend/app/api/health.py:1-47](file://backend/app/api/health.py#L1-L47)
- [backend/app/core/database.py:1-42](file://backend/app/core/database.py#L1-L42)

### CI/CD Pipeline
- CI:
  - Triggers on push/PR to main, Developer, Stagging branches.
  - Backend job: sets up Python 3.12, installs dependencies, imports check, runs authentication and related unit tests.
  - Frontend job: sets up Node 20, installs dependencies, runs linting if present.
- Branch flow enforcement:
  - Validates merge targets to ensure proper flow into Stagging and main.
- CD:
  - Placeholder workflow triggered by tags or manual dispatch; ready for integration with container registry and deployment targets.

```mermaid
flowchart TD
PR["Pull Request / Push"] --> CI["CI Job"]
CI --> BackendTests["Backend Tests"]
CI --> FrontendLint["Frontend Lint"]
PR --> BranchFlow["Branch Flow Check"]
Tag["Release Tag"] --> CD["CD Workflow"]
CD --> Deploy["Deploy Target (future)"]
```

**Diagram sources**
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/branch-flow.yml:1-28](file://.github/workflows/branch-flow.yml#L1-L28)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

**Section sources**
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/branch-flow.yml:1-28](file://.github/workflows/branch-flow.yml#L1-L28)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

### Local Development Scripts
- Setup:
  - Copies .env.example to .env if missing.
  - Ensures PostgreSQL container exists.
  - Creates virtual environment and installs backend dependencies.
- Development:
  - Starts existing PostgreSQL container.
  - Runs backend with auto-reload enabled.
- Build:
  - Builds Docker images using Docker Compose.

**Section sources**
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)
- [scripts/dev.sh:1-15](file://scripts/dev.sh#L1-L15)
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)

## Dependency Analysis
The following diagram shows key runtime dependencies between services and configuration modules.

```mermaid
graph LR
FE["Frontend Container"] --> BE["Backend Container"]
BE --> CFG["Settings (config.py)"]
BE --> DB["PostgreSQL"]
CFG --> DBURL["SQLAlchemy URL"]
DBURL --> DB
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [backend/app/core/database.py:1-42](file://backend/app/core/database.py#L1-L42)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [backend/app/core/database.py:1-42](file://backend/app/core/database.py#L1-L42)

## Performance Considerations
- Container image optimization:
  - Use slim/base images and multi-stage builds where applicable to reduce image size and attack surface.
  - Cache dependency layers to speed up rebuilds.
- Runtime tuning:
  - Configure connection pooling and timeouts for database connections.
  - Enable request buffering and compression in the web server/proxy.
- Frontend caching:
  - Leverage Next.js build caching and service workers for improved load times.
- Monitoring:
  - Implement structured logging and metrics collection for latency, throughput, and error rates.
  - Use health endpoints for readiness/liveness probes.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Missing database password:
  - Ensure POSTGRES_PASSWORD is set in environment; Compose requires it for backend startup.
- Unexpected database schema:
  - The database health endpoint validates the active schema; mismatches return 503.
- Database connectivity issues:
  - Verify network reachability and credentials; use health endpoints to diagnose.
- Frontend dependency drift:
  - The entrypoint compares package-lock hash and reinstalls dependencies when changed.

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/api/health.py:1-47](file://backend/app/api/health.py#L1-L47)
- [frontend/docker-entrypoint.sh:1-28](file://frontend/docker-entrypoint.sh#L1-L28)

## Conclusion
The AI-Powered Emergency Triage System is containerized with clear separation between backend and frontend services, orchestrated via Docker Compose for local development. Configuration is managed through environment variables and Pydantic settings, with robust health checks for application and database states. CI enforces branch flow and runs targeted tests and linting, while CD is prepared for future deployment integrations. Following the guidelines in this document will help maintain secure, scalable, and observable deployments across environments.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Environment Variables Reference
- Backend:
  - POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_SCHEMA
  - APP_DEBUG, ACCESS_TOKEN_EXPIRE_MINUTES, JWT_ALGORITHM
- Frontend:
  - NEXT_PUBLIC_API_URL, BACKEND_API_URL, NEXT_TELEMETRY_DISABLED
- Ports:
  - BACKEND_PORT, FRONTEND_PORT

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

### Database Notes
- Current operational database is PostgreSQL with a defined schema.
- Migrations and seed scripts in repository are for prototype purposes and should not be run against the operational database.
- Backend does not perform DDL operations; it maps to existing schema.

**Section sources**
- [database/README.md:1-18](file://database/README.md#L1-L18)