# Project Overview

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [ARCHITECTURE.md](file://docs/architecture/ARCHITECTURE.md)
- [main.py](file://backend/app/main.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [encounter.py](file://backend/app/models/encounter.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [package.json](file://frontend/package.json)
- [nurse/page.tsx](file://frontend/src/app/nurse/page.tsx)
- [doctor/dashboard/page.tsx](file://frontend/src/app/doctor/dashboard/page.tsx)
- [VitalSignsSection.tsx](file://frontend/src/components/intake/VitalSignsSection.tsx)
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
This project is an AI-powered emergency department triage and patient flow management system that uses the Emergency Severity Index (ESI) 1–5 to prioritize patients and support clinical decision-making. It streamlines the ED workflow from patient intake through triage, queue management, treatment, and disposition, while providing role-based dashboards for nurses, doctors, and managers. The system integrates a machine learning pipeline that predicts ESI levels and provides explainability artifacts to assist clinicians without replacing their judgment.

The solution addresses common ED challenges: unpredictable arrival patterns, limited bed capacity, inconsistent triage timing, and the need for real-time visibility into patient flow. By combining structured data capture, validated schemas, and AI-assisted prioritization, it helps reduce wait times, improve safety, and standardize care pathways.

## Project Structure
The repository follows a monorepo layout with clear separation of concerns:
- Frontend: Next.js application with React, TypeScript, Tailwind CSS, and shadcn/ui components. Role-based pages for nurse intake, doctor queue, manager dashboards, and admin configuration.
- Backend: FastAPI service exposing REST endpoints for encounters, triage, queue, beds, alerts, and notifications. Uses SQLAlchemy 2.0 models and Pydantic schemas for validation.
- Database: PostgreSQL 16 with a normalized schema covering roles, users, patients, emergency visits, vital signs, symptoms, predictions, queue entries, beds, assignments, notifications, and audit logs.
- AI/ML: Training, preprocessing, evaluation, and model artifacts for ESI prediction with SHAP/XAI outputs.

```mermaid
graph TB
subgraph "Frontend"
FE_Nurse["Nurse Intake"]
FE_Doctor["Doctor Queue Dashboard"]
FE_Manager["Manager Dashboards"]
end
subgraph "Backend"
API["FastAPI Router"]
SVC["Encounter Service"]
ORM["SQLAlchemy Models"]
end
subgraph "Database"
DB["PostgreSQL 16"]
end
subgraph "AI/ML"
ML["Training & Evaluation"]
ART["Model Artifacts"]
end
FE_Nurse --> API
FE_Doctor --> API
FE_Manager --> API
API --> SVC
SVC --> ORM
ORM --> DB
SVC -.-> ML
ML --> ART
```

**Diagram sources**
- [ARCHITECTURE.md:1-126](file://docs/architecture/ARCHITECTURE.md#L1-L126)
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [001_initial_ed_schema.sql:1-200](file://database/migrations/001_initial_ed_schema.sql#L1-L200)

**Section sources**
- [README.md:1-134](file://README.md#L1-L134)
- [ARCHITECTURE.md:1-126](file://docs/architecture/ARCHITECTURE.md#L1-L126)

## Core Components
- Patient intake and encounter creation: Nurses capture chief complaint, symptoms, medical history, and vital signs. The backend validates inputs and persists them as part of an emergency visit record.
- AI-powered triage prediction: When vital signs are complete and valid, the system flags the encounter as ready for inference. Predictions include ESI level, confidence, and optional XAI explanations stored for review.
- Real-time queue management: Encounters are queued with priority scores derived from ESI and policy rules. Status transitions reflect waiting, called, paused, in-treatment, closed, or exception states.
- Role-based dashboards:
  - Nurse: Intake form, recent patients, bed status, and ESI preview.
  - Doctor: Priority-sorted queue, wait time indicators, and access to patient details with XAI visualization.
  - Manager/Admin: Bed grid, reports, queue configuration, and system health.
- Clinical decision support: Alerts and notifications highlight critical values, override reasons when clinicians adjust AI suggestions, and audit trails for accountability.

Technology stack summary:
- Frontend: Next.js 16, React, TypeScript, Tailwind CSS, shadcn/ui, Zustand, React Query, Socket.IO client.
- Backend: FastAPI, SQLAlchemy 2.0, Pydantic, Uvicorn.
- Database: PostgreSQL 16 with a normalized schema and indexes for performance.
- AI/ML: scikit-learn, XGBoost, LightGBM, CatBoost, SHAP for explainability; model artifacts managed separately.

**Section sources**
- [package.json:1-57](file://frontend/package.json#L1-L57)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [ai/README.md:1-23](file://ai/README.md#L1-L23)

## Architecture Overview
The system exposes a REST API that enforces role-based access and validates all payloads using Pydantic schemas. The frontend communicates via HTTP and optionally WebSocket events for real-time updates. Data persistence is handled by SQLAlchemy models mapped to a PostgreSQL database. The AI component is decoupled: training pipelines produce artifacts consumed by the backend during inference, and results are persisted alongside clinical records.

```mermaid
sequenceDiagram
participant NurseUI as "Nurse UI"
participant API as "FastAPI /encounters"
participant Svc as "EncounterService"
participant DB as "PostgreSQL"
participant AI as "AI Inference"
NurseUI->>API : POST /encounters (intake + vitals)
API->>Svc : create_patient_encounter(data, nurse_id)
Svc->>DB : Insert Patient, Visit, Symptoms, Vitals
Svc->>DB : Update is_ready_for_inference
alt Vitals complete and valid
Svc->>AI : Request ESI prediction
AI-->>Svc : {predicted_esi, confidence, xai}
Svc->>DB : Persist TriagePrediction
end
API-->>NurseUI : EncounterResponse
```

**Diagram sources**
- [encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter.py:43-75](file://backend/app/models/encounter.py#L43-L75)
- [emergency.py:141-184](file://backend/app/schemas/emergency.py#L141-L184)

## Detailed Component Analysis

### Backend API and Services
- Entry point registers CORS, includes routers, and defines global exception handlers for not found, conflict, invalid state, and database errors.
- Endpoints for encounters enforce role requirements and delegate business logic to services.
- EncounterService orchestrates transactional writes for patient, visit, symptoms, and vital signs, computes readiness for inference based on completeness and validity, and logs audit events.

```mermaid
flowchart TD
Start(["POST /encounters"]) --> Validate["Validate payload<br/>Pydantic schemas"]
Validate --> CreatePatient["Upsert Patient"]
CreatePatient --> CreateVisit["Create EmergencyVisit"]
CreateVisit --> AddSymptoms["Append Symptom(s)"]
AddSymptoms --> AddVitals["Append VitalSign snapshot"]
AddVitals --> CheckComplete{"All vitals present<br/>and valid?"}
CheckComplete -- Yes --> MarkReady["Set is_ready_for_inference = true"]
CheckComplete -- No --> SkipReady["Leave false"]
MarkReady --> Audit["Write AuditLog"]
SkipReady --> Audit
Audit --> Return["Return EncounterResponse"]
```

**Diagram sources**
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)
- [emergency.py:141-184](file://backend/app/schemas/emergency.py#L141-L184)

**Section sources**
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [encounters.py:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:1-214](file://backend/app/services/encounter_service.py#L1-L214)

### Data Models and Schema
- Core entities include Patient, EmergencyVisit, VitalSign, Symptom, TriagePrediction, QueueEntry, and AuditLog. Relationships ensure referential integrity and enable efficient queries for dashboards and reporting.
- Schemas define strict contracts for input/output, including validations for blood pressure consistency, completeness for inference, and constraints on ESI ranges.

```mermaid
erDiagram
PATIENTS ||--o{ EMERGENCY_VISITS : "has many"
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "records"
EMERGENCY_VISITS ||--o{ SYMPTOMS : "documents"
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "receives"
EMERGENCY_VISITS ||--o| QUEUE_ENTRIES : "queued"
USERS ||--o{ AUDIT_LOGS : "performs"
```

**Diagram sources**
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [001_initial_ed_schema.sql:27-170](file://database/migrations/001_initial_ed_schema.sql#L27-L170)

**Section sources**
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [emergency.py:1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [001_initial_ed_schema.sql:1-200](file://database/migrations/001_initial_ed_schema.sql#L1-L200)

### Frontend Workflows
- Nurse intake page collects demographic data, chief complaint, symptoms, and vital signs. It prepares a payload for triage submission and shows recent active patients with ESI badges and bed assignments.
- Doctor dashboard displays a priority-sorted queue based on ESI and wait time, with links to detailed views and XAI explanations.
- Vital signs section provides field-level validation and warnings for out-of-range values, guiding nurses to correct data before submission.

```mermaid
sequenceDiagram
participant Nurse as "Nurse Page"
participant Form as "Intake Form"
participant API as "Backend /encounters"
participant Store as "Beds Store"
Nurse->>Form : Enter demographics, complaints, vitals
Form->>Form : Validate fields and ranges
Form->>API : Submit intake payload
API-->>Form : Success response
Form->>Store : Refresh active patients
Store-->>Nurse : Updated queue with ESI and bed info
```

**Diagram sources**
- [nurse/page.tsx:38-187](file://frontend/src/app/nurse/page.tsx#L38-L187)
- [doctor/dashboard/page.tsx:12-125](file://frontend/src/app/doctor/dashboard/page.tsx#L12-L125)
- [VitalSignsSection.tsx:67-187](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L187)

**Section sources**
- [nurse/page.tsx:1-210](file://frontend/src/app/nurse/page.tsx#L1-L210)
- [doctor/dashboard/page.tsx:1-125](file://frontend/src/app/doctor/dashboard/page.tsx#L1-L125)
- [VitalSignsSection.tsx:1-191](file://frontend/src/components/intake/VitalSignsSection.tsx#L1-L191)

### AI/ML Integration
- The AI module contains datasets, notebooks, preprocessing scripts, training pipelines, evaluation metrics, and serialized model artifacts.
- Predictions are recorded with model versioning, confidence scores, and optional XAI explanations (e.g., SHAP features).
- The backend stores predictions linked to encounters and supports clinical review workflows where doctors can confirm or override AI suggestions with documented reasons.

```mermaid
classDiagram
class TriagePrediction {
+uuid id
+uuid visit_id
+int predicted_esi
+decimal confidence_score
+string model_version
+json shap_features
+datetime predicted_at
}
class Encounter {
+uuid id
+string visit_code
+boolean is_ready_for_inference
+datetime arrival_at
+string status
}
Encounter "1" o-- "*" TriagePrediction : "has many"
```

**Diagram sources**
- [encounter.py:119-131](file://backend/app/models/encounter.py#L119-L131)
- [emergency.py:235-284](file://backend/app/schemas/emergency.py#L235-L284)
- [ai/README.md:1-23](file://ai/README.md#L1-L23)

**Section sources**
- [ai/README.md:1-23](file://ai/README.md#L1-L23)
- [emergency.py:235-284](file://backend/app/schemas/emergency.py#L235-L284)

## Dependency Analysis
- Frontend depends on Next.js runtime and libraries for forms, state management, and UI components. It calls backend APIs and may use WebSocket clients for real-time updates.
- Backend depends on FastAPI, SQLAlchemy, Pydantic, and PostgreSQL drivers. It includes middleware for CORS and custom exception handlers.
- Database schema defines relationships and constraints that enforce data integrity across patients, visits, vitals, predictions, queues, beds, and audit logs.

```mermaid
graph LR
FE["Next.js Frontend"] --> API["FastAPI Backend"]
API --> ORM["SQLAlchemy Models"]
ORM --> DB["PostgreSQL"]
API --> AUTH["Role-based Access"]
API --> SCHEMA["Pydantic Validation"]
```

**Diagram sources**
- [package.json:1-57](file://frontend/package.json#L1-L57)
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [encounter.py:1-157](file://backend/app/models/encounter.py#L1-L157)
- [001_initial_ed_schema.sql:1-200](file://database/migrations/001_initial_ed_schema.sql#L1-L200)

**Section sources**
- [package.json:1-57](file://frontend/package.json#L1-L57)
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [001_initial_ed_schema.sql:1-200](file://database/migrations/001_initial_ed_schema.sql#L1-L200)

## Performance Considerations
- Database indexing: Ensure indexes on frequently queried columns such as visit status, arrival timestamps, patient IDs, and queue priorities to optimize dashboard loads and queue sorting.
- Query loading: Use eager loading strategies (e.g., selectinload) for related entities like patient, vitals, symptoms, predictions, and queue entries to minimize N+1 queries.
- Validation at boundaries: Leverage Pydantic validators to fail fast on invalid inputs, reducing unnecessary processing and database writes.
- Readiness gating: Only trigger AI inference when vital signs are complete and valid to avoid wasted compute and misleading predictions.
- Real-time updates: Use efficient event channels for queue changes and alerts to keep dashboards responsive without polling overhead.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Health checks: Use the health endpoint to verify API availability and database connectivity.
- Common errors:
  - Not Found: Indicates missing encounter or resource; verify IDs and permissions.
  - Conflict: May arise from duplicate resources or invalid state transitions; check queue statuses and assignment constraints.
  - Invalid State: Enforced by business rules; ensure proper workflow progression.
  - Database Unavailable: Temporary service issues; retry after backoff and inspect connection settings.
- Intake issues:
  - Missing or invalid vital signs prevent inference readiness; validate ranges and completeness in the intake form.
  - Blood pressure consistency must be enforced (systolic >= diastolic); correct entry errors before submission.
- Queue and beds:
  - Ensure unique active bed assignments per visit and per bed; resolve conflicts by releasing or reassigning beds.
  - Monitor queue positions and priority scores to diagnose bottlenecks.

**Section sources**
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [emergency.py:141-184](file://backend/app/schemas/emergency.py#L141-L184)
- [001_initial_ed_schema.sql:112-150](file://database/migrations/001_initial_ed_schema.sql#L112-L150)

## Conclusion
The AI-Powered Emergency Triage System provides a robust foundation for modernizing emergency department workflows. By integrating structured intake, validated data capture, AI-assisted ESI prediction, and real-time queue management, it enhances clinical decision support and operational efficiency. Role-based dashboards empower nurses, doctors, and managers to collaborate effectively, while audit trails and alerts promote accountability and safety. The modular architecture supports scaling, maintenance, and future enhancements to meet evolving healthcare needs.

[No sources needed since this section summarizes without analyzing specific files]