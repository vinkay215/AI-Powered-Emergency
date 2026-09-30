# Production Deployment

<cite>
**Referenced Files in This Document**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/Dockerfile](file://backend/Dockerfile)
- [frontend/Dockerfile](file://frontend/Dockerfile)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/app/core/config.py](file://backend/app/core/config.py)
- [backend/app/core/database.py](file://backend/app/core/database.py)
- [backend/app/core/security.py](file://backend/app/core/security.py)
- [database/migrations/db.sql](file://database/migrations/db.sql)
- [database/README.md](file://database/README.md)
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
- [.github/workflows/cd.yml](file://.github/workflows/cd.yml)
- [backend/requirements.txt](file://backend/requirements.txt)
- [frontend/package.json](file://frontend/package.json)
- [scripts/setup.sh](file://scripts/setup.sh)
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
This document provides production deployment guidance for the AI-Powered Emergency Triage System. It covers containerization, environment configuration and secrets management, database migration procedures, scaling and high availability, disaster recovery and rollback strategies, security hardening (including SSL/TLS), and compliance considerations for healthcare applications. It also includes step-by-step deployment guides for common production scenarios and troubleshooting advice.

## Project Structure
The system consists of:
- Backend API (FastAPI + Uvicorn) with PostgreSQL connectivity and JWT-based authentication
- Frontend (Next.js) served via a Node-based container
- Docker Compose for local development and orchestration reference
- CI/CD workflows for continuous integration and a placeholder continuous delivery pipeline
- Database schema and migrations under database/migrations

```mermaid
graph TB
subgraph "Runtime"
FE["Frontend Container<br/>Node 20"]
BE["Backend Container<br/>Python 3.12 / FastAPI"]
DB["PostgreSQL 16"]
end
subgraph "CI/CD"
CI[".github/workflows/ci.yml"]
CD[".github/workflows/cd.yml"]
end
FE --> |"HTTP"| BE
BE --> |"SQLAlchemy"| DB
CI --> |"Build/Test"| BE
CI --> |"Lint/Typecheck"| FE
CD --> |"Release trigger"| BE
```

**Diagram sources**
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

**Section sources**
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

## Core Components
- Application runtime:
  - Backend exposes a FastAPI app with CORS middleware and health endpoints; it serves JSON responses and standardized error handling.
  - Frontend is a Next.js application built with Node 20 and served via its own container.
- Configuration and secrets:
  - Settings are loaded from environment variables and optional .env files using Pydantic settings.
  - Secrets include database credentials and JWT signing key.
- Database:
  - SQLAlchemy engine configured with connection pooling and search path to the operational schema.
  - The project explicitly avoids running DDL at runtime; migrations must be applied externally.
- Security:
  - Password hashing with Argon2 and JWT token creation/verification with HS256.
  - Token validation enforces required claims and expiration.

**Section sources**
- [backend/app/main.py:1-64](file://backend/app/main.py#L1-L64)
- [backend/app/core/config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [backend/app/core/database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [backend/app/core/security.py:1-85](file://backend/app/core/security.py#L1-L85)

## Architecture Overview
Production architecture should place a reverse proxy or load balancer in front of the backend and frontend containers, terminate TLS at the edge, and route traffic to multiple replicas behind a service mesh or platform load balancer. PostgreSQL should be a managed service with backups enabled.

```mermaid
graph TB
Client["Clients (Web/Mobile)"]
LB["Load Balancer / Ingress<br/>TLS Termination"]
FE["Frontend Service<br/>Next.js"]
BE["Backend Service<br/>FastAPI"]
DB["Managed PostgreSQL<br/>Backups Enabled"]
Cache["Optional Caching<br/>Redis (future)"]
Client --> LB
LB --> FE
LB --> BE
BE --> DB
BE --> Cache
```

[No sources needed since this diagram shows conceptual architecture, not specific code structure]

## Detailed Component Analysis

### Backend API and Error Handling
- The FastAPI application registers CORS middleware, includes routers, and defines exception handlers for resource-not-found, conflict, invalid state, and database errors.
- A root endpoint returns API metadata and docs URL.

```mermaid
sequenceDiagram
participant C as "Client"
participant API as "FastAPI App"
participant DB as "PostgreSQL"
C->>API : "HTTP Request"
API->>API : "CORS & Routing"
API->>DB : "Query/Write"
DB-->>API : "Result or Error"
API-->>C : "JSON Response<br/>Standardized Errors"
```

**Diagram sources**
- [backend/app/main.py:1-64](file://backend/app/main.py#L1-L64)

**Section sources**
- [backend/app/main.py:1-64](file://backend/app/main.py#L1-L64)

### Configuration and Secrets Management
- Settings class loads values from environment variables and optional .env files.
- Sensitive fields use SecretStr to avoid accidental logging.
- Database URL is constructed safely without string interpolation of secrets.
- JWT algorithm and token lifetime are configurable.

```mermaid
flowchart TD
Start(["Process Start"]) --> LoadEnv["Load Environment Variables"]
LoadEnv --> BuildURL["Build SQLAlchemy URL Safely"]
BuildURL --> ValidateSecrets{"Secrets Present?"}
ValidateSecrets --> |Yes| Ready["App Ready"]
ValidateSecrets --> |No| Fail["Fail Startup<br/>Missing Secrets"]
```

**Diagram sources**
- [backend/app/core/config.py:1-58](file://backend/app/core/config.py#L1-L58)

**Section sources**
- [backend/app/core/config.py:1-58](file://backend/app/core/config.py#L1-L58)

### Database Connectivity and Migration Strategy
- Engine uses connection pooling with pre-ping and recycle settings.
- Search path set to the operational schema; no DDL executed at runtime.
- Migrations must be applied outside the application lifecycle.

```mermaid
flowchart TD
Init["App Init"] --> Connect["Create Engine & SessionFactory"]
Connect --> Ping["Pool Pre-Ping on Connections"]
Ping --> Query["Request-Scope Sessions"]
Query --> Close["Close Session on Exit"]
```

**Diagram sources**
- [backend/app/core/database.py:1-42](file://backend/app/core/database.py#L1-L42)

**Section sources**
- [backend/app/core/database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [database/README.md:1-18](file://database/README.md#L1-L18)

### Authentication and Security
- Passwords hashed with Argon2; verification handles invalid hashes securely.
- JWT tokens created with HS256 and validated with required claims and expiry checks.
- Missing secret key raises a configuration error during token operations.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Auth as "Security Module"
Client->>Auth : "Login Credentials"
Auth->>Auth : "Hash/Verify Password"
Auth->>Auth : "Create/Decode JWT"
Auth-->>Client : "Access Token"
```

**Diagram sources**
- [backend/app/core/security.py:1-85](file://backend/app/core/security.py#L1-L85)

**Section sources**
- [backend/app/core/security.py:1-85](file://backend/app/core/security.py#L1-L85)

### Containerization and Orchestration
- Backend container runs Uvicorn on port 8000 with Python 3.12 slim image.
- Frontend container uses Node 20 Alpine, installs dependencies, and starts dev server by default; adjust CMD for production builds.
- docker-compose defines services, environment variables, ports, volumes, and restart policies.

```mermaid
graph LR
DevCompose["docker-compose.yml"] --> BE["Backend Image"]
DevCompose --> FE["Frontend Image"]
BE --> |"Port 8000"| Host["Host Ports"]
FE --> |"Port 3000"| Host
```

**Diagram sources**
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

**Section sources**
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

### CI/CD Pipelines
- CI runs Python setup, dependency install, import check, and selected tests for backend; frontend lint/typecheck.
- CD is currently a placeholder triggered by tags or workflow dispatch.

```mermaid
flowchart TD
Push["Push/PR"] --> CI[".github/workflows/ci.yml"]
CI --> TestBE["Backend Tests"]
CI --> LintFE["Frontend Lint/Typecheck"]
Tag["Tag v*"] --> CD[".github/workflows/cd.yml"]
CD --> Placeholder["Deployment Placeholder"]
```

**Diagram sources**
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

**Section sources**
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

## Dependency Analysis
Key runtime dependencies:
- Backend: FastAPI, Uvicorn, SQLAlchemy, psycopg, Pydantic, Pydantic Settings, Argon2, PyJWT, Alembic, pytest, httpx.
- Frontend: Next.js ecosystem with React, TypeScript, testing tools, and OpenAPI generation script.

```mermaid
graph TB
BE["Backend Runtime"] --> FastAPI["FastAPI"]
BE --> Uvicorn["Uvicorn"]
BE --> SQLAlchemy["SQLAlchemy"]
BE --> Psycopg["psycopg"]
BE --> Pydantic["Pydantic"]
BE --> Argon2["Argon2"]
BE --> JWT["PyJWT"]
FE["Frontend Runtime"] --> Next["Next.js"]
FE --> React["React"]
FE --> TS["TypeScript"]
```

**Diagram sources**
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)

**Section sources**
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:1-57](file://frontend/package.json#L1-L57)

## Performance Considerations
- Connection pooling:
  - Use pool_pre_ping and pool_recycle to maintain healthy connections and avoid stale sessions.
- Scaling:
  - Run multiple backend replicas behind a load balancer; ensure stateless design and externalize sessions if needed.
  - Scale frontend independently; consider CDN caching for static assets.
- Database:
  - Use read replicas for heavy reads; tune connection limits per replica based on replica count.
  - Indexes exist for frequent queries; validate query plans under load.
- Observability:
  - Add structured logging, metrics, and tracing; expose health endpoints for readiness/liveness probes.
- Caching:
  - Introduce Redis for session storage or response caching where appropriate.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing secrets:
  - Ensure POSTGRES_PASSWORD and SECRET_KEY are set; startup will fail if required secrets are absent.
- Database connectivity:
  - Verify host, port, database name, user, password, and schema; confirm network access and firewall rules.
- CORS errors:
  - Update allowed origins to match your frontend domain; ensure credentials are permitted when needed.
- Health checks:
  - Use the health endpoint to verify service status; monitor 503 responses indicating database unavailability.
- Frontend build:
  - Confirm Node version matches requirements; ensure package-lock integrity and cache directories are mounted correctly.

**Section sources**
- [backend/app/core/config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [backend/app/core/database.py:1-42](file://backend/app/core/database.py#L1-L42)
- [backend/app/main.py:1-64](file://backend/app/main.py#L1-L64)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

## Conclusion
This guide outlines how to deploy the AI-Powered Emergency Triage System in production with secure configuration, robust database practices, scalable container orchestration, and comprehensive observability. Follow the step-by-step scenarios below to deploy across cloud platforms or Kubernetes, apply migrations safely, manage secrets, and implement high availability and disaster recovery aligned with healthcare compliance needs.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Appendix A: Environment Configuration and Secrets
- Required environment variables:
  - Database: POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_SCHEMA
  - JWT: SECRET_KEY, ACCESS_TOKEN_EXPIRE_MINUTES, JWT_ALGORITHM
  - App: APP_DEBUG, APP_NAME, APP_ENV
  - Frontend: NEXT_PUBLIC_API_URL, BACKEND_API_URL
- Best practices:
  - Store secrets in a vault or platform secret manager; inject into containers at runtime.
  - Never commit secrets to version control; use .env.example templates only.
  - Rotate secrets regularly and enforce least privilege for database users.

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:1-58](file://backend/app/core/config.py#L1-L58)
- [backend/app/core/security.py:1-85](file://backend/app/core/security.py#L1-L85)

### Appendix B: Database Migration Procedures
- Apply migrations outside the application:
  - Use a dedicated migration job or operator to run SQL against the target schema before deploying new versions.
  - Validate schema compatibility and run backward-compatible changes first.
- Backup before migration:
  - Take a snapshot or logical backup prior to applying changes.
- Rollback plan:
  - Keep previous migration scripts to revert if necessary; test rollbacks in staging.

**Section sources**
- [database/README.md:1-18](file://database/README.md#L1-L18)
- [database/migrations/db.sql:1-211](file://database/migrations/db.sql#L1-L211)

### Appendix C: Cloud Platform Deployment Scenarios

#### AWS
- Containers:
  - Build images and push to Amazon ECR; deploy via ECS Fargate or EKS.
- Networking:
  - Place an Application Load Balancer in front of services; enable HTTPS with ACM certificates.
- Secrets:
  - Use AWS Secrets Manager or Parameter Store; inject via task definitions or Helm values.
- Database:
  - Use Amazon RDS for PostgreSQL with automated backups and multi-AZ.
- CI/CD:
  - Extend CD workflow to build/push images and deploy via CodeDeploy or GitHub Actions to ECS/EKS.

[No sources needed since this section provides general guidance]

#### Azure
- Containers:
  - Use Azure Container Registry and deploy via AKS or Container Apps.
- Networking:
  - Configure Azure Application Gateway or AKS Ingress Controller with TLS termination.
- Secrets:
  - Use Azure Key Vault; integrate with AKS via CSI driver or environment injection.
- Database:
  - Use Azure Database for PostgreSQL with geo-redundant backups.
- CI/CD:
  - Extend CD workflow to publish artifacts and deploy to AKS using Helm or Kustomize.

[No sources needed since this section provides general guidance]

#### GCP
- Containers:
  - Use Google Container Registry and deploy via GKE or Cloud Run.
- Networking:
  - Configure Cloud Load Balancing or Ingress with managed TLS certificates.
- Secrets:
  - Use Secret Manager; mount or inject into pods/services.
- Database:
  - Use Cloud SQL for PostgreSQL with automated backups and high availability.
- CI/CD:
  - Extend CD workflow to build/push images and deploy via Cloud Deploy or GitHub Actions to GKE.

[No sources needed since this section provides general guidance]

### Appendix D: Kubernetes Orchestration
- Pods and Services:
  - Define Deployments for backend and frontend with resource requests/limits and liveness/readiness probes.
- ConfigMaps and Secrets:
  - Externalize configuration via ConfigMaps; store sensitive data in Secrets.
- Ingress:
  - Use an Ingress controller to terminate TLS and route to services.
- Horizontal Pod Autoscaler:
  - Configure HPA based on CPU/memory or custom metrics.
- Rolling Updates:
  - Use rolling update strategy with maxUnavailable and maxSurge for zero-downtime deployments.
- Database:
  - Do not run stateful databases in the same cluster unless necessary; prefer managed services.

[No sources needed since this section provides general guidance]

### Appendix E: High Availability and Load Balancing
- Multi-replica deployments:
  - Run at least two replicas per service; distribute traffic via load balancer.
- Database HA:
  - Use managed multi-AZ or primary/replica setups; configure connection routing appropriately.
- Health checks:
  - Implement readiness probes to remove unhealthy instances from rotation.
- Session affinity:
  - Avoid sticky sessions where possible; externalize sessions if required.

[No sources needed since this section provides general guidance]

### Appendix F: Disaster Recovery and Backups
- Database backups:
  - Enable automated backups and point-in-time recovery; test restore procedures regularly.
- Artifact retention:
  - Keep container images and Helm charts in registries with versioning and immutability.
- Rollback mechanisms:
  - Maintain previous deployment manifests; use blue/green or canary releases to minimize risk.
- Incident response:
  - Document runbooks for failure scenarios; practice drills periodically.

[No sources needed since this section provides general guidance]

### Appendix G: Security Hardening and Compliance
- TLS/SSL:
  - Terminate TLS at the edge; enforce HTTPS and redirect HTTP to HTTPS.
- Secrets management:
  - Use platform-native secret managers; rotate keys regularly.
- Least privilege:
  - Restrict database permissions to minimum required; isolate services with network policies.
- Compliance:
  - Align with HIPAA/GDPR requirements: audit logging, encryption at rest/in transit, access controls, and data minimization.
- Monitoring and auditing:
  - Enable audit logs for database and application; centralize logs and alerts.

[No sources needed since this section provides general guidance]

### Appendix H: Step-by-Step Deployment Guides

#### Local Development with Docker Compose
- Prepare environment:
  - Create .env with required variables; ensure POSTGRES_PASSWORD is set.
- Start services:
  - Run docker-compose up to start backend and frontend; access frontend on port 3000 and backend on port 8000.
- Verify health:
  - Check backend health endpoint and frontend accessibility.

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [scripts/setup.sh:1-25](file://scripts/setup.sh#L1-L25)

#### Production on Kubernetes
- Build images:
  - Build backend and frontend images; push to registry.
- Create secrets and configmaps:
  - Store database credentials and JWT secrets; create ConfigMaps for non-sensitive configuration.
- Deploy services:
  - Apply Deployment and Service manifests; configure Ingress for TLS termination.
- Configure autoscaling:
  - Set HPA thresholds based on observed metrics.
- Validate rollout:
  - Monitor rollout status and health endpoints; perform smoke tests.

[No sources needed since this section provides general guidance]

#### Production on AWS (ECS/Fargate)
- Push images to ECR.
- Create task definitions with environment variables and secrets from Secrets Manager.
- Register tasks behind an Application Load Balancer with HTTPS listener.
- Enable auto-scaling and health checks.

[No sources needed since this section provides general guidance]

#### Production on Azure (AKS)
- Push images to ACR.
- Create Helm chart with values for secrets and configuration.
- Deploy to AKS; configure Ingress with managed TLS.
- Enable monitoring and autoscaling.

[No sources needed since this section provides general guidance]

#### Production on GCP (GKE)
- Push images to GCR.
- Create manifests with ConfigMaps and Secrets.
- Deploy to GKE; configure Ingress with managed certificates.
- Enable autoscaling and logging.

[No sources needed since this section provides general guidance]

### Appendix I: CI/CD Enhancements
- Extend CI:
  - Add integration tests, security scans, and artifact publishing.
- Implement CD:
  - Replace placeholder with actual deployment steps to target environments.
- Enforce branch protection:
  - Require PR reviews and passing CI before merging.

**Section sources**
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)