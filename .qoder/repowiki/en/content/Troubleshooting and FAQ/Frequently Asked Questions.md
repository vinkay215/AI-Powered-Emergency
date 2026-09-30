# Frequently Asked Questions

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [backend/README.md](file://backend/README.md)
- [frontend/README.md](file://frontend/README.md)
- [database/README.md](file://database/README.md)
- [ai/README.md](file://ai/README.md)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/app/core/config.py](file://backend/app/core/config.py)
- [backend/app/core/security.py](file://backend/app/core/security.py)
- [backend/app/api/routes.py](file://backend/app/api/routes.py)
- [backend/app/api/dependencies.py](file://backend/app/api/dependencies.py)
- [backend/app/models/encounter.py](file://backend/app/models/encounter.py)
- [backend/app/schemas/emergency.py](file://backend/app/schemas/emergency.py)
- [backend/app/services/encounter_service.py](file://backend/app/services/encounter_service.py)
- [backend/requirements.txt](file://backend/requirements.txt)
- [database/migrations/db.sql](file://database/migrations/db.sql)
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
10. Appendices

## Introduction
This FAQ answers common questions about the AI-Powered Emergency Triage System, including system requirements, installation and configuration, usage patterns for patient triage workflows, role-based access control, data management, AI model limitations, scalability, security, compliance, troubleshooting, and integration scenarios with hospital systems.

## Project Structure
The project is organized into:
- Frontend (Next.js + TypeScript + Tailwind + shadcn/ui)
- Backend (FastAPI + SQLAlchemy 2.0 + psycopg 3 + Pydantic)
- Database (PostgreSQL 16; fixed schema ai_emergency_research with 18 tables)
- AI/ML (training, preprocessing, evaluation, models)
- Docker Compose for local development

```mermaid
graph TB
FE["Frontend (Next.js)"] --> BE["Backend API (FastAPI)"]
BE --> DB["PostgreSQL (ai_emergency / ai_emergency_research)"]
BE --> AI["AI Model Artifacts (joblib)"]
subgraph "Docker Compose"
FE
BE
end
```

**Diagram sources**
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [backend/app/core/config.py:30-37](file://backend/app/core/config.py#L30-L37)
- [database/README.md:1-18](file://database/README.md#L1-L18)

**Section sources**
- [README.md:6-13](file://README.md#L6-L13)
- [backend/README.md:1-23](file://backend/README.md#L1-L23)
- [frontend/README.md:1-12](file://frontend/README.md#L1-L12)
- [database/README.md:1-18](file://database/README.md#L1-L18)

## Core Components
- Authentication and RBAC: JWT-based login, token decode/encode, protected routes, provisioning key for account creation.
- Patient and encounter management: create patients, visits, vital signs, symptoms, triage assessments.
- AI predictions and clinical review: store predictions, confidence, XAI explanations; doctor confirm or override final ESI.
- Queue and bed management: dynamic priority queue and bed assignment transitions.
- Alerts and notifications: create alerts and in-app/websocket/email/SMS notifications.

**Section sources**
- [backend/app/api/routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [backend/app/core/security.py:1-85](file://backend/app/core/security.py#L1-L85)
- [backend/app/schemas/emergency.py:30-403](file://backend/app/schemas/emergency.py#L30-L403)
- [backend/app/models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

## Architecture Overview
High-level flow from UI to backend to database, with optional realtime updates and AI inference artifacts.

```mermaid
sequenceDiagram
participant U as "User"
participant FE as "Frontend"
participant BE as "Backend API"
participant DB as "PostgreSQL"
participant AI as "AI Model"
U->>FE : Login
FE->>BE : POST /api/v1/auth/login
BE-->>FE : JWT token
U->>FE : Create visit + vitals
FE->>BE : POST /api/v1/visits
FE->>BE : POST /api/v1/triage-assessments
BE->>DB : Persist encounter, vitals, assessment
BE->>AI : Load model and predict ESI
AI-->>BE : ESI, confidence, XAI
BE->>DB : Save prediction
BE-->>FE : Prediction ready
FE->>BE : Doctor review (confirm/override)
BE->>DB : Record clinical review
```

**Diagram sources**
- [backend/app/api/routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [backend/app/api/routes.py:170-251](file://backend/app/api/routes.py#L170-L251)
- [backend/app/core/security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [docs/architecture/SEQUENCE_DIAGRAM.md:7-30](file://docs/architecture/SEQUENCE_DIAGRAM.md#L7-L30)

## Detailed Component Analysis

### Authentication and Role-Based Access Control
- Login accepts username or email and returns a bearer token with user claims (sub, username, role, display_name).
- Protected endpoints require a valid Bearer token; missing or invalid tokens return 401.
- Account provisioning requires a provisioning key header; misconfiguration returns 503.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant BE as "Backend"
participant SEC as "Security"
participant DB as "Database"
FE->>BE : POST /api/v1/auth/login {username/email, password}
BE->>DB : Authenticate user
DB-->>BE : User + Role
BE->>SEC : create_access_token(user_id, username, role, display_name)
SEC-->>BE : token, expires_in
BE-->>FE : {access_token, expires_in, user}
FE->>BE : GET /api/v1/patients (Authorization : Bearer ...)
BE->>SEC : decode_access_token()
SEC-->>BE : claims
BE-->>FE : 200 OK or 401 Unauthorized
```

**Diagram sources**
- [backend/app/api/routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [backend/app/api/dependencies.py:43-82](file://backend/app/api/dependencies.py#L43-L82)
- [backend/app/core/security.py:46-84](file://backend/app/core/security.py#L46-L84)

**Section sources**
- [backend/app/api/routes.py:49-95](file://backend/app/api/routes.py#L49-L95)
- [backend/app/api/dependencies.py:43-82](file://backend/app/api/dependencies.py#L43-L82)
- [backend/app/core/security.py:1-85](file://backend/app/core/security.py#L1-L85)

### Patient Intake and Triage Workflow
- Create a visit and capture chief complaint, arrival time, and status.
- Add vital signs; completeness determines readiness for AI inference.
- Submit triage assessment; server validates and marks readiness based on vital signs.
- Store AI prediction (ESI, confidence, input snapshot, XAI), then allow doctor review (confirm or override).

```mermaid
flowchart TD
Start(["Start Visit"]) --> Vitals["Record Vital Signs"]
Vitals --> Complete{"All required vitals present<br/>and marked valid?"}
Complete -- No --> Incomplete["Assessment not AI-ready"]
Complete -- Yes --> Ready["Assessment AI-ready"]
Ready --> Predict["Store AI prediction (ESI, confidence, XAI)"]
Incomplete --> Review["Doctor reviews available data"]
Predict --> Review
Review --> Decision{"Confirm or Override ESI?"}
Decision -- Confirm --> Final["Final ESI = AI ESI"]
Decision -- Override --> Override["Final ESI = Doctor's choice<br/>with reason"]
Final --> End(["End"])
Override --> End
```

**Diagram sources**
- [backend/app/schemas/emergency.py:141-217](file://backend/app/schemas/emergency.py#L141-L217)
- [backend/app/schemas/emergency.py:252-306](file://backend/app/schemas/emergency.py#L252-L306)
- [backend/app/models/encounter.py:43-131](file://backend/app/models/encounter.py#L43-L131)

**Section sources**
- [backend/app/schemas/emergency.py:124-217](file://backend/app/schemas/emergency.py#L124-L217)
- [backend/app/schemas/emergency.py:252-306](file://backend/app/schemas/emergency.py#L252-L306)
- [backend/app/models/encounter.py:43-131](file://backend/app/models/encounter.py#L43-L131)

### Queue and Bed Management
- Dynamic priority queue entries track effective ESI, waiting seconds, and status transitions.
- Bed assignments support reserved/occupied states with transitions and audit history.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant BE as "Backend"
participant DB as "Database"
FE->>BE : POST /api/v1/visits/{visit_id}/queue {effective_esi, waiting_seconds}
BE->>DB : Insert queue entry
DB-->>BE : QueueEntryRead
BE-->>FE : Queue created
FE->>BE : POST /api/v1/beds/{bed_id}/assignments {visit_id, status}
BE->>DB : Create bed assignment
DB-->>BE : BedAssignmentRead
BE-->>FE : Assignment created
```

**Diagram sources**
- [backend/app/api/routes.py:254-310](file://backend/app/api/routes.py#L254-L310)
- [backend/app/schemas/emergency.py:308-367](file://backend/app/schemas/emergency.py#L308-L367)

**Section sources**
- [backend/app/api/routes.py:254-310](file://backend/app/api/routes.py#L254-L310)
- [backend/app/schemas/emergency.py:308-367](file://backend/app/schemas/emergency.py#L308-L367)

### Data Models and Schema
- Core entities include patients, emergency_visits, vital_signs, symptoms, triage_predictions, queue_entries, beds, bed_assignments, notifications, and audit_logs.
- The application does not run migrations at startup; it maps to an existing PostgreSQL schema.

```mermaid
erDiagram
PATIENTS ||--o{ EMERGENCY_VISITS : "has many"
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "has many"
EMERGENCY_VISITS ||--o{ SYMPTOMS : "has many"
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "has many"
EMERGENCY_VISITS ||--|| QUEUE_ENTRIES : "one-to-one"
BEDS ||--o{ BED_ASSIGNMENTS : "has many"
EMERGENCY_VISITS ||--o{ BED_ASSIGNMENTS : "assigned to"
```

**Diagram sources**
- [database/migrations/db.sql:27-170](file://database/migrations/db.sql#L27-L170)
- [backend/app/models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

**Section sources**
- [database/README.md:1-18](file://database/README.md#L1-L18)
- [database/migrations/db.sql:27-170](file://database/migrations/db.sql#L27-L170)
- [backend/app/models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)

## Dependency Analysis
Key runtime dependencies and their roles:
- FastAPI and Uvicorn serve the API.
- SQLAlchemy 2.0 and psycopg 3 connect to PostgreSQL.
- Pydantic validates requests/responses.
- Argon2 hashes passwords securely.
- PyJWT handles token signing and verification.

```mermaid
graph LR
A["FastAPI/Uvicorn"] --> B["SQLAlchemy 2.0"]
B --> C["psycopg 3"]
C --> D["PostgreSQL"]
A --> E["Pydantic"]
A --> F["Argon2"]
A --> G["PyJWT"]
```

**Diagram sources**
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [backend/app/core/config.py:30-49](file://backend/app/core/config.py#L30-L49)

**Section sources**
- [backend/requirements.txt:1-13](file://backend/requirements.txt#L1-L13)
- [backend/app/core/config.py:30-49](file://backend/app/core/config.py#L30-L49)

## Performance Considerations
- Use pagination for list endpoints (patients, queue) to avoid large payloads.
- Prefer targeted queries via repository methods that eagerly load only needed relationships.
- Keep vital sign snapshots complete to enable efficient AI inference checks.
- Avoid unnecessary re-computation by caching model metadata and using versioned artifacts.
- Monitor WebSocket fallback behavior; polling is used when WS is unavailable.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Common Setup Problems
- Cannot connect to PostgreSQL:
  - Ensure the database container is running and port 5432 is published to the host.
  - Verify environment variables match the running container’s credentials and schema.
  - Do not run old migration files; they do not match the operational schema.

- Backend cannot start or health check fails:
  - Confirm .env contains a strong SECRET_KEY and correct POSTGRES_* values.
  - Check that the schema name is ai_emergency_research.

- Frontend cannot reach backend:
  - Set NEXT_PUBLIC_API_URL to the backend URL.
  - If using Docker Compose, ensure ports are mapped and services can resolve each other.

- Realtime features not working:
  - Frontend degrades to polling if WebSocket is unavailable; verify backend WS configuration.

**Section sources**
- [README.md:14-38](file://README.md#L14-L38)
- [README.md:40-109](file://README.md#L40-L109)
- [backend/README.md:7-54](file://backend/README.md#L7-L54)
- [frontend/README.md:46-79](file://frontend/README.md#L46-L79)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

### Security and Compliance
- Passwords are hashed with Argon2; never store plaintext.
- JWT tokens include required claims and expire after a configured lifetime.
- Account provisioning endpoint requires a provisioning key header; misconfiguration returns 503.
- Audit logs record critical actions (account creation, encounters, predictions, overrides, bed assignments).

**Section sources**
- [backend/app/core/security.py:1-85](file://backend/app/core/security.py#L1-L85)
- [backend/app/api/dependencies.py:67-82](file://backend/app/api/dependencies.py#L67-L82)
- [database/migrations/db.sql:162-173](file://database/migrations/db.sql#L162-L173)

### Known Limitations and Edge Cases
- AI supports decision assistance only; it does not replace clinical judgment.
- Assessments are considered AI-ready only when all required vital signs are present and marked valid.
- Old migration files must not be run against the operational database; they reference outdated table/column names.
- CSV datasets under AI folders are for training only and should not be imported into the operational database.

**Section sources**
- [README.md:126-134](file://README.md#L126-L134)
- [backend/app/schemas/emergency.py:165-183](file://backend/app/schemas/emergency.py#L165-L183)
- [database/README.md:9-15](file://database/README.md#L9-L15)

### Integration Scenarios
- External HIS/EMR:
  - Use REST endpoints to create patients, visits, and update statuses.
  - Map external identifiers to patient_code and visit_code fields.
  - Respect rate limits and use pagination for bulk reads.
- Device integrations:
  - Send vital signs through the API with source set appropriately.
  - Validate ranges and ensure required fields are present before marking assessments AI-ready.
- Realtime notifications:
  - Subscribe to websocket events if enabled; otherwise rely on polling mechanisms.

**Section sources**
- [backend/app/api/routes.py:105-334](file://backend/app/api/routes.py#L105-L334)
- [frontend/README.md:68-79](file://frontend/README.md#L68-L79)

## Conclusion
This FAQ covers essential setup, configuration, usage, and troubleshooting for the AI-Powered Emergency Triage System. It emphasizes secure authentication, robust data validation, clear triage workflows, and safe AI-assisted decision-making with full clinical oversight.

## Appendices

### Quick Start Checklist
- Copy .env.example and fill POSTGRES_* and SECRET_KEY.
- Start PostgreSQL container and ensure port mapping.
- Run backend with uvicorn and verify /health and /health/database.
- Run frontend dev server and open http://localhost:3000.
- Use Swagger UI at http://localhost:8000/docs to explore endpoints.

**Section sources**
- [README.md:14-81](file://README.md#L14-L81)
- [backend/README.md:24-54](file://backend/README.md#L24-L54)
- [frontend/README.md:13-22](file://frontend/README.md#L13-L22)