# System Architecture

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/core/config.py](file://backend/app/core/config.py)
- [backend/app/core/security.py](file://backend/app/core/security.py)
- [backend/app/api/routes.py](file://backend/app/api/routes.py)
- [backend/app/services/encounter_service.py](file://backend/app/services/encounter_service.py)
- [backend/app/models/encounter.py](file://backend/app/models/encounter.py)
- [database/migrations/db.sql](file://database/migrations/db.sql)
- [frontend/package.json](file://frontend/package.json)
- [frontend/src/app/layout.tsx](file://frontend/src/app/layout.tsx)
- [frontend/src/components/auth-provider.tsx](file://frontend/src/components/auth-provider.tsx)
- [frontend/src/services/api-client.ts](file://frontend/src/services/api-client.ts)
- [ai/README.md](file://ai/README.md)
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
This document describes the architecture of the AI-Powered Emergency Triage System, a microservices-style application that supports emergency department workflows with AI-assisted triage. The system comprises:
- A Next.js frontend for clinical staff (nurse, doctor, manager, admin).
- A FastAPI backend exposing REST endpoints for patient intake, triage assessment, AI predictions, queue management, bed assignments, and notifications.
- A PostgreSQL database with a normalized schema supporting patients, encounters, vital signs, symptoms, triage predictions, decisions, queues, beds, and audit logs.
- An AI/ML component for ESI prediction model training, evaluation, and artifact storage.

The system emphasizes secure authentication via JWT, role-based access control, real-time alerts through WebSocket-capable components, and comprehensive audit logging to support compliance and traceability.

## Project Structure
At a high level:
- Frontend (Next.js): Provides user interfaces for intake, triage, dashboard, bed management, reports, and admin functions. It proxies API calls to the backend and manages authentication state.
- Backend (FastAPI): Implements REST APIs, business logic, repository layer, security, and configuration. Integrates with PostgreSQL and exposes health checks.
- Database (PostgreSQL): Stores all operational data including users, roles, patients, visits, vitals, symptoms, predictions, decisions, queues, beds, and audit logs.
- AI/ML: Contains datasets, preprocessing, training, evaluation, and serialized models used to predict ESI levels.

```mermaid
graph TB
subgraph "Frontend"
FE["Next.js App<br/>Routes, UI, Auth"]
end
subgraph "Backend"
API["FastAPI Router<br/>Endpoints"]
SVC["Encounter Service<br/>Business Logic"]
SEC["Security<br/>JWT & Passwords"]
CFG["Config<br/>Settings"]
end
subgraph "Data"
DB["PostgreSQL<br/>Schema & Views"]
end
subgraph "AI/ML"
ML["Models & Artifacts<br/>Training/Evaluation"]
end
FE --> API
API --> SVC
API --> SEC
API --> CFG
SVC --> DB
API --> DB
SVC -. uses .-> ML
```

**Diagram sources**
- [backend/app/main.py:11-26](file://backend/app/main.py#L11-L26)
- [backend/app/api/routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [backend/app/services/encounter_service.py:67-76](file://backend/app/services/encounter_service.py#L67-L76)
- [backend/app/core/security.py:15-84](file://backend/app/core/security.py#L15-L84)
- [backend/app/core/config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [database/migrations/db.sql:6-170](file://database/migrations/db.sql#L6-L170)
- [ai/README.md:5-22](file://ai/README.md#L5-L22)

**Section sources**
- [README.md:6-13](file://README.md#L6-L13)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

## Core Components
- Authentication and Authorization:
  - JWT-based access tokens created on login; claims include user identity and role.
  - Protected routes enforce current user presence via dependencies.
  - Role-based access is enforced by route-level guards and downstream authorization logic.
- Patient Intake and Encounter Management:
  - Create patients and emergency visits with chief complaint, arrival time, and initial status.
  - Record vital signs and symptoms; compute readiness for AI inference based on completeness.
  - Update encounters with new symptoms or vitals; maintain audit trails.
- AI Triage Prediction:
  - Store AI predictions with ESI score, confidence, model version, and SHAP features.
  - Support clinical review and final disposition decisions.
- Queue and Bed Management:
  - Manage queue entries with priority scores and positions.
  - Assign and transition bed assignments with constraints to avoid conflicts.
- Notifications and Alerts:
  - Persist notifications and alerts for real-time dashboards and alerts.
- Configuration and Security:
  - Centralized settings loaded from environment variables.
  - Secure password hashing using Argon2; JWT signed with HS256.

**Section sources**
- [backend/app/core/security.py:15-84](file://backend/app/core/security.py#L15-L84)
- [backend/app/api/routes.py:62-102](file://backend/app/api/routes.py#L62-L102)
- [backend/app/services/encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [backend/app/models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [database/migrations/db.sql:27-170](file://database/migrations/db.sql#L27-L170)

## Architecture Overview
The system follows a layered architecture:
- Presentation Layer: Next.js app handles routing, UI, and client-side state. It proxies API requests to the backend and integrates real-time alerts.
- API Layer: FastAPI routers expose REST endpoints grouped under /api/v1. Endpoints delegate to services and repositories.
- Service Layer: EncounterService encapsulates transactional business logic for creating and updating encounters, computing inference readiness, and auditing changes.
- Data Access Layer: SQLAlchemy ORM models map to PostgreSQL tables; migrations define schema and constraints.
- External Services: AI/ML artifacts are stored and referenced for inference; optional WebSocket integration enables real-time updates.

```mermaid
sequenceDiagram
participant FE as "Next.js Frontend"
participant API as "FastAPI Router"
participant SVC as "EncounterService"
participant DB as "PostgreSQL"
participant ML as "AI Models"
FE->>API : POST /api/v1/visits
API->>SVC : create_patient_encounter(data, nurse_id)
SVC->>DB : Insert Patient, Visit, Symptoms, Vitals
SVC->>DB : Compute is_ready_for_inference
SVC-->>API : EmergencyVisit
API-->>FE : 201 Created + Visit
FE->>API : POST /api/v1/triage-assessments/{id}/ai-predictions
API->>SVC : create_prediction(assessment_id, payload)
SVC->>ML : Load model artifact and run inference
ML-->>SVC : {esi, confidence, shap}
SVC->>DB : Persist triage_predictions
SVC-->>API : AiPredictionRead
API-->>FE : 201 Created + Prediction
```

**Diagram sources**
- [backend/app/api/routes.py:154-180](file://backend/app/api/routes.py#L154-L180)
- [backend/app/services/encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [backend/app/models/encounter.py:43-130](file://backend/app/models/encounter.py#L43-L130)
- [ai/README.md:5-22](file://ai/README.md#L5-L22)

## Detailed Component Analysis

### Authentication and Authorization Flow
- Login endpoint authenticates credentials and returns a JWT with user claims and expiration.
- Protected endpoints require a valid token; middleware validates presence and decodes claims.
- Frontend stores auth state and redirects on 401/403 responses.

```mermaid
sequenceDiagram
participant FE as "Next.js Frontend"
participant API as "FastAPI /auth/login"
participant SEC as "Security Module"
participant DB as "PostgreSQL"
FE->>API : POST /api/v1/auth/login {identifier, password}
API->>DB : Authenticate user
DB-->>API : User record
API->>SEC : create_access_token(user_id, username, role, display_name)
SEC-->>API : {access_token, expires_in}
API-->>FE : LoginResponse {user, token, expires_in}
FE->>FE : Store token and navigate to role-based path
```

**Diagram sources**
- [backend/app/api/routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [backend/app/core/security.py:46-67](file://backend/app/core/security.py#L46-L67)
- [frontend/src/components/auth-provider.tsx:64-88](file://frontend/src/components/auth-provider.tsx#L64-L88)

**Section sources**
- [backend/app/core/security.py:15-84](file://backend/app/core/security.py#L15-L84)
- [backend/app/api/routes.py:62-102](file://backend/app/api/routes.py#L62-L102)
- [frontend/src/components/auth-provider.tsx:26-114](file://frontend/src/components/auth-provider.tsx#L26-L114)

### Patient Intake and Encounter Lifecycle
- Nurse creates an encounter with patient details, chief complaint, and initial vitals/symptoms.
- Encounter status starts at intake; completion must go through disposition workflow.
- Audit logs capture creation and updates for compliance.

```mermaid
flowchart TD
Start(["Create Encounter"]) --> Validate["Validate Input"]
Validate --> Exists{"Patient Exists?"}
Exists --> |No| CreatePatient["Create Patient Record"]
Exists --> |Yes| UseExisting["Use Existing Patient"]
CreatePatient --> CreateVisit["Create EmergencyVisit"]
UseExisting --> CreateVisit
CreateVisit --> AddSymptoms["Add Symptoms"]
AddSymptoms --> AddVitals["Record Vitals"]
AddVitals --> CheckComplete{"All Vitals Complete?"}
CheckComplete --> |Yes| MarkReady["Set is_ready_for_inference = true"]
CheckComplete --> |No| SkipReady["Keep false"]
MarkReady --> Audit["Audit Log: encounter.created"]
SkipReady --> Audit
Audit --> Return(["Return Visit"])
```

**Diagram sources**
- [backend/app/services/encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [backend/app/models/encounter.py:43-130](file://backend/app/models/encounter.py#L43-L130)
- [database/migrations/db.sql:37-96](file://database/migrations/db.sql#L37-L96)

**Section sources**
- [backend/app/services/encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)
- [backend/app/models/encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [database/migrations/db.sql:27-96](file://database/migrations/db.sql#L27-L96)

### AI Triage Prediction and Clinical Review
- After vitals and symptoms are recorded, AI inference can be triggered to predict ESI.
- Predictions include confidence and SHAP features for explainability.
- Clinical review allows overriding or confirming AI suggestions before final disposition.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant API as "FastAPI"
participant SVC as "EncounterService"
participant DB as "PostgreSQL"
participant ML as "AI Model"
FE->>API : POST /triage-assessments/{id}/ai-predictions
API->>SVC : create_prediction(assessment_id, payload)
SVC->>ML : Run inference with features
ML-->>SVC : {predicted_esi, confidence_score, shap_features}
SVC->>DB : Save triage_predictions
SVC-->>API : AiPredictionRead
API-->>FE : Prediction result
FE->>API : POST /ai-predictions/{prediction_id}/clinical-review
API->>SVC : create_review(prediction_id, payload)
SVC->>DB : Persist decision and reason
SVC-->>API : ClinicalReviewRead
API-->>FE : Decision confirmed
```

**Diagram sources**
- [backend/app/api/routes.py:228-251](file://backend/app/api/routes.py#L228-L251)
- [backend/app/models/encounter.py:119-130](file://backend/app/models/encounter.py#L119-L130)
- [ai/README.md:5-22](file://ai/README.md#L5-L22)

**Section sources**
- [backend/app/api/routes.py:228-251](file://backend/app/api/routes.py#L228-L251)
- [backend/app/models/encounter.py:119-130](file://backend/app/models/encounter.py#L119-L130)
- [ai/README.md:5-22](file://ai/README.md#L5-L22)

### Queue and Bed Management
- Queue entries track priority scores and positions for waiting patients.
- Bed assignments ensure one active assignment per visit and per bed with constraints.
- Transitions update statuses and timestamps for operational visibility.

```mermaid
classDiagram
class QueueEntry {
+uuid id
+uuid visit_id
+decimal priority_score
+int queue_position
+string status
+datetime enqueued_at
+datetime updated_at
}
class BedAssignment {
+uuid id
+uuid visit_id
+uuid bed_id
+uuid assigned_by
+datetime assigned_at
+datetime released_at
+boolean is_active
}
class EmergencyVisit {
+uuid id
+string status
+string disposition
}
EmergencyVisit ||--o{ QueueEntry : "has"
EmergencyVisit ||--o{ BedAssignment : "has"
```

**Diagram sources**
- [database/migrations/db.sql:112-149](file://database/migrations/db.sql#L112-L149)
- [backend/app/models/encounter.py:133-145](file://backend/app/models/encounter.py#L133-L145)

**Section sources**
- [database/migrations/db.sql:112-149](file://database/migrations/db.sql#L112-L149)
- [backend/app/models/encounter.py:133-145](file://backend/app/models/encounter.py#L133-L145)

### Real-Time Communication and Frontend Integration
- Frontend includes a real-time alerts component and WebSocket client dependencies for live updates.
- Layout wraps the app with providers for queries, authentication, and bed store, enabling global state and real-time notifications.
- API client centralizes fetch calls and handles authentication errors by clearing state and redirecting to login.

```mermaid
graph LR
FE["Next.js App"] --> APIClient["apiFetch<br/>/api/backend/*"]
FE --> AuthProvider["AuthProvider<br/>login/logout/me"]
FE --> Realtime["RealtimeAlerts<br/>WebSocket events"]
APIClient --> BE["FastAPI Backend"]
Realtime --> BE
```

**Diagram sources**
- [frontend/src/app/layout.tsx:27-42](file://frontend/src/app/layout.tsx#L27-L42)
- [frontend/src/components/auth-provider.tsx:26-114](file://frontend/src/components/auth-provider.tsx#L26-L114)
- [frontend/src/services/api-client.ts:1-18](file://frontend/src/services/api-client.ts#L1-L18)
- [frontend/package.json:20-37](file://frontend/package.json#L20-L37)

**Section sources**
- [frontend/src/app/layout.tsx:27-42](file://frontend/src/app/layout.tsx#L27-L42)
- [frontend/src/components/auth-provider.tsx:26-114](file://frontend/src/components/auth-provider.tsx#L26-L114)
- [frontend/src/services/api-client.ts:1-18](file://frontend/src/services/api-client.ts#L1-L18)
- [frontend/package.json:20-37](file://frontend/package.json#L20-L37)

## Dependency Analysis
- Frontend depends on Next.js ecosystem and libraries for forms, state management, and real-time communication.
- Backend depends on FastAPI, SQLAlchemy, Pydantic, and PostgreSQL driver; uses Argon2 for password hashing and PyJWT for token handling.
- Database schema defines relationships and constraints ensuring data integrity across entities.
- AI/ML module provides model artifacts and evaluation tools; backend references model paths via configuration.

```mermaid
graph TB
FE["Frontend (Next.js)"] --> BE["Backend (FastAPI)"]
BE --> DB["PostgreSQL"]
BE --> CFG["Configuration"]
BE --> SEC["Security (Argon2, JWT)"]
BE --> SVC["EncounterService"]
SVC --> DB
SVC -. uses .-> ML["AI Models"]
```

**Diagram sources**
- [frontend/package.json:20-37](file://frontend/package.json#L20-L37)
- [backend/app/core/config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [backend/app/core/security.py:15-84](file://backend/app/core/security.py#L15-L84)
- [backend/app/services/encounter_service.py:67-76](file://backend/app/services/encounter_service.py#L67-L76)
- [ai/README.md:5-22](file://ai/README.md#L5-L22)

**Section sources**
- [frontend/package.json:20-37](file://frontend/package.json#L20-L37)
- [backend/app/core/config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [backend/app/core/security.py:15-84](file://backend/app/core/security.py#L15-L84)
- [ai/README.md:5-22](file://ai/README.md#L5-L22)

## Performance Considerations
- Database indexing:
  - Visits indexed by patient_id, status, and arrival_at for efficient querying.
  - Predictions indexed by visit_id for fast retrieval.
  - Queue entries indexed by status and priority_score for prioritization.
- Query optimization:
  - Service layer uses eager loading (selectinload) to reduce N+1 queries when fetching encounters with related data.
- Concurrency and transactions:
  - Encounters are created and updated within database transactions with rollback on errors to maintain consistency.
- Caching and scalability:
  - Frontend uses React Query for caching and background refetching.
  - Backend can scale horizontally behind a reverse proxy; consider connection pooling for PostgreSQL.
- Real-time updates:
  - WebSocket integration enables low-latency notifications without polling overhead.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Authentication failures:
  - Ensure SECRET_KEY is configured; otherwise, JWT creation fails and returns service unavailable.
  - Frontend clears auth state and redirects to login on 401/403 responses.
- Database connectivity:
  - Health endpoints check database availability; misconfiguration leads to service unavailable responses.
  - Verify environment variables for host, port, database, user, and schema.
- Encounter updates:
  - Completion must go through disposition; direct status updates to completed are rejected.
  - Audit logs capture changes; inspect logs for troubleshooting.
- AI inference readiness:
  - If vitals are incomplete, is_ready_for_inference remains false; ensure all required fields are provided.

**Section sources**
- [backend/app/core/security.py:39-43](file://backend/app/core/security.py#L39-L43)
- [backend/app/api/routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [backend/app/services/encounter_service.py:163-214](file://backend/app/services/encounter_service.py#L163-L214)
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)

## Conclusion
The AI-Powered Emergency Triage System combines a robust frontend, a secure and scalable backend, and a well-structured database to support emergency department workflows. JWT-based authentication and role-based access control protect sensitive data, while audit logging ensures traceability. AI-driven triage predictions enhance decision-making with explainability, and queue/bed management optimizes patient flow. Real-time communication capabilities improve responsiveness for clinical teams. The modular design facilitates scalability and maintenance, with clear separation of concerns across presentation, API, service, and data layers.

[No sources needed since this section summarizes without analyzing specific files]