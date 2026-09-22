# Getting Started

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/requirements.txt](file://backend/requirements.txt)
- [frontend/package.json](file://frontend/package.json)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/core/config.py](file://backend/app/core/config.py)
- [backend/app/api/health.py](file://backend/app/api/health.py)
- [database/README.md](file://database/README.md)
- [scripts/setup.sh](file://scripts/setup.sh)
- [scripts/dev.sh](file://scripts/dev.sh)
- [backend/Dockerfile](file://backend/Dockerfile)
- [frontend/Dockerfile](file://frontend/Dockerfile)
- [backend/README.md](file://backend/README.md)
- [frontend/README.md](file://frontend/README.md)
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

## Introduction
This guide helps you set up and run the AI-Powered Emergency Triage System locally on macOS and Windows, including Docker Compose deployment, Python virtual environment setup, Node.js configuration, environment variables, database connection, service initialization, health checks, and Swagger UI access. It is designed for beginners while providing enough technical depth for experienced developers.

## Project Structure
The repository contains:
- Backend: FastAPI application with SQLAlchemy and PostgreSQL integration
- Frontend: Next.js application with TypeScript and Tailwind CSS
- Database: Operational PostgreSQL 16 with a fixed schema; migrations are not applied at runtime
- Docker Compose: Orchestrates backend and frontend containers and connects to an existing PostgreSQL container
- Scripts: Helper scripts to bootstrap the environment and start development services

```mermaid
graph TB
subgraph "Host"
A["Developer Machine"]
end
subgraph "Docker Network"
B["Backend (FastAPI)"]
C["Frontend (Next.js)"]
end
D["PostgreSQL Container<br/>ai-emergency-postgres"]
A --> B
A --> C
B --> D
C --> B
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)
- [frontend/package.json:10-19](file://frontend/package.json#L10-L19)

**Section sources**
- [README.md:1-134](file://README.md#L1-L134)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

## Core Components
- Backend API server: FastAPI app exposing REST endpoints, CORS, and health checks
- Configuration: Environment-driven settings for database and secrets
- Health endpoints: Application and database readiness probes
- Frontend dev server: Next.js development server for local UI development
- Docker images: Python and Node base images for reproducible builds

Key responsibilities:
- Backend loads settings from .env files and exposes /health and /health/database
- Frontend reads environment variables to point to the backend API
- Docker Compose wires ports, volumes, and environment variables for local development

**Section sources**
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)
- [backend/app/api/health.py:15-46](file://backend/app/api/health.py#L15-L46)
- [frontend/package.json:10-19](file://frontend/package.json#L10-L19)

## Architecture Overview
The system runs three main parts during development:
- PostgreSQL container (existing): Provides the operational database
- Backend container or local process: Serves the API and validates DB connectivity
- Frontend container or local process: Serves the UI and calls the backend

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant FE as "Frontend (localhost : 3000)"
participant BE as "Backend (localhost : 8000)"
participant DB as "PostgreSQL (ai-emergency-postgres)"
Dev->>FE : Open http : //localhost : 3000
FE->>BE : HTTP requests (REST)
BE->>DB : Execute queries (SQLAlchemy + psycopg)
DB-->>BE : Results or errors
BE-->>FE : JSON responses
FE-->>Dev : Rendered UI
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:39-49](file://backend/app/core/config.py#L39-L49)
- [backend/app/api/health.py:20-46](file://backend/app/api/health.py#L20-L46)

## Detailed Component Analysis

### Environment Variables (.env) Setup
- Copy the example file to create your local .env
- Required keys include database credentials and a strong secret key
- The backend reads these values to build the database URL and configure JWT behavior
- The frontend uses NEXT_PUBLIC_API_URL to call the backend

Steps:
1. Create .env in the repository root
2. Set POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_SCHEMA
3. Set SECRET_KEY and other optional keys as needed
4. Keep .env out of version control

Notes:
- Do not commit .env
- Use a strong SECRET_KEY
- Ensure POSTGRES_PASSWORD matches the running PostgreSQL container

**Section sources**
- [README.md:14-38](file://README.md#L14-L38)
- [backend/app/core/config.py:15-38](file://backend/app/core/config.py#L15-L38)
- [backend/README.md:7-22](file://backend/README.md#L7-L22)

### Database Connection and Schema
- The operational database is PostgreSQL 16 with database ai_emergency and schema ai_emergency_research
- The backend does not create tables or run migrations at startup
- Health endpoint verifies the connected schema and returns database info

Verification:
- Use the health endpoint to confirm connectivity and correct schema

**Section sources**
- [database/README.md:1-18](file://database/README.md#L1-L18)
- [backend/app/api/health.py:20-46](file://backend/app/api/health.py#L20-L46)

### Running the Backend Locally
Prerequisites:
- Existing PostgreSQL container named ai-emergency-postgres must be running
- Python 3.12.x recommended
- Virtual environment created and dependencies installed

Steps:
1. Start the existing PostgreSQL container
2. Create and activate a Python virtual environment in backend/
3. Install requirements
4. Run the FastAPI server with auto-reload

Access:
- Swagger UI at http://localhost:8000/docs
- Health endpoints at http://localhost:8000/health and http://localhost:8000/health/database

**Section sources**
- [README.md:40-81](file://README.md#L40-L81)
- [backend/README.md:24-55](file://backend/README.md#L24-L55)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)

### Running the Frontend Locally
Prerequisites:
- Node.js 20.x recommended
- Backend running and reachable at the configured API URL

Steps:
1. Install dependencies using npm
2. Start the development server
3. Open http://localhost:3000

Environment:
- Configure NEXT_PUBLIC_API_URL if needed
- Optional WebSocket URL can be overridden

**Section sources**
- [frontend/README.md:13-22](file://frontend/README.md#L13-L22)
- [frontend/README.md:46-66](file://frontend/README.md#L46-L66)
- [frontend/package.json:10-19](file://frontend/package.json#L10-L19)

### Docker Compose Deployment
Compose runs backend and frontend containers and connects them to an existing PostgreSQL container via host.docker.internal by default.

Steps:
1. Ensure .env exists with POSTGRES_PASSWORD set
2. Build and start services
3. Follow logs for status

Ports:
- Backend: configurable via BACKEND_PORT (default 8000)
- Frontend: configurable via FRONTEND_PORT (default 3000)

Volumes:
- Named volumes cache node_modules and .next for faster rebuilds

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [README.md:83-109](file://README.md#L83-L109)

### Service Initialization Flow
```mermaid
flowchart TD
Start(["Start Services"]) --> CheckEnv["Load .env and environment variables"]
CheckEnv --> InitDB["Initialize database settings"]
InitDB --> HealthCheck["Run /health and /health/database"]
HealthCheck --> DBOK{"Database OK?"}
DBOK --> |Yes| Ready["Services ready"]
DBOK --> |No| FixDB["Fix DB connection/schema"]
FixDB --> HealthCheck
```

**Diagram sources**
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)
- [backend/app/api/health.py:15-46](file://backend/app/api/health.py#L15-L46)

## Dependency Analysis
Runtime dependencies:
- Backend: FastAPI, Uvicorn, SQLAlchemy, psycopg, Pydantic, Alembic, test tools
- Frontend: Next.js, React, TypeScript, testing and tooling libraries

Containerization:
- Backend image based on Python slim
- Frontend image based on Node Alpine with deterministic installs

```mermaid
graph LR
FE["Frontend (Node)"] --> BE["Backend (Python/FastAPI)"]
BE --> DB["PostgreSQL"]
FE --> BE
```

**Diagram sources**
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:20-55](file://frontend/package.json#L20-L55)
- [backend/Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [frontend/Dockerfile:1-18](file://frontend/Dockerfile#L1-L18)

**Section sources**
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [frontend/package.json:20-55](file://frontend/package.json#L20-L55)

## Performance Considerations
- Use Docker Compose volumes for node_modules and .next to speed up rebuilds
- Enable watch polling when necessary for file changes inside containers
- Keep dependencies pinned for reproducible builds
- Avoid unnecessary rebuilds by leveraging cached layers

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

Common issues and resolutions:
- Missing .env or incorrect POSTGRES_PASSWORD
  - Ensure .env exists and POSTGRES_PASSWORD matches the running PostgreSQL container
  - Verify POSTGRES_SCHEMA is ai_emergency_research
- Database connection failures
  - Confirm the PostgreSQL container is running and port 5432 is published to the host
  - Use docker port to verify mapping
  - For Compose, ensure BACKEND_POSTGRES_HOST resolves correctly (default host.docker.internal)
- Port conflicts
  - Change BACKEND_PORT or FRONTEND_PORT in .env if ports are already in use
- Frontend cannot reach backend
  - Set NEXT_PUBLIC_API_URL to the correct backend URL
  - Ensure CORS allows localhost:3000 (configured in backend)
- Unexpected schema error
  - The health endpoint enforces the expected schema; fix connection or switch to the correct database

Health verification:
- Call http://localhost:8000/health
- Call http://localhost:8000/health/database

Swagger UI:
- Open http://localhost:8000/docs

**Section sources**
- [README.md:14-38](file://README.md#L14-L38)
- [README.md:83-109](file://README.md#L83-L109)
- [backend/README.md:40-55](file://backend/README.md#L40-L55)
- [backend/app/api/health.py:20-46](file://backend/app/api/health.py#L20-L46)
- [backend/app/main.py:17-23](file://backend/app/main.py#L17-L23)

## Conclusion
You now have the steps to install dependencies, configure environment variables, connect to the database, run the backend and frontend locally or via Docker Compose, verify health, and access Swagger UI. If you encounter issues, consult the troubleshooting section and validate your environment against the referenced configuration and endpoints.

[No sources needed since this section summarizes without analyzing specific files]