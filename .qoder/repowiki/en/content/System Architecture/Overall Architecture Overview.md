# Overall Architecture Overview

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/core/config.py](file://backend/app/core/config.py)
- [backend/app/core/database.py](file://backend/app/core/database.py)
- [backend/app/api/routes.py](file://backend/app/api/routes.py)
- [frontend/package.json](file://frontend/package.json)
- [frontend/src/lib/auth.ts](file://frontend/src/lib/auth.ts)
- [frontend/src/services/api-client.ts](file://frontend/src/services/api-client.ts)
- [ai/README.md](file://ai/README.md)
- [database/migrations/001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [docs/architecture/ARCHITECTURE.md](file://docs/architecture/ARCHITECTURE.md)
- [docs/architecture/SEQUENCE_DIAGRAM.md](file://docs/architecture/SEQUENCE_DIAGRAM.md)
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
This document provides a comprehensive overview of the AI-Powered Emergency Triage System architecture. It explains how the system is organized into microservices with a Next.js frontend, a FastAPI backend, a PostgreSQL database, and an AI/ML component for ESI prediction. It outlines design principles such as separation of concerns, clear service boundaries, and communication patterns via REST APIs and WebSocket events. It also covers deployment using Docker Compose, scalability and reliability considerations, and how the architecture supports emergency department workflows and real-time patient care needs.

## Project Structure
The repository follows a monorepo layout that separates concerns by layer:
- Frontend (Next.js): User interfaces for nurses, doctors, managers, and admins; includes authentication, routing, and UI components.
- Backend (FastAPI): REST API endpoints for patient intake, triage assessments, queue management, bed assignments, alerts, and notifications.
- Database (PostgreSQL): Relational schema for patients, visits, vital signs, triage predictions/decisions, queue entries, beds, and audit logs.
- AI/ML: Training, preprocessing, evaluation, and model artifacts for ESI prediction.
- Deployment: Docker Compose orchestrates frontend and backend services and connects to an existing PostgreSQL instance.

```mermaid
graph TB
FE["Frontend (Next.js)"] --> BE["Backend (FastAPI)"]
BE --> DB["PostgreSQL"]
BE -. "REST" .-> FE
FE -. "WebSocket events (contract)" .-> BE
subgraph "AI/ML"
ML["Training / Evaluation / Models"]
end
BE -. "Model path configured" .-> ML
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/main.py:1-64](file://backend/app/main.py#L1-L64)
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)
- [ai/README.md:1-23](file://ai/README.md#L1-L23)

**Section sources**
- [README.md:6-13](file://README.md#L6-L13)
- [docs/architecture/ARCHITECTURE.md:117-126](file://docs/architecture/ARCHITECTURE.md#L117-L126)

## Core Components
- Frontend (Next.js): Provides role-based dashboards and workflows for ED staff. Uses TypeScript, Tailwind CSS, and shadcn/ui. Includes client-side auth helpers and a proxy to the backend API.
- Backend (FastAPI): Exposes versioned REST APIs under /api/v1. Implements authentication, CRUD for patients/visits/triage, queue and bed management, alerts, and notifications. Integrates with PostgreSQL via SQLAlchemy and Pydantic settings.
- Database (PostgreSQL): Stores core ED entities including users, roles, patients, emergency visits, vital signs, triage predictions/decisions, queue entries, beds, bed assignments, notifications, and audit logs.
- AI/ML: Contains data, notebooks, preprocessing, training, evaluation, and models for predicting ESI levels and generating explainability outputs (e.g., SHAP).

Key responsibilities and boundaries:
- Frontend owns UI state, routing, and user interactions; calls backend via REST and prepares for WebSocket events.
- Backend owns business logic, data access, and API contracts; validates inputs, enforces RBAC, and persists data.
- Database owns persistence and integrity constraints; schema defines relationships and indexes for performance.
- AI/ML owns model development and artifacts; backend references model paths for inference integration.

**Section sources**
- [frontend/package.json:20-38](file://frontend/package.json#L20-L38)
- [backend/app/api/routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [database/migrations/001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)
- [ai/README.md:5-20](file://ai/README.md#L5-L20)

## Architecture Overview
High-level design principles:
- Separation of concerns: Each service has a single responsibility and communicates through well-defined interfaces.
- Service boundaries: Frontend, Backend, Database, and AI/ML are distinct layers with explicit dependencies.
- Communication patterns:
  - REST APIs for request/response operations (patients, visits, triage, queue, beds, alerts, notifications).
  - WebSocket event contract defined on the frontend for future real-time updates (alerts, queue changes, bed updates, AI prediction readiness).

Technology stack decisions:
- Frontend: Next.js for modern React-based UI, TypeScript for type safety, Tailwind + shadcn/ui for consistent styling.
- Backend: FastAPI for high-performance async APIs, SQLAlchemy 2.0 for ORM, Pydantic for validation, Uvicorn for ASGI server.
- Database: PostgreSQL for relational integrity, indexing, and complex queries; schema designed for ED workflows.
- AI/ML: scikit-learn/XGBoost/LightGBM/CatBoost with SHAP for explainable predictions.

Deployment:
- Docker Compose runs frontend and backend containers, mounts source volumes for hot reload, and configures environment variables for database connectivity.
- Frontend proxies API calls to the backend container; both connect to an external PostgreSQL instance.

```mermaid
sequenceDiagram
participant Browser as "Browser (Next.js)"
participant Proxy as "Next.js API Proxy"
participant API as "FastAPI Backend"
participant DB as "PostgreSQL"
participant WS as "WebSocket Hub (future)"
Browser->>Proxy : GET /api/v1/patients
Proxy->>API : GET /api/v1/patients
API->>DB : Query patients
DB-->>API : Patient records
API-->>Proxy : JSON response
Proxy-->>Browser : Render list
Note over Browser,WS : Realtime events (alert : new, queue : updated, bed : updated, ai : prediction_ready) are defined for future use
```

**Diagram sources**
- [frontend/src/services/api-client.ts:1-18](file://frontend/src/services/api-client.ts#L1-L18)
- [backend/app/api/routes.py:105-127](file://backend/app/api/routes.py#L105-L127)
- [backend/app/core/database.py:15-23](file://backend/app/core/database.py#L15-L23)
- [docs/architecture/SEQUENCE_DIAGRAM.md:124-133](file://docs/architecture/SEQUENCE_DIAGRAM.md#L124-L133)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)
- [frontend/package.json:20-38](file://frontend/package.json#L20-L38)
- [ai/README.md:16-20](file://ai/README.md#L16-L20)

## Detailed Component Analysis

### Backend API Layer
- Entry point registers CORS middleware, health routes, and versioned v1 router.
- Exception handlers map domain errors to HTTP status codes and handle database errors gracefully.
- Routes implement RBAC via protected routers and provide endpoints for accounts, authentication, patients, visits, triage assessments, AI predictions, clinical reviews, queue, beds, alerts, and notifications.

```mermaid
flowchart TD
Start(["Request"]) --> Auth["Auth check (Bearer token)"]
Auth --> |Valid| Route["Route handler"]
Auth --> |Invalid| Unauthorized["401 Unauthorized"]
Route --> Repo["Repository call"]
Repo --> DB["PostgreSQL query"]
DB --> Repo
Repo --> Response["JSON response"]
Repo --> Error["Domain error"]
Error --> MapErr["Map to HTTP status"]
MapErr --> Response
```

**Diagram sources**
- [backend/app/main.py:17-58](file://backend/app/main.py#L17-L58)
- [backend/app/api/routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [backend/app/core/database.py:15-42](file://backend/app/core/database.py#L15-L42)

**Section sources**
- [backend/app/main.py:11-64](file://backend/app/main.py#L11-L64)
- [backend/app/api/routes.py:45-334](file://backend/app/api/routes.py#L45-L334)

### Authentication and Authorization
- Backend issues JWT tokens upon successful login and exposes profile endpoint for authenticated users.
- Frontend stores and uses tokens, decodes claims for routing, and applies role-based access control for pages.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant BE as "FastAPI"
FE->>BE : POST /api/v1/auth/login
BE-->>FE : {access_token, expires_in, user}
FE->>FE : Store token & decode role
FE->>BE : GET /api/v1/auth/me (with Bearer)
BE-->>FE : AuthenticatedUser
```

**Diagram sources**
- [backend/app/api/routes.py:62-102](file://backend/app/api/routes.py#L62-L102)
- [frontend/src/lib/auth.ts:89-125](file://frontend/src/lib/auth.ts#L89-L125)

**Section sources**
- [backend/app/api/routes.py:62-102](file://backend/app/api/routes.py#L62-L102)
- [frontend/src/lib/auth.ts:1-126](file://frontend/src/lib/auth.ts#L1-L126)

### Data Access and Persistence
- Backend uses SQLAlchemy engine with connection pooling and schema search path configuration.
- Database schema defines core ED tables with constraints and indexes for performance and integrity.

```mermaid
erDiagram
USERS ||--o{ EMERGENCY_VISITS : "registered_by"
PATIENTS ||--o{ EMERGENCY_VISITS : "has"
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "records"
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "generates"
EMERGENCY_VISITS ||--o{ TRIAGE_DECISIONS : "decided"
EMERGENCY_VISITS ||--o{ QUEUE_ENTRIES : "queued"
BEDS ||--o{ BED_ASSIGNMENTS : "assigned_to"
EMERGENCY_VISITS ||--o{ BED_ASSIGNMENTS : "assigned_visit"
USERS ||--o{ NOTIFICATIONS : "receives"
```

**Diagram sources**
- [database/migrations/001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)

**Section sources**
- [backend/app/core/database.py:15-42](file://backend/app/core/database.py#L15-L42)
- [database/migrations/001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)

### AI/ML Integration
- The AI module contains datasets, notebooks, preprocessing, training, evaluation, and serialized models for ESI prediction.
- Backend configuration includes a model path field to reference model artifacts for inference when integrated.

```mermaid
graph LR
BE["Backend"] --> CFG["Settings (model path)"]
CFG --> ML["AI Models (joblib)"]
ML --> BE
```

**Diagram sources**
- [backend/app/core/config.py:30-38](file://backend/app/core/config.py#L30-L38)
- [ai/README.md:5-20](file://ai/README.md#L5-L20)

**Section sources**
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)
- [ai/README.md:1-23](file://ai/README.md#L1-L23)

### Frontend Client and Realtime Contract
- Frontend proxies API calls to the backend and handles auth failures by clearing state and redirecting to login.
- A realtime event contract defines event names and payloads for alerts, queue updates, bed updates, and AI prediction readiness.

```mermaid
sequenceDiagram
participant UI as "UI Components"
participant Client as "api-client.ts"
participant Proxy as "Next.js Proxy"
participant API as "FastAPI"
UI->>Client : Call API method
Client->>Proxy : fetch("/api/backend/...")
Proxy->>API : Forward request
API-->>Proxy : JSON response
Proxy-->>Client : Response
Client-->>UI : Update state or redirect on 401/403
```

**Diagram sources**
- [frontend/src/services/api-client.ts:1-18](file://frontend/src/services/api-client.ts#L1-L18)
- [frontend/src/lib/realtime/events.ts:1-47](file://frontend/src/lib/realtime/events.ts#L1-L47)

**Section sources**
- [frontend/src/services/api-client.ts:1-18](file://frontend/src/services/api-client.ts#L1-L18)
- [frontend/src/lib/realtime/events.ts:1-47](file://frontend/src/lib/realtime/events.ts#L1-L47)

## Dependency Analysis
Service dependencies and coupling:
- Frontend depends on Backend via REST and will depend on WebSocket events for real-time updates.
- Backend depends on PostgreSQL for persistence and may depend on AI model artifacts for inference.
- Database schema enforces referential integrity across ED entities.

```mermaid
graph TB
FE["Frontend"] --> BE["Backend"]
BE --> DB["PostgreSQL"]
BE -. "Model path" .-> ML["AI Models"]
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:30-38](file://backend/app/core/config.py#L30-L38)
- [database/migrations/001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)

**Section sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:15-58](file://backend/app/core/config.py#L15-L58)

## Performance Considerations
- Connection pooling and recycling: Backend uses SQLAlchemy engine with pool_pre_ping and pool_recycle to maintain healthy connections.
- Indexes: Database schema includes indexes on frequently queried columns (e.g., visit status, arrival time, queue priority) to optimize dashboard and list queries.
- Caching and pagination: Frontend can leverage caching strategies; backend endpoints support limit/offset for lists to reduce payload size.
- Model inference latency: When integrating AI predictions, consider asynchronous processing and timeouts to keep API responsiveness within acceptable bounds.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures: If the frontend receives 401/403, it clears auth state and redirects to login. Ensure tokens are valid and backend JWT configuration is correct.
- Database connectivity: Backend maps SQLAlchemy errors to 503 Service Unavailable; verify PostgreSQL host/port/schema and credentials in environment variables.
- CORS issues: Backend allows requests from localhost:3000; ensure frontend runs on the expected origin during development.
- Realtime events: WebSocket event names and payloads are defined on the frontend; ensure backend implementation matches the contract when deployed.

**Section sources**
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [backend/app/main.py:53-58](file://backend/app/main.py#L53-L58)
- [backend/app/core/config.py:30-38](file://backend/app/core/config.py#L30-L38)
- [docs/architecture/SEQUENCE_DIAGRAM.md:124-133](file://docs/architecture/SEQUENCE_DIAGRAM.md#L124-L133)

## Conclusion
The AI-Powered Emergency Triage System adopts a clean microservices-style architecture with clear boundaries between frontend, backend, database, and AI/ML components. The FastAPI backend provides robust REST APIs for ED workflows, while the Next.js frontend delivers role-based dashboards and prepares for real-time updates via WebSocket events. PostgreSQL ensures data integrity and performance through careful schema design and indexing. Docker Compose simplifies local development and deployment. Scalability and reliability are supported by connection pooling, graceful error handling, and modular service design, enabling responsive, real-time patient care in emergency departments.

[No sources needed since this section summarizes without analyzing specific files]