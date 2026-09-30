# Docker Containerization

<cite>
**Referenced Files in This Document**
- [docker-compose.yml](file://docker-compose.yml)
- [backend/Dockerfile](file://backend/Dockerfile)
- [frontend/Dockerfile](file://frontend/Dockerfile)
- [frontend/docker-entrypoint.sh](file://frontend/docker-entrypoint.sh)
- [backend/.dockerignore](file://backend/.dockerignore)
- [frontend/.dockerignore](file://frontend/.dockerignore)
- [scripts/build.sh](file://scripts/build.sh)
- [backend/app/core/config.py](file://backend/app/core/config.py)
- [backend/app/core/database.py](file://backend/app/core/database.py)
- [frontend/next.config.ts](file://frontend/next.config.ts)
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
- [.github/workflows/cd.yml](file://.github/workflows/cd.yml)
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
This document explains how the AI-Powered Emergency Triage System is containerized using Docker and Docker Compose. It covers the multi-service setup (backend, frontend, and database), networking between services, volume management for data persistence, environment variable configuration, and build strategies. It also provides guidance for development versus production configurations, debugging containerized applications, troubleshooting common issues, and extending the stack with additional services such as Redis or message queues.

## Project Structure
The repository includes:
- Backend service (FastAPI) with its own Dockerfile and .dockerignore
- Frontend service (Next.js) with its own Dockerfile, entrypoint script, and .dockerignore
- A top-level docker-compose.yml that orchestrates services, volumes, ports, and environment variables
- Scripts to build images and CI/CD workflows

```mermaid
graph TB
subgraph "Compose Services"
FE["Frontend (Next.js)"]
BE["Backend (FastAPI)"]
DB["Database (PostgreSQL)"]
end
subgraph "Volumes"
VNM["frontend_node_modules"]
VNC["frontend_next_cache"]
end
FE --> |"HTTP API calls"| BE
BE --> |"SQLAlchemy connections"| DB
FE --> |"node_modules cache"| VNM
FE --> |".next cache"| VNC
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [frontend/docker-entrypoint.sh:1-28](file://frontend/docker-entrypoint.sh#L1-L28)
- [backend/.dockerignore:1-12](file://backend/.dockerignore#L1-L12)
- [frontend/.dockerignore:1-11](file://frontend/.dockerignore#L1-L11)
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)

## Core Components
- Backend (FastAPI): Runs via Uvicorn, reads settings from environment variables, and connects to PostgreSQL using SQLAlchemy.
- Frontend (Next.js): Development server runs inside a Node image; an entrypoint script synchronizes dependencies based on package-lock.json changes and clears stale caches when needed.
- Database: Not defined in compose here; the backend expects a reachable PostgreSQL instance at the configured host/port/schema.

Key responsibilities:
- docker-compose.yml defines service orchestration, environment variables, port mappings, and named volumes for caching and persistence.
- Backend Dockerfile installs Python dependencies and exposes the FastAPI server.
- Frontend Dockerfile installs Node dependencies and uses an entrypoint to manage dependency synchronization and cache invalidation.

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [frontend/docker-entrypoint.sh:1-28](file://frontend/docker-entrypoint.sh#L1-L28)

## Architecture Overview
The runtime architecture consists of two application containers orchestrated by Docker Compose. The frontend communicates with the backend over HTTP. The backend connects to a PostgreSQL database using connection parameters provided via environment variables. Named volumes are used to speed up rebuilds and preserve node_modules and Next.js build artifacts across container restarts.

```mermaid
sequenceDiagram
participant Dev as "Developer Browser"
participant FE as "Frontend Container"
participant BE as "Backend Container"
participant DB as "PostgreSQL"
Dev->>FE : "Open UI (port 3000)"
FE->>BE : "HTTP requests to /api endpoints"
BE->>DB : "SQLAlchemy queries (connection via env)"
DB-->>BE : "Query results"
BE-->>FE : "JSON responses"
FE-->>Dev : "Rendered pages"
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:15-49](file://backend/app/core/config.py#L15-L49)
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)

## Detailed Component Analysis

### Backend Service (FastAPI)
- Image base: Python slim image
- Dependency installation: Installs requirements into a clean layer
- Runtime: Exposes port 8000 and runs Uvicorn
- Configuration: Reads settings from environment variables and optional .env files; constructs a safe SQLAlchemy URL
- Database connectivity: Uses pool pre-ping and recycle settings; sets search path to a dedicated schema

```mermaid
flowchart TD
Start(["Container Start"]) --> LoadEnv["Load Environment Variables"]
LoadEnv --> BuildURL["Build SQLAlchemy URL"]
BuildURL --> ConnectDB["Connect to PostgreSQL"]
ConnectDB --> Ready{"Connection OK?"}
Ready --> |Yes| Serve["Serve FastAPI on :8000"]
Ready --> |No| Retry["Retry with backoff"]
Retry --> ConnectDB
```

**Diagram sources**
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [backend/app/core/config.py:15-49](file://backend/app/core/config.py#L15-L49)
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)

**Section sources**
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [backend/app/core/config.py:15-49](file://backend/app/core/config.py#L15-L49)
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)

### Frontend Service (Next.js)
- Image base: Alpine-based Node image
- Dependency management: Uses npm ci for deterministic installs and records a checksum of package-lock.json
- Entrypoint logic: Compares current lockfile hash with stored hash; reinstalls dependencies and clears .next if changed
- Caching: Uses named volumes for node_modules and .next to improve rebuild times
- Configuration: Sets environment variables for API URLs and telemetry

```mermaid
flowchart TD
S(["Container Start"]) --> CheckLock["Check package-lock.json exists"]
CheckLock --> Exists{"Exists?"}
Exists --> |No| Exit["Exit with error"]
Exists --> |Yes| ComputeHash["Compute SHA-256 of lockfile"]
ComputeHash --> Compare{"Hash matches stamp?"}
Compare --> |No| Reinstall["npm ci and update stamp"]
Reinstall --> ClearCache["Remove stale .next contents"]
ClearCache --> RunCmd["Run CMD (dev server)"]
Compare --> |Yes| RunCmd
RunCmd --> End(["Running"])
```

**Diagram sources**
- [frontend/docker-entrypoint.sh:1-28](file://frontend/docker-entrypoint.sh#L1-L28)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)

**Section sources**
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)
- [frontend/docker-entrypoint.sh:1-28](file://frontend/docker-entrypoint.sh#L1-L28)
- [frontend/next.config.ts:1-31](file://frontend/next.config.ts#L1-L31)

### Compose Orchestration
- Services: backend and frontend
- Networking: Default Compose network allows frontend to reach backend by service name
- Ports: Host-to-container port mapping for both services
- Volumes: Named volumes for frontend node_modules and .next cache; bind mounts for live code during development
- Environment: Backend receives Postgres credentials and schema; frontend receives API URLs

```mermaid
graph LR
FE["Frontend (:3000)"] -- "NEXT_PUBLIC_API_URL" --> BE["Backend (:8000)"]
BE -- "POSTGRES_* env" --> DB["PostgreSQL"]
FE -.-> V1["volume: frontend_node_modules"]
FE -.-> V2["volume: frontend_next_cache"]
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

## Dependency Analysis
- Backend depends on:
  - PostgreSQL (host and credentials via environment)
  - Optional local .env files for settings
- Frontend depends on:
  - Backend API endpoint (configured via NEXT_PUBLIC_API_URL)
  - Deterministic dependency install via package-lock.json
- Compose manages:
  - Service startup order (frontend depends_on backend)
  - Volume lifecycle for caches
  - Port exposure for developer access

```mermaid
graph TB
FE["Frontend"] --> BE["Backend"]
BE --> PG["PostgreSQL"]
FE --> VM["Named Volumes"]
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:15-49](file://backend/app/core/config.py#L15-L49)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:15-49](file://backend/app/core/config.py#L15-L49)

## Performance Considerations
- Use slim/alpine base images to reduce image size
- Install dependencies before copying source to leverage Docker layer caching
- Use named volumes for node_modules and .next to avoid reinstalling on every run
- Keep .dockerignore files to exclude unnecessary files from build context
- For production, consider multi-stage builds to separate build-time tools from runtime images
- Avoid running dev servers in production; use optimized build outputs instead

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing or incorrect database credentials:
  - Ensure POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, and POSTGRES_SCHEMA are set correctly in the environment
  - Verify the backend can construct a valid SQLAlchemy URL and connect to the database
- Frontend cannot reach backend:
  - Confirm NEXT_PUBLIC_API_URL points to the correct backend address
  - Ensure ports are mapped and accessible from the host
- Slow frontend rebuilds:
  - Use named volumes for node_modules and .next
  - Ensure package-lock.json is present; the entrypoint requires it to compute hashes
- Permission or missing files:
  - The frontend entrypoint exits if package-lock.json is missing
  - Check .dockerignore to ensure required files are not excluded unintentionally

Operational tips:
- Inspect logs per service using Docker Compose logging
- Validate environment variables by printing them inside the container
- Test database connectivity from the backend container using a temporary shell

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:15-49](file://backend/app/core/config.py#L15-L49)
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)
- [frontend/docker-entrypoint.sh:1-28](file://frontend/docker-entrypoint.sh#L1-L28)

## Conclusion
The system uses a simple yet effective Docker Compose setup to run the FastAPI backend and Next.js frontend together. Environment-driven configuration ensures flexibility across environments. Named volumes optimize rebuild performance, while .dockerignore files keep contexts lean. For production, adopt multi-stage builds and hardened images, and externalize secrets securely.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Environment Variables Reference
- Backend
  - POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_SCHEMA
  - Additional app settings loaded from .env files (e.g., secret keys, token expiry)
- Frontend
  - NEXT_PUBLIC_API_URL, BACKEND_API_URL, NEXT_TELEMETRY_DISABLED

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:15-49](file://backend/app/core/config.py#L15-L49)

### Build and Run Commands
- Build all images:
  - Use the provided script to invoke Docker Compose build
- Start services:
  - Use Docker Compose to start the stack
- Stop and clean:
  - Use Docker Compose to stop services and remove containers

**Section sources**
- [scripts/build.sh:1-11](file://scripts/build.sh#L1-L11)

### Extending the Stack
To add Redis or a message queue:
- Add a new service definition in docker-compose.yml with appropriate ports and environment variables
- Update the backend to consume the new service via environment variables
- Optionally add a shared network or rely on the default Compose network
- Persist data using named volumes where applicable

[No sources needed since this section provides general guidance]

### CI/CD Integration
- CI validates backend imports and runs selected tests; frontend linting is included
- CD workflow is a placeholder ready for deployment configuration

**Section sources**
- [.github/workflows/ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [.github/workflows/cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)