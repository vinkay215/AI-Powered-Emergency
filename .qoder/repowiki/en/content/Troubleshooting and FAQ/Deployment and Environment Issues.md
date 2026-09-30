# Deployment and Environment Issues

<cite>
**Referenced Files in This Document**
- [docker-compose.yml](file://docker-compose.yml)
- [backend/Dockerfile](file://backend/Dockerfile)
- [frontend/Dockerfile](file://frontend/Dockerfile)
- [frontend/docker-entrypoint.sh](file://frontend/docker-entrypoint.sh)
- [backend/app/core/config.py](file://backend/app/core/config.py)
- [backend/app/core/database.py](file://backend/app/core/database.py)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/requirements.txt](file://backend/requirements.txt)
- [frontend/package.json](file://frontend/package.json)
- [backend/.dockerignore](file://backend/.dockerignore)
- [scripts/build.sh](file://scripts/build.sh)
- [scripts/dev.sh](file://scripts/dev.sh)
- [scripts/setup.sh](file://scripts/setup.sh)
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
- [.github/workflows/cd.yml](file://.github/workflows/cd.yml)
- [database/README.md](file://database/README.md)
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
This document provides comprehensive troubleshooting guidance for deployment and environment-related issues in the AI-Powered Emergency Triage System. It focuses on Docker container startup failures, network connectivity between services, volume mounting problems, CI/CD pipeline failures, build errors, deployment script issues, environment variable configuration, secret management, service discovery, Kubernetes readiness, cloud platform integration, production setup, rollback procedures, backup and recovery, and disaster recovery planning for critical healthcare operations.

## Project Structure
The system is composed of:
- Backend API (FastAPI + SQLAlchemy + PostgreSQL)
- Frontend (Next.js)
- Database (PostgreSQL 16)
- Docker Compose orchestration
- GitHub Actions for CI and CD placeholders
- Scripts to bootstrap development and builds

```mermaid
graph TB
subgraph "Compose Services"
FE["Frontend (Next.js)"]
BE["Backend (FastAPI)"]
DB["PostgreSQL 16"]
end
FE --> |"HTTP requests"| BE
BE --> |"SQLAlchemy connection"| DB
FE --> |"Dev proxy / API URL"| BE
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [database/README.md:1-18](file://database/README.md#L1-L18)

## Core Components
- Configuration: Pydantic Settings loads environment variables from repository-level .env files and constructs a safe SQLAlchemy URL.
- Database: Engine uses pool pre-ping and recycle; sets search_path to the operational schema.
- API: FastAPI app registers health and v1 routers, CORS for local dev, and global exception handlers including database unavailability.
- Orchestration: docker-compose defines backend and frontend with env_file, environment overrides, ports, volumes, and dependencies.
- CI/CD: GitHub Actions run Python import checks and tests for backend; lint for frontend; CD placeholder for releases.
- Scripts: Build, dev, and setup scripts automate common tasks.

**Section sources**
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)
- [backend/app/core/database.py:15-42](file://backend/app/core/database.py#L15-L42)
- [backend/app/main.py:11-64](file://backend/app/main.py#L11-L64)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)
- [scripts/dev.sh:1-15](file://scripts/dev.sh#L1-L15)
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)

## Architecture Overview
End-to-end request flow during development and production:

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant FE as "Frontend Container"
participant BE as "Backend Container"
participant DB as "PostgreSQL"
Browser->>FE : Open UI
FE->>BE : HTTP request to NEXT_PUBLIC_API_URL
BE->>DB : SQLAlchemy query (pool_pre_ping)
DB-->>BE : Result or error
BE-->>FE : JSON response
FE-->>Browser : Render UI
```

**Diagram sources**
- [docker-compose.yml:30-47](file://docker-compose.yml#L30-L47)
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)
- [backend/app/main.py:17-26](file://backend/app/main.py#L17-L26)

## Detailed Component Analysis

### Docker Compose and Service Connectivity
- Backend service exposes port 8000 and reads env_file plus explicit environment variables. POSTGRES_PASSWORD is required at runtime.
- Frontend depends on backend and sets NEXT_PUBLIC_API_URL and BACKEND_API_URL.
- Volumes mount source code for hot reload and cache node_modules and Next build artifacts.

Common issues and resolutions:
- Missing POSTGRES_PASSWORD: The compose file enforces this via an environment expansion that fails if not set. Ensure .env contains POSTGRES_PASSWORD.
- Network reachability: In compose, backend uses host.docker.internal by default for POSTGRES_HOST when not provided. If your Postgres runs outside compose, ensure it is reachable and firewall rules allow traffic.
- Port conflicts: Ports 8000 and 3000 are mapped via variables. Change BACKEND_PORT or FRONTEND_PORT if they conflict with local services.
- Volume permissions: On some systems, mounted directories may have ownership issues. Ensure user IDs match or adjust permissions.

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

### Backend Container Startup Failures
Symptoms:
- Uvicorn fails to start due to missing dependencies or invalid settings.
- Application crashes on startup because secrets or database URLs are invalid.

Checklist:
- Verify base image and requirements install succeed in backend/Dockerfile.
- Confirm requirements.txt lists all needed packages.
- Ensure .env exists and includes secret_key, JWT_ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES, and database credentials.
- Validate that the application can import app.main without errors (CI does this).

Diagnostics:
- Inspect container logs for import errors or missing environment variables.
- Run a minimal import check locally similar to CI step.

**Section sources**
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)
- [.github/workflows/ci.yml:15-27](file://.github/workflows/ci.yml#L15-L27)

### Frontend Container Startup Failures
Symptoms:
- Entrypoint exits with “Missing package-lock.json”.
- Dependencies not synchronized causing build/runtime errors.

Resolution:
- Ensure package-lock.json is present and committed.
- The entrypoint compares lock hash to installed state and re-runs npm ci when changed.
- Node version must satisfy engines constraints.

**Section sources**
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [frontend/docker-entrypoint.sh:1-28](file://frontend/docker-entrypoint.sh#L1-L28)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)

### Database Connectivity and Schema
- The engine sets search_path to the operational schema and application name.
- Pool pre-ping helps detect stale connections; recycle prevents long-lived dead connections.
- Operational database is PostgreSQL 16 with schema ai_emergency_research. Do not run prototype migrations against production.

Troubleshooting:
- Connection refused: Check POSTGRES_HOST, POSTGRES_PORT, and network reachability.
- Authentication failed: Verify POSTGRES_USER and POSTGRES_PASSWORD.
- Schema mismatch: Ensure search_path includes ai_emergency_research and models map to existing tables.

**Section sources**
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)
- [database/README.md:1-18](file://database/README.md#L1-L18)

### Environment Variables and Secrets Management
Key variables:
- Backend: secret_key, ACCESS_TOKEN_EXPIRE_MINUTES, JWT_ALGORITHM, POSTGRES_* variables.
- Frontend: NEXT_PUBLIC_API_URL, BACKEND_API_URL.
- Compose: POSTGRES_PASSWORD is mandatory; other values have defaults but should be overridden in .env for production.

Guidance:
- Use .env for local development; never commit secrets.
- For production, inject secrets via orchestrator (Kubernetes Secrets, Cloud Secret Manager) rather than files.
- Validate presence of required variables before starting services.

**Section sources**
- [docker-compose.yml:8-19](file://docker-compose.yml#L8-L19)
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)

### Service Discovery and CORS
- Frontend calls backend using NEXT_PUBLIC_API_URL. In compose, this typically points to http://localhost:8000 for browser access.
- Backend allows CORS from http://localhost:3000 in development. For production, restrict origins to trusted domains.

Issues:
- Mixed content or blocked requests: Ensure NEXT_PUBLIC_API_URL matches the actual backend endpoint and CORS allows the origin.
- Reverse proxy: When behind a proxy, configure X-Forwarded headers and update CORS accordingly.

**Section sources**
- [docker-compose.yml:30-47](file://docker-compose.yml#L30-L47)
- [backend/app/main.py:17-23](file://backend/app/main.py#L17-L23)

### CI/CD Pipeline Failures
CI:
- Runs Python import check and selected tests for backend.
- Installs Node and lints frontend.

Failure causes:
- Missing or incompatible Python/Node versions in runner.
- Import errors in app.main.
- Test failures or missing dependencies.

CD:
- Placeholder workflow triggered by tags; no deployment steps yet.

Remediation:
- Pin runner images and tool versions.
- Add caching for pip and npm to speed up builds.
- Implement artifact publishing and deployment jobs in CD.

**Section sources**
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

### Build and Deployment Scripts
- build.sh runs docker compose build across services.
- dev.sh starts PostgreSQL container and launches backend with reload.
- setup.sh creates .env from example, ensures virtualenv, and installs backend dependencies.

Common issues:
- build.sh fails due to Docker daemon not running or insufficient permissions.
- dev.sh fails if PostgreSQL container is not named ai-emergency-postgres or cannot start.
- setup.sh fails if python3 or venv creation is unavailable.

**Section sources**
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)
- [scripts/dev.sh:1-15](file://scripts/dev.sh#L1-L15)
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)

### Kubernetes and Production Setup
Recommendations:
- Deploy backend and frontend as separate Deployments with Replicas.
- Expose services via Ingress or LoadBalancer; enforce HTTPS.
- Store secrets in Kubernetes Secrets or external secret manager.
- Configure Liveness and Readiness probes:
  - Backend: GET /health or root endpoint.
  - Frontend: GET / or a known static asset.
- Set resource requests/limits and horizontal pod autoscaling based on CPU/memory or custom metrics.
- Use PersistentVolumeClaims for database data and backups.
- Configure PodDisruptionBudgets for high availability.
- Enable structured logging and centralized log aggregation.
- Use network policies to restrict ingress/egress.

Health and readiness:
- The API returns a root endpoint and includes a health router; use these for probes.
- Database connectivity is validated by pool_pre_ping; consider adding a dedicated /healthz that attempts a lightweight query.

**Section sources**
- [backend/app/main.py:25-64](file://backend/app/main.py#L25-L64)
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)

### Rollback Procedures
- Maintain immutable container images tagged with semantic versions.
- Use Git tags to trigger deployments; keep previous stable images available.
- In Kubernetes, perform rolling updates and revert by redeploying the last known good tag.
- Keep database migration strategy backward compatible; avoid destructive changes without multi-step rollout.
- Maintain feature flags to toggle risky functionality without redeploying.

### Backup and Recovery
- Backups:
  - Schedule regular logical backups of PostgreSQL (e.g., pg_dump) to secure storage.
  - Encrypt backups and retain according to compliance requirements.
- Recovery:
  - Restore to a staging environment first to validate integrity.
  - Apply migrations in order; test application compatibility.
  - Plan maintenance windows and communicate downtime if necessary.
- DR testing:
  - Periodically simulate failure scenarios and measure RTO/RPO.
  - Document runbooks for incident responders.

[No sources needed since this section provides general guidance]

### Disaster Recovery Planning
- Define RTO and RPO aligned with healthcare SLAs.
- Multi-region replication for database where feasible.
- Immutable infrastructure and infrastructure-as-code for rapid rebuild.
- Incident response playbooks and postmortems.
- Regular drills and audits.

[No sources needed since this section provides general guidance]

## Dependency Analysis
Runtime and build-time dependencies:

```mermaid
graph LR
A["docker-compose.yml"] --> B["backend/Dockerfile"]
A --> C["frontend/Dockerfile"]
B --> D["backend/requirements.txt"]
C --> E["frontend/package.json"]
F[".github/workflows/ci.yml"] --> B
F --> C
G["scripts/build.sh"] --> A
H["scripts/dev.sh"] --> A
I["scripts/setup.sh"] --> D
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)
- [scripts/dev.sh:1-15](file://scripts/dev.sh#L1-L15)
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)
- [scripts/dev.sh:1-15](file://scripts/dev.sh#L1-L15)
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)

## Performance Considerations
- Database pooling: pool_pre_ping and pool_recycle reduce connection churn and stale connections. Tune based on workload.
- Image size: Backend uses slim Python image; ensure only required packages are installed.
- Frontend caching: node_modules and .next caches are persisted via volumes in compose; in production, use appropriate caching layers.
- Probes and scaling: Use readiness probes to prevent traffic to unhealthy pods; scale horizontally under load.

**Section sources**
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [docker-compose.yml:42-45](file://docker-compose.yml#L42-L45)

## Troubleshooting Guide

### Docker Container Startup Failures
- Backend fails to start:
  - Check for missing POSTGRES_PASSWORD or invalid database credentials.
  - Verify requirements install succeeded and imports work.
  - Review logs for exceptions during application initialization.
- Frontend fails to start:
  - Ensure package-lock.json exists and matches installed modules.
  - Confirm Node version satisfies engines constraints.

Actions:
- Rebuild images after updating dependencies.
- Validate environment variables and secrets.
- Use docker compose logs to inspect service output.

**Section sources**
- [docker-compose.yml:8-19](file://docker-compose.yml#L8-L19)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/docker-entrypoint.sh:1-28](file://frontend/docker-entrypoint.sh#L1-L28)

### Network Connectivity Problems Between Services
- Frontend cannot reach backend:
  - Verify NEXT_PUBLIC_API_URL points to the correct address.
  - Check CORS settings if making cross-origin requests from browser.
- Backend cannot connect to database:
  - Confirm POSTGRES_HOST resolves correctly (host.docker.internal vs service name).
  - Ensure firewall and security groups allow traffic on POSTGRES_PORT.

Actions:
- Test connectivity with curl or ping from within containers.
- Adjust CORS to include production origins.
- Use service names in compose networks instead of localhost for inter-service communication.

**Section sources**
- [docker-compose.yml:30-47](file://docker-compose.yml#L30-L47)
- [backend/app/main.py:17-23](file://backend/app/main.py#L17-L23)

### Volume Mounting Issues
- Hot reload not working:
  - Ensure source directories are mounted into containers.
  - Check file permissions and SELinux/AppArmor contexts.
- Cache corruption:
  - Clear node_modules and .next caches when switching branches or dependency versions.

Actions:
- Remove stale caches and rebuild.
- Adjust volume mounts for read-only where appropriate in production.

**Section sources**
- [docker-compose.yml:20-28](file://docker-compose.yml#L20-L28)
- [docker-compose.yml:42-45](file://docker-compose.yml#L42-L45)

### CI/CD Pipeline Failures
- Backend import or test failures:
  - Fix import errors and ensure environment variables are mocked or provided in CI.
  - Pin Python version and dependencies.
- Frontend lint or build failures:
  - Ensure Node version matches engines; fix lint errors.
- CD not deploying:
  - Implement deployment steps in cd.yml and integrate with target platform.

Actions:
- Add caching for faster builds.
- Introduce artifact uploads and deployment jobs.
- Use matrix builds for multiple environments.

**Section sources**
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

### Build Process Errors
- Docker build fails:
  - Check base image availability and network access for package downloads.
  - Ensure .dockerignore excludes unnecessary files to speed up builds.
- npm ci fails:
  - Validate package-lock.json integrity and registry access.

Actions:
- Update base images and pin versions.
- Use mirrors or private registries if needed.

**Section sources**
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [backend/.dockerignore:1-12](file://backend/.dockerignore#L1-L12)

### Deployment Script Issues
- build.sh fails:
  - Ensure Docker daemon is running and accessible.
- dev.sh fails:
  - Verify PostgreSQL container name and status.
- setup.sh fails:
  - Ensure python3 and venv are available; fix PATH if necessary.

Actions:
- Add error handling and logging to scripts.
- Provide usage instructions and prerequisites.

**Section sources**
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)
- [scripts/dev.sh:1-15](file://scripts/dev.sh#L1-L15)
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)

### Environment Variable Configuration Problems
- Missing or incorrect variables cause startup failures or runtime errors.
- Required variables:
  - POSTGRES_PASSWORD (enforced by compose)
  - secret_key, ACCESS_TOKEN_EXPIRE_MINUTES, JWT_ALGORITHM
  - NEXT_PUBLIC_API_URL for frontend

Actions:
- Centralize environment documentation and validation.
- Use config maps/secrets in production.

**Section sources**
- [docker-compose.yml:8-19](file://docker-compose.yml#L8-L19)
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)

### Secret Management Issues
- Avoid storing secrets in source control.
- Use orchestrator-native secret stores.
- Rotate secrets regularly and audit access.

[No sources needed since this section provides general guidance]

### Service Discovery Failures
- DNS resolution issues in orchestrated environments.
- Misconfigured endpoints in frontend configuration.

Actions:
- Use internal service names and consistent networking.
- Validate endpoints with health checks.

**Section sources**
- [docker-compose.yml:30-47](file://docker-compose.yml#L30-L47)

### Kubernetes Deployments
- Create Deployments, Services, ConfigMaps, and Secrets.
- Add probes and resource limits.
- Use Ingress for external access with TLS termination.
- Implement HorizontalPodAutoscaler for scaling.

[No sources needed since this section provides general guidance]

### Cloud Platform Integration
- Use managed PostgreSQL with backups enabled.
- Store secrets in cloud secret managers.
- Configure load balancers and WAF as needed.
- Monitor with cloud-native observability tools.

[No sources needed since this section provides general guidance]

### Production Environment Setup
- Harden images and minimize attack surface.
- Enable auditing and logging.
- Enforce least privilege for service accounts.
- Perform penetration testing and vulnerability scans.

[No sources needed since this section provides general guidance]

### Rollback Procedures
- Tag images semantically and promote through environments.
- Use GitOps workflows to manage desired state.
- Keep previous versions available for quick rollback.

[No sources needed since this section provides general guidance]

### Backup and Recovery Processes
- Automate database backups and retention policies.
- Test restore procedures regularly.
- Document recovery steps and assign responsibilities.

[No sources needed since this section provides general guidance]

### Disaster Recovery Planning
- Define RTO/RPO and design architecture accordingly.
- Practice failover and recovery drills.
- Maintain updated runbooks and contact trees.

[No sources needed since this section provides general guidance]

## Conclusion
This guide addresses common deployment and environment pitfalls for the AI-Powered Emergency Triage System. By validating environment variables, ensuring network and volume correctness, strengthening CI/CD, and adopting robust Kubernetes and production practices, teams can maintain reliable, secure, and scalable operations suitable for critical healthcare workflows.

## Appendices

### Quick Reference: Key Files and Roles
- docker-compose.yml: Orchestrates services, ports, volumes, and environment.
- backend/Dockerfile: Defines backend runtime and command.
- frontend/Dockerfile: Defines frontend runtime and entrypoint behavior.
- frontend/docker-entrypoint.sh: Synchronizes dependencies and caches.
- backend/app/core/config.py: Loads and validates settings from environment.
- backend/app/core/database.py: Configures SQLAlchemy engine and session.
- backend/app/main.py: Registers routes, CORS, and exception handlers.
- backend/requirements.txt: Backend Python dependencies.
- frontend/package.json: Frontend dependencies and scripts.
- scripts/*: Development and build automation.
- .github/workflows/*: CI and CD pipelines.
- database/README.md: Operational database notes and warnings.

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [frontend/docker-entrypoint.sh:1-28](file://frontend/docker-entrypoint.sh#L1-L28)
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)
- [backend/app/core/database.py:15-42](file://backend/app/core/database.py#L15-L42)
- [backend/app/main.py:11-64](file://backend/app/main.py#L11-L64)
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)
- [scripts/dev.sh:1-15](file://scripts/dev.sh#L1-L15)
- [scripts/setup.sh:1-26](file://scripts/setup.sh#L1-L26)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)
- [database/README.md:1-18](file://database/README.md#L1-L18)