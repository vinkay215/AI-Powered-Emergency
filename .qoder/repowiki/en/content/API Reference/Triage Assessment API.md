# Triage Assessment API

<cite>
**Referenced Files in This Document**
- [routes.py](file://backend/app/api/routes.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [emergency_schemas.py](file://backend/app/schemas/emergency.py)
- [encounter_schemas.py](file://backend/app/schemas/encounter.py)
- [inference_readiness.py](file://backend/app/validators/inference_readiness.py)
- [security.py](file://backend/app/core/security.py)
- [encounter_models.py](file://backend/app/models/encounter.py)
- [entities_model.py](file://backend/app/models/entities.py)
- [migration_002.sql](file://database/migrations/002_patient_encounter_api.sql)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [socket-client.ts](file://frontend/src/lib/realtime/socket-client.ts)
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
This document provides comprehensive API documentation for triage assessment endpoints that collect clinical data and generate AI-powered triage predictions. It covers HTTP methods, URL patterns, request/response schemas, validation rules, business logic for triage workflow progression, and integration points for queue management and real-time updates. The system supports vital signs collection, symptom documentation, medical history input, ESI level prediction with confidence scoring, and explainable AI outputs using SHAP values.

## Project Structure
The backend exposes REST APIs under /api/v1 for triage workflows and a separate encounter router under /encounters for legacy or internal flows. Schemas define strict validation for clinical data, while repositories implement transactional business logic. Real-time updates are prepared via WebSocket events defined in the frontend; the backend currently persists state changes that can be surfaced through future WS endpoints.

```mermaid
graph TB
Client["Client (Web/Mobile)"] --> Router["FastAPI Router<br/>/api/v1"]
Router --> Endpoints["Endpoints<br/>visits, assessments, predictions, queue"]
Endpoints --> Repo["EmergencyRepository<br/>transactional logic"]
Repo --> DB["PostgreSQL<br/>visits, assessments, vitals, predictions, queue"]
Client --> Encounters["Legacy Encounters<br/>/encounters"]
Encounters --> EncounterSvc["EncounterService"]
EncounterSvc --> DB
```

**Diagram sources**
- [routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [encounters.py:14-67](file://backend/app/api/v1/endpoints/encounters.py#L14-L67)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)

**Section sources**
- [routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [encounters.py:14-67](file://backend/app/api/v1/endpoints/encounters.py#L14-L67)

## Core Components
- Authentication and authorization: JWT-based login and protected routes.
- Visit and assessment lifecycle: create visits, triage assessments, vital signs, and predictions.
- Queue management: create, list, and update queue entries with priority scoring.
- Bed assignment: reserve and transition bed states.
- Alerts and notifications: create alerts and notifications for triage events.
- Validation: Pydantic schemas enforce ranges and relationships for vital signs and clinical fields.
- Inference readiness: server-side evaluation determines if an assessment is safe for AI inference.

**Section sources**
- [security.py:26-85](file://backend/app/core/security.py#L26-L85)
- [routes.py:49-334](file://backend/app/api/routes.py#L49-L334)
- [emergency_schemas.py:141-332](file://backend/app/schemas/emergency.py#L141-L332)
- [inference_readiness.py:13-65](file://backend/app/validators/inference_readiness.py#L13-L65)

## Architecture Overview
The triage workflow proceeds as follows:
1. Create a visit (ED visit).
2. Create one or more triage assessments per visit, including vital signs and symptoms.
3. Validate inference readiness based on complete and valid vital signs.
4. Submit AI predictions with model version, predicted ESI, confidence, and optional XAI explanations.
5. Optionally perform clinical review to confirm or override AI predictions.
6. Enqueue the visit into the queue with effective ESI and priority score.
7. Update queue status as patients move through care.
8. Assign beds and transition statuses as needed.
9. Emit alerts and notifications for critical events.

```mermaid
sequenceDiagram
participant C as "Client"
participant R as "Routes (/api/v1)"
participant RM as "Repository"
participant DB as "Database"
C->>R : POST /visits
R->>RM : create_visit(payload)
RM->>DB : insert visit
DB-->>RM : visit
RM-->>R : EdVisitRead
R-->>C : 201 Created
C->>R : POST /visits/{visit_id}/triage-assessments
R->>RM : create_assessment(visit_id, payload)
RM->>DB : insert assessment + vitals
DB-->>RM : TriageAssessmentRead
RM-->>R : TriageAssessmentRead
R-->>C : 201 Created
C->>R : POST /triage-assessments/{assessment_id}/ai-predictions
R->>RM : create_prediction(assessment_id, payload)
RM->>DB : insert ai_predictions
DB-->>RM : AiPredictionRead
RM-->>R : AiPredictionRead
R-->>C : 201 Created
C->>R : POST /visits/{visit_id}/queue
R->>RM : create_queue_entry(visit_id, payload)
RM->>DB : insert queue_entry
DB-->>RM : QueueEntryRead
RM-->>R : QueueEntryRead
R-->>C : 201 Created
```

**Diagram sources**
- [routes.py:154-264](file://backend/app/api/routes.py#L154-L264)
- [emergency.py:217-419](file://backend/app/repositories/emergency.py#L217-L419)

## Detailed Component Analysis

### Authentication and Authorization
- Login endpoint returns a JWT access token with user claims.
- Protected routes require a valid Bearer token; middleware decodes tokens and enforces required claims.

**Section sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [security.py:46-85](file://backend/app/core/security.py#L46-L85)

### Visits
- POST /api/v1/visits: Create an ED visit linked to a patient.
- GET /api/v1/visits/{visit_id}: Retrieve visit details.

Request/Response:
- Request: EdVisitCreate (visit_code, patient_id, arrived_at, arrival_method, status, created_by).
- Response: EdVisitRead (visit_id, visit_code, patient_id, arrived_at, departure info, disposition, timestamps).

Validation:
- visit_code length constraints.
- arrival_method enum values.
- status defaults to registered.

**Section sources**
- [routes.py:154-167](file://backend/app/api/routes.py#L154-L167)
- [emergency_schemas.py:124-139](file://backend/app/schemas/emergency.py#L124-L139)
- [emergency.py:217-238](file://backend/app/repositories/emergency.py#L217-L238)

### Triage Assessments
- POST /api/v1/visits/{visit_id}/triage-assessments: Create a triage assessment with vital signs and symptoms.
- GET /api/v1/visits/{visit_id}/triage-assessments: List assessments for a visit.
- GET /api/v1/triage-assessments/{assessment_id}: Get assessment details.
- GET /api/v1/triage-assessments/{assessment_id}/vital-signs: List vital signs for an assessment.

Request/Response:
- Request: TriageAssessmentCreate (assessment_number, assessed_at, chief_complaint, symptom_description, medical_history, pain_score, consciousness_level, initial_esi, recorded_by, vital_signs).
- Response: TriageAssessmentRead (assessment_id, visit_id, assessment_number, assessed_at, chief_complaint, symptom_description, medical_history, pain_score, consciousness_level, initial_esi, ready_for_inference, recorded_by, created_at).

Validation:
- chief_complaint required and non-empty.
- vital_signs validated for ranges and relationships (e.g., systolic >= diastolic).
- readiness derived server-side from latest vital snapshot completeness and validity.

Business Logic:
- Visit status transitions to triage_in_progress when an assessment is created.
- Ready-for-inference flag computed from vital signs completeness and validation_status.

**Section sources**
- [routes.py:170-213](file://backend/app/api/routes.py#L170-L213)
- [emergency_schemas.py:191-233](file://backend/app/schemas/emergency.py#L191-L233)
- [emergency.py:240-295](file://backend/app/repositories/emergency.py#L240-L295)
- [inference_readiness.py:29-65](file://backend/app/validators/inference_readiness.py#L29-L65)

### Vital Signs Collection
- Included within triage assessments as a list of VitalSignCreate objects.
- Each vital sign includes measured_at, temperature_c, heart_rate_bpm, respiratory_rate_bpm, spo2_percent, systolic_bp_mmhg, diastolic_bp_mmhg, source, validation_status, recorded_by.

Validation Rules:
- Temperature range: 20–50°C.
- Heart rate: 0–350 bpm.
- Respiratory rate: 0–120 bpm.
- SpO2: 0–100%.
- Systolic BP: 0–350 mmHg.
- Diastolic BP: 0–250 mmHg.
- Systolic must be >= diastolic.
- Source enum: manual, device, integration.
- Validation status: valid, confirmed_outlier, invalid, incomplete.

Inference Readiness:
- A vital snapshot is AI-ready only if validation_status is valid and all required fields are present.

**Section sources**
- [emergency_schemas.py:141-184](file://backend/app/schemas/emergency.py#L141-L184)
- [inference_readiness.py:13-65](file://backend/app/validators/inference_readiness.py#L13-L65)

### AI Predictions and Model Integration
- POST /api/v1/triage-assessments/{assessment_id}/ai-predictions: Submit an AI prediction for an assessment.
- POST /api/v1/model-versions: Register a new model version for triage.
- POST /api/v1/triage-assessments/{assessment_id}/clinical-review: Perform clinical review to confirm or override AI prediction.

Request/Response:
- Prediction Request: AiPredictionCreate (model_version_id, predicted_esi, confidence, input_snapshot, class_probabilities, xai_explanation, latency_ms, completed_at).
- Prediction Response: AiPredictionRead (prediction_id, assessment_id, model_version_id, status, requested_at, completed_at, predicted_esi, confidence, input_snapshot, class_probabilities, xai_explanation, latency_ms, error_code, error_message).
- Clinical Review Request: ClinicalReviewCreate (doctor_id, decision, final_esi, override_reason).
- Clinical Review Response: ClinicalReviewRead (review_id, prediction_id, reviewed_at).

Validation and Business Logic:
- Predicted ESI must be between 1 and 5.
- Confidence must be between 0 and 1.
- Input snapshot is required for predictions.
- Only succeeded predictions can be reviewed.
- Confirmed reviews must keep the AI ESI value; overridden reviews must change it.
- Repository enforces that assessments are ready_for_inference before accepting predictions.

Explainable AI:
- xai_explanation field stores SHAP feature contributions as JSON.
- Frontend renders SHAP waterfall charts using stored features.

**Section sources**
- [routes.py:216-251](file://backend/app/api/routes.py#L216-L251)
- [emergency_schemas.py:235-306](file://backend/app/schemas/emergency.py#L235-L306)
- [emergency.py:297-373](file://backend/app/repositories/emergency.py#L297-L373)
- [entities_model.py:151-166](file://backend/app/models/entities.py#L151-L166)

### Queue Management
- POST /api/v1/visits/{visit_id}/queue: Create a queue entry for a visit.
- GET /api/v1/queue: List active queue entries.
- PATCH /api/v1/queue/{queue_entry_id}: Update queue entry status and waiting time.

Request/Response:
- Queue Entry Request: QueueEntryCreate (policy_id, effective_esi, waiting_seconds, priority_score, reassessment_due_at).
- Queue Entry Update: QueueEntryUpdate (status, waiting_seconds).
- Queue Entry Response: QueueEntryRead (queue_entry_id, visit_id, policy_id, effective_esi, priority_score, waiting_seconds, status, entered_at, closed_at, reassessment_due_at).

Business Logic:
- Priority score computed from effective ESI and waiting seconds using queue policy weights.
- Visit status transitions to queued upon enqueueing.
- Status transitions include waiting, called, paused, in_treatment, closed, exception.

**Section sources**
- [routes.py:254-281](file://backend/app/api/routes.py#L254-L281)
- [emergency_schemas.py:308-332](file://backend/app/schemas/emergency.py#L308-L332)
- [emergency.py:375-453](file://backend/app/repositories/emergency.py#L375-L453)

### Bed Assignment
- GET /api/v1/beds: List available emergency beds.
- POST /api/v1/beds/{bed_id}/assignments: Assign a bed to a visit.
- PATCH /api/v1/bed-assignments/{assignment_id}: Transition bed assignment status.

Request/Response:
- Bed Assignment Request: BedAssignmentCreate (visit_id, assigned_by, status).
- Bed Assignment Transition: BedAssignmentTransition (status, actor_id, release_note).
- Bed Assignment Response: BedAssignmentRead (assignment_id, bed_id, visit_id, status, assigned_at, patient_entered_at, patient_left_at, assigned_by, released_by, release_note).

Business Logic:
- Bed must be available to assign.
- Visit cannot have multiple active assignments.
- Transitions constrained by current state (reserved -> occupied/released/cancelled; occupied -> released).

**Section sources**
- [routes.py:284-310](file://backend/app/api/routes.py#L284-L310)
- [emergency_schemas.py:334-367](file://backend/app/schemas/emergency.py#L334-L367)
- [emergency.py:455-559](file://backend/app/repositories/emergency.py#L455-L559)

### Alerts and Notifications
- POST /api/v1/alerts: Create an alert for a visit or prediction.
- POST /api/v1/notifications: Create a notification for a user.

Request/Response:
- Alert Request: AlertCreate (visit_id, prediction_id, alert_key, alert_type, severity, esi_level, reason).
- Alert Response: AlertRead (alert_id, status, created_at, acknowledged_by, acknowledged_at).
- Notification Request: NotificationCreate (user_id, alert_id, visit_id, notification_type, title, message, channel).
- Notification Response: NotificationRead (notification_id, status, created_at, delivered_at, read_at).

Business Logic:
- Severity levels: critical, high, warning, info.
- Notifications support channels: websocket, in_app, email, sms.

**Section sources**
- [routes.py:313-330](file://backend/app/api/routes.py#L313-L330)
- [emergency_schemas.py:369-403](file://backend/app/schemas/emergency.py#L369-L403)
- [emergency.py:561-591](file://backend/app/repositories/emergency.py#L561-L591)

### Legacy Encounters Endpoint
- POST /encounters: Create a patient encounter with patient info, chief complaint, symptoms, and vital signs.
- GET /encounters/{encounter_id}: Retrieve encounter details.
- PATCH/PUT /encounters/{encounter_id}: Update encounter information and append vital signs.

Request/Response:
- Request: EncounterCreate (patient, chief_complaint, symptom_text, vital_signs).
- Response: EncounterResponse (id, visit_code, patient, arrival_time, chief_complaint, symptom_text, status, is_ready_for_inference, vital_signs, predictions, queue_entry, timestamps).

Validation:
- Vital signs ranges enforced via annotated types.
- Blood pressure relationship validated (diastolic < systolic).
- Encounter status transitions controlled; completion requires disposition process.

**Section sources**
- [encounters.py:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter_schemas.py:31-189](file://backend/app/schemas/encounter.py#L31-L189)
- [encounter_models.py:20-157](file://backend/app/models/encounter.py#L20-L157)

## Dependency Analysis
The API layer depends on schemas for validation, repositories for transactional logic, and models for persistence. Authentication middleware protects sensitive endpoints. Real-time event contracts are defined in the frontend, preparing for future WebSocket integration.

```mermaid
graph LR
Routes["Routes"] --> Schemas["Schemas"]
Routes --> Repo["Repository"]
Repo --> Models["Models"]
Repo --> DB["Database"]
Security["Security"] --> Routes
Events["Realtime Events"] --> UI["Frontend"]
```

**Diagram sources**
- [routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [security.py:26-85](file://backend/app/core/security.py#L26-L85)
- [events.ts:8-47](file://frontend/src/lib/realtime/events.ts#L8-L47)

**Section sources**
- [routes.py:45-334](file://backend/app/api/routes.py#L45-L334)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [security.py:26-85](file://backend/app/core/security.py#L26-L85)
- [events.ts:8-47](file://frontend/src/lib/realtime/events.ts#L8-L47)

## Performance Considerations
- Use batch operations where possible to reduce database round trips.
- Indexes on visit_id and recorded_at improve query performance for vital signs and symptoms.
- Avoid excessive logging in hot paths; log errors and key state changes.
- Implement pagination for large lists (patients, queue).
- Cache frequently accessed reference data (model versions, queue policies) if appropriate.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid vital signs: Ensure ranges and relationships are correct; check validation_status.
- Missing inference readiness: Verify all required vital fields are present and marked valid.
- Authentication failures: Confirm JWT configuration and token validity.
- Queue conflicts: Check for existing active bed assignments or conflicting queue entries.
- Database integrity errors: Inspect unique constraints and foreign key relationships.

**Section sources**
- [emergency_schemas.py:141-184](file://backend/app/schemas/emergency.py#L141-L184)
- [inference_readiness.py:29-65](file://backend/app/validators/inference_readiness.py#L29-L65)
- [security.py:70-85](file://backend/app/core/security.py#L70-L85)
- [emergency.py:70-83](file://backend/app/repositories/emergency.py#L70-L83)

## Conclusion
The Triage Assessment API provides a robust foundation for collecting clinical data, generating AI-powered triage predictions, and managing patient flow in emergency departments. With strict validation, clear business logic, and extensible architecture, it supports both current needs and future enhancements such as real-time updates and advanced analytics.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Real-Time Updates and WebSocket Integration
The frontend defines real-time event contracts for alerts, predictions, queue updates, and bed updates. These events prepare the UI for live updates once WebSocket endpoints are implemented on the backend.

```mermaid
flowchart TD
Start(["Client Connects"]) --> WS["WebSocket Connection"]
WS --> Events["Subscribe to Events"]
Events --> Alert["alert:new"]
Events --> Prediction["ai:prediction_ready"]
Events --> Queue["queue:updated"]
Events --> Bed["bed:updated"]
Alert --> UI["UI Toast/Notification"]
Prediction --> UI
Queue --> UI
Bed --> UI
```

**Diagram sources**
- [events.ts:8-47](file://frontend/src/lib/realtime/events.ts#L8-L47)
- [socket-client.ts:37-63](file://frontend/src/lib/realtime/socket-client.ts#L37-L63)

**Section sources**
- [events.ts:8-47](file://frontend/src/lib/realtime/events.ts#L8-L47)
- [socket-client.ts:37-63](file://frontend/src/lib/realtime/socket-client.ts#L37-L63)

### Database Schema Additions
Migration adds fields and indexes to support the Patient Encounter API, including chronic comorbidities, inference readiness flags, and optimized indexes for queries.

**Section sources**
- [migration_002.sql:1-20](file://database/migrations/002_patient_encounter_api.sql#L1-L20)