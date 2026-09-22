# User Guides

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [backend/README.md](file://backend/README.md)
- [frontend/README.md](file://frontend/README.md)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/api/routes.py](file://backend/app/api/routes.py)
- [backend/app/models/entities.py](file://backend/app/models/entities.py)
- [frontend/src/app/layout.tsx](file://frontend/src/app/layout.tsx)
- [frontend/src/components/layouts/Sidebar.tsx](file://frontend/src/components/layouts/Sidebar.tsx)
- [frontend/src/lib/navigation.tsx](file://frontend/src/lib/navigation.tsx)
- [frontend/src/app/nurse/page.tsx](file://frontend/src/app/nurse/page.tsx)
- [frontend/src/app/doctor/page.tsx](file://frontend/src/app/doctor/page.tsx)
- [frontend/src/app/manager/page.tsx](file://frontend/src/app/manager/page.tsx)
- [frontend/src/app/admin/page.tsx](file://frontend/src/app/admin/page.tsx)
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
This document provides role-based user guides for the AI-Powered Emergency Triage System. It covers:
- Nurse workflows: patient intake, vital signs collection, triage assessment, and bed management.
- Doctor workflows: patient review, diagnosis support, treatment planning, and AI prediction review with explainability.
- Manager dashboard usage: performance monitoring, resource allocation, and reporting analytics.
- Administrator tasks: system configuration, user management, and queue rule setup.

The system uses a Next.js frontend, a FastAPI backend, and PostgreSQL. Authentication is JWT-based; roles include nurse, doctor, manager, and admin. The UI adapts navigation per role to streamline workflows.

**Section sources**
- [README.md:1-134](file://README.md#L1-L134)
- [backend/README.md:1-100](file://backend/README.md#L1-L100)
- [frontend/README.md:1-96](file://frontend/README.md#L1-L96)

## Project Structure
High-level structure relevant to users:
- Frontend pages by role: /nurse, /doctor, /manager, /admin.
- Shared layout and providers wrap authentication, query cache, and realtime alerts.
- Backend exposes REST endpoints for patients, visits, triage assessments, AI predictions, queue, beds, alerts, and notifications.
- Database schema includes entities for patients, visits, assessments, vitals, AI predictions, clinical reviews, queues, beds, assignments, alerts, notifications, and audit events.

```mermaid
graph TB
subgraph "Frontend"
NURSE["Nurse Dashboard"]
DOCTOR["Doctor Dashboard"]
MANAGER["Manager Dashboard"]
ADMIN["Admin Dashboard"]
LAYOUT["Root Layout<br/>Auth + Query + Realtime"]
end
subgraph "Backend"
API["FastAPI Router<br/>/api/v1/*"]
AUTH["Login & Me"]
PATIENTS["Patients & Visits"]
TRIAGE["Triage Assessments & Vitals"]
AI["AI Predictions & Reviews"]
QUEUE["Queue Management"]
BEDS["Beds & Assignments"]
ALERTS["Alerts & Notifications"]
end
subgraph "Database"
DB["PostgreSQL<br/>ai_emergency_research"]
end
LAYOUT --> NURSE
LAYOUT --> DOCTOR
LAYOUT --> MANAGER
LAYOUT --> ADMIN
NURSE --> API
DOCTOR --> API
MANAGER --> API
ADMIN --> API
API --> AUTH
API --> PATIENTS
API --> TRIAGE
API --> AI
API --> QUEUE
API --> BEDS
API --> ALERTS
API --> DB
```

**Diagram sources**
- [frontend/src/app/layout.tsx:27-42](file://frontend/src/app/layout.tsx#L27-L42)
- [backend/app/api/routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [backend/app/models/entities.py:35-274](file://backend/app/models/entities.py#L35-L274)

**Section sources**
- [frontend/src/app/layout.tsx:27-42](file://frontend/src/app/layout.tsx#L27-L42)
- [backend/app/api/routes.py:45-333](file://backend/app/api/routes.py#L45-L333)
- [backend/app/models/entities.py:35-274](file://backend/app/models/entities.py#L35-L274)

## Core Components
- Role-based navigation: Sidebar and navigation config map roles to routes and features.
- Authentication and session: Login returns a JWT token used for protected endpoints.
- Data layer: Server state via TanStack Query hooks; realtime updates via socket.io-client with polling fallback.
- Domain models: Patients, EdVisits, TriageAssessments, VitalSigns, AiPredictions, ClinicalReviews, QueueEntries, EmergencyBeds, BedAssignments, Alerts, Notifications, AuditEvents.

Key implementation anchors:
- Role navigation mapping and links are defined centrally for consistent UX across roles.
- Protected endpoints enforce current user context from JWT.
- Entities define the operational data model aligned with the existing PostgreSQL schema.

**Section sources**
- [frontend/src/components/layouts/Sidebar.tsx:26-44](file://frontend/src/components/layouts/Sidebar.tsx#L26-L44)
- [frontend/src/lib/navigation.tsx:26-64](file://frontend/src/lib/navigation.tsx#L26-L64)
- [backend/app/api/routes.py:62-102](file://backend/app/api/routes.py#L62-L102)
- [backend/app/models/entities.py:64-274](file://backend/app/models/entities.py#L64-L274)

## Architecture Overview
End-to-end flow for a typical triage event:
1. Nurse performs patient intake and records vital signs.
2. System creates or updates a triage assessment and triggers AI inference (prediction).
3. Doctor reviews AI prediction, optionally overrides ESI, and records clinical review.
4. Queue entries are created/updated based on policy and effective ESI.
5. Beds are assigned and transitions recorded.
6. Alerts and notifications are generated for critical events.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant FE as "Frontend"
participant API as "FastAPI /api/v1"
participant Repo as "Repository"
participant DB as "PostgreSQL"
Nurse->>FE : Submit intake + vitals
FE->>API : POST /visits/{visit_id}/triage-assessments
API->>Repo : create_assessment()
Repo->>DB : Insert triage_assessment + vital_signs
DB-->>Repo : success
Repo-->>API : Assessment + Vitals
API-->>FE : 201 Created
Note over FE : Trigger AI prediction (service/model)
FE->>API : POST /triage-assessments/{assessment_id}/ai-predictions
API->>Repo : create_prediction()
Repo->>DB : Insert ai_predictions
DB-->>Repo : success
Repo-->>API : Prediction
API-->>FE : 201 Created
FE->>API : GET /queue (polling or WS)
API->>Repo : list_queue()
Repo->>DB : Read queue_entries
DB-->>Repo : Queue rows
Repo-->>API : Queue list
API-->>FE : Updated queue
```

**Diagram sources**
- [backend/app/api/routes.py:170-213](file://backend/app/api/routes.py#L170-L213)
- [backend/app/api/routes.py:228-238](file://backend/app/api/routes.py#L228-L238)
- [backend/app/api/routes.py:267-272](file://backend/app/api/routes.py#L267-L272)
- [backend/app/models/entities.py:103-167](file://backend/app/models/entities.py#L103-L167)

## Detailed Component Analysis

### Nurse Workflow Guide
Purpose: Efficiently register patients, collect vitals, run triage, and manage ED beds.

Step-by-step:
- Open the Nurse Dashboard.
- Use the intake form to enter chief complaint, symptoms, and medical history.
- Record vital signs (HR, RR, SpO2, SBP, DBP, temperature).
- Submit to trigger AI triage prediction.
- Review suggested ESI and confidence; proceed to bed assignment if needed.
- Monitor active patients and wait times.

Screenshots reference:
- Intake form and vital signs fields: [Nurse page:77-135](file://frontend/src/app/nurse/page.tsx#L77-L135)
- Active patients list and ESI/bed badges: [Nurse page:160-183](file://frontend/src/app/nurse/page.tsx#L160-L183)

Permissions and access:
- Requires authenticated session; navigates to /nurse routes.
- Uses shared bed store for local demo state; production integrates with backend APIs.

Best practices:
- Always complete chief complaint before submission.
- Validate all vital signs prior to sending triage.
- Use bed assignment to ensure patient tracking and capacity planning.

Common issues:
- Missing chief complaint prevents submission; fill required fields.
- If AI prediction fails, retry after ensuring vitals are valid.

**Section sources**
- [frontend/src/app/nurse/page.tsx:77-135](file://frontend/src/app/nurse/page.tsx#L77-L135)
- [frontend/src/app/nurse/page.tsx:160-183](file://frontend/src/app/nurse/page.tsx#L160-L183)
- [frontend/src/components/layouts/Sidebar.tsx:26-32](file://frontend/src/components/layouts/Sidebar.tsx#L26-L32)

### Doctor Workflow Guide
Purpose: Review queued patients, examine AI recommendations, override ESI when clinically appropriate, and record clinical decisions.

Step-by-step:
- Open the Doctor Dashboard to view the prioritized queue sorted by ESI and wait time.
- Select a patient to view details, vitals, and AI recommendation with SHAP explanation.
- Adjust ESI using the override controls if necessary.
- Confirm ESI to update the queue and notify downstream processes.
- Optionally reset to AI suggestion if no override is needed.

Screenshots reference:
- Queue list and patient selection: [Doctor page:58-114](file://frontend/src/app/doctor/page.tsx#L58-L114)
- Patient detail panel with vitals and AI recommendation: [Doctor page:116-167](file://frontend/src/app/doctor/page.tsx#L116-L167)
- ESI override and confirmation actions: [Doctor page:169-218](file://frontend/src/app/doctor/page.tsx#L169-L218)

Permissions and access:
- Requires authenticated session; navigates to /doctor routes.
- Uses bed store for local demo state; production integrates with backend APIs.

Best practices:
- Review SHAP features to understand key drivers of AI prediction.
- Document override reasons when changing ESI.
- Confirm changes promptly to keep the queue accurate.

Common issues:
- If override does not apply, reselect the patient and retry.
- Ensure network connectivity for realtime updates; UI falls back to polling.

**Section sources**
- [frontend/src/app/doctor/page.tsx:58-114](file://frontend/src/app/doctor/page.tsx#L58-L114)
- [frontend/src/app/doctor/page.tsx:116-167](file://frontend/src/app/doctor/page.tsx#L116-L167)
- [frontend/src/app/doctor/page.tsx:169-218](file://frontend/src/app/doctor/page.tsx#L169-L218)

### Manager Dashboard Guide
Purpose: Monitor ED performance, allocate resources, and analyze reports.

Step-by-step:
- Open the Manager Dashboard to see KPIs: waiting count, average wait time, available/occupied beds.
- Use the bed grid/map to visualize occupancy and availability.
- Review active patients and waiting queue sorted by ESI.
- Filter and analyze ESI distribution for workload insights.

Screenshots reference:
- KPI cards and overview: [Manager page:35-44](file://frontend/src/app/manager/page.tsx#L35-L44)
- Bed map visualization: [Manager page:46-48](file://frontend/src/app/manager/page.tsx#L46-L48)
- Active patients and waiting queue lists: [Manager page:50-121](file://frontend/src/app/manager/page.tsx#L50-L121)
- ESI distribution chart: [Manager page:123-146](file://frontend/src/app/manager/page.tsx#L123-L146)

Permissions and access:
- Requires authenticated session; navigates to /manager routes.
- Uses bed store for local demo state; production integrates with backend APIs.

Best practices:
- Regularly refresh the dashboard to track real-time changes.
- Use ESI distribution to anticipate surges and adjust staffing.
- Coordinate bed assignments through integrated tools to minimize bottlenecks.

Common issues:
- If metrics appear stale, check WebSocket status indicators and network connectivity.
- For bed map discrepancies, verify bed assignment transitions.

**Section sources**
- [frontend/src/app/manager/page.tsx:35-44](file://frontend/src/app/manager/page.tsx#L35-L44)
- [frontend/src/app/manager/page.tsx:46-48](file://frontend/src/app/manager/page.tsx#L46-L48)
- [frontend/src/app/manager/page.tsx:50-121](file://frontend/src/app/manager/page.tsx#L50-L121)
- [frontend/src/app/manager/page.tsx:123-146](file://frontend/src/app/manager/page.tsx#L123-L146)

### Administrator Guide
Purpose: Manage users, configure system settings, and oversee queue policies.

Step-by-step:
- Open the Admin Dashboard to view staff directory, ED activity, and bed status.
- Filter staff by role to focus on specific teams.
- Navigate to role-specific dashboards for deeper oversight.
- Configure queue rules and policies via backend endpoints (for administrators with provisioning rights).

Screenshots reference:
- Staff directory and filters: [Admin page:100-143](file://frontend/src/app/admin/page.tsx#L100-L143)
- ED activity and bed map: [Admin page:145-188](file://frontend/src/app/admin/page.tsx#L145-L188)

Permissions and access:
- Requires authenticated session; navigates to /admin routes.
- Provisioning endpoints require a provisioning key for account creation.

Best practices:
- Maintain up-to-date staff roles and statuses.
- Review queue policies regularly to align with operational targets.
- Monitor audit events for compliance and troubleshooting.

Common issues:
- If account creation fails, verify provisioning key and environment configuration.
- For login errors, confirm credentials and JWT configuration.

**Section sources**
- [frontend/src/app/admin/page.tsx:100-143](file://frontend/src/app/admin/page.tsx#L100-L143)
- [frontend/src/app/admin/page.tsx:145-188](file://frontend/src/app/admin/page.tsx#L145-L188)
- [backend/app/api/routes.py:49-59](file://backend/app/api/routes.py#L49-L59)

## Dependency Analysis
Role-based navigation and routing:
- Sidebar maps roles to routes and labels.
- Navigation config centralizes menu items per role.

Authentication and protected routes:
- Login endpoint issues JWT tokens.
- Protected router enforces current user dependency.

Data model dependencies:
- Entities define relationships between patients, visits, assessments, vitals, predictions, reviews, queues, beds, assignments, alerts, notifications, and audit events.

```mermaid
classDiagram
class Role {
+int role_id
+string code
+string name
}
class User {
+uuid user_id
+int role_id
+string display_name
+string status
+datetime created_at
+datetime updated_at
}
class Account {
+uuid account_id
+uuid user_id
+string username
+string password_hash
+datetime last_login_at
+string status
+datetime created_at
+datetime updated_at
}
class Patient {
+uuid patient_id
+string patient_code
+date date_of_birth
+string biological_sex
+string phone
+text address
+boolean is_deidentified
+datetime created_at
}
class EdVisit {
+uuid visit_id
+string visit_code
+uuid patient_id
+datetime arrived_at
+datetime departed_at
+string arrival_method
+string status
+string disposition
+uuid created_by
+datetime created_at
+datetime updated_at
}
class TriageAssessment {
+uuid assessment_id
+uuid visit_id
+int assessment_number
+datetime assessed_at
+text chief_complaint
+text symptom_description
+text medical_history
+decimal pain_score
+string consciousness_level
+int initial_esi
+boolean ready_for_inference
+uuid recorded_by
+datetime created_at
}
class VitalSign {
+bigint vital_sign_id
+uuid assessment_id
+datetime measured_at
+decimal temperature_c
+int heart_rate_bpm
+int respiratory_rate_bpm
+decimal spo2_percent
+int systolic_bp_mmhg
+int diastolic_bp_mmhg
+string source
+string validation_status
+uuid recorded_by
}
class AiPrediction {
+uuid prediction_id
+uuid assessment_id
+uuid model_version_id
+string status
+datetime requested_at
+datetime completed_at
+int predicted_esi
+decimal confidence
+jsonb input_snapshot
+jsonb class_probabilities
+jsonb xai_explanation
+int latency_ms
+string error_code
+string error_message
}
class ClinicalReview {
+uuid review_id
+uuid prediction_id
+uuid doctor_id
+string decision
+int final_esi
+text override_reason
+datetime reviewed_at
}
class QueueEntry {
+uuid queue_entry_id
+uuid visit_id
+uuid policy_id
+int effective_esi
+decimal priority_score
+int waiting_seconds
+string status
+datetime entered_at
+datetime closed_at
+datetime reassessment_due_at
}
class EmergencyBed {
+uuid bed_id
+string bed_number
+string area
+string status
+boolean is_active
+datetime created_at
+datetime updated_at
}
class BedAssignment {
+uuid assignment_id
+uuid bed_id
+uuid visit_id
+string status
+datetime assigned_at
+datetime patient_entered_at
+datetime patient_left_at
+uuid assigned_by
+uuid released_by
+text release_note
}
class Alert {
+uuid alert_id
+uuid visit_id
+uuid prediction_id
+string alert_key
+string alert_type
+string severity
+string status
+int esi_level
+text reason
+datetime created_at
+uuid acknowledged_by
+datetime acknowledged_at
}
class Notification {
+uuid notification_id
+uuid user_id
+uuid alert_id
+uuid visit_id
+string notification_type
+string title
+text message
+string channel
+string status
+datetime created_at
+datetime delivered_at
+datetime read_at
}
Role "1" -- "*" User : "role_id FK"
User "1" -- "1" Account : "user_id FK"
Patient "1" -- "*" EdVisit : "patient_id FK"
EdVisit "1" -- "*" TriageAssessment : "visit_id FK"
TriageAssessment "1" -- "*" VitalSign : "assessment_id FK"
TriageAssessment "1" -- "*" AiPrediction : "assessment_id FK"
AiPrediction "1" -- "1" ClinicalReview : "prediction_id FK"
EdVisit "1" -- "*" QueueEntry : "visit_id FK"
EmergencyBed "1" -- "*" BedAssignment : "bed_id FK"
EdVisit "1" -- "*" BedAssignment : "visit_id FK"
EdVisit "1" -- "*" Alert : "visit_id FK"
AiPrediction "1" -- "*" Alert : "prediction_id FK"
User "1" -- "*" Notification : "user_id FK"
Alert "1" -- "*" Notification : "alert_id FK"
```

**Diagram sources**
- [backend/app/models/entities.py:35-274](file://backend/app/models/entities.py#L35-L274)

**Section sources**
- [frontend/src/components/layouts/Sidebar.tsx:26-44](file://frontend/src/components/layouts/Sidebar.tsx#L26-L44)
- [frontend/src/lib/navigation.tsx:26-64](file://frontend/src/lib/navigation.tsx#L26-L64)
- [backend/app/models/entities.py:35-274](file://backend/app/models/entities.py#L35-L274)

## Performance Considerations
- Prefer efficient queries and pagination for large datasets (e.g., patient lists, queue).
- Use realtime updates where possible; fall back to polling when WebSocket is unavailable.
- Avoid unnecessary re-renders by leveraging component memoization and proper state management.
- Keep payload sizes minimal for triage submissions and AI predictions.
- Monitor database connections and schema constraints to prevent bottlenecks.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Login failures: Verify credentials and JWT configuration; check service availability.
- Database connection errors: Ensure PostgreSQL container is running and ports are published; validate environment variables.
- Realtime not updating: Check WebSocket URL configuration; UI degrades to polling automatically.
- Bed assignment conflicts: Use provided transitions to avoid race conditions; rely on backend locking mechanisms.
- AI prediction errors: Inspect error codes/messages; ensure assessment readiness and valid inputs.

Operational checks:
- Health endpoints: /health and /health/database confirm service and DB status.
- Swagger UI: Explore endpoints and test payloads interactively.

**Section sources**
- [backend/app/main.py:29-58](file://backend/app/main.py#L29-L58)
- [backend/README.md:47-54](file://backend/README.md#L47-L54)
- [frontend/README.md:68-79](file://frontend/README.md#L68-L79)

## Conclusion
This guide outlines role-specific workflows and best practices for the AI-Powered Emergency Triage System. Nurses efficiently capture intake and vitals to drive AI triage; doctors review and refine predictions with explainability; managers monitor performance and allocate resources; administrators maintain users and configurations. Adhering to these practices ensures safe, compliant, and efficient emergency department operations.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Quick Reference: Role Navigation
- Nurse: Dashboard, Patient Intake, Triage Intake, Vitals & Symptoms, Triage Assessment, AI Triage Prediction, Emergency Alerts, Patient Queue.
- Doctor: Dashboard, Patient Cases, Triage Review, AI Recommendation, ESI Review/Override, Patient Priority, Bed Assignment, Emergency Alerts.
- Manager: Dashboard, ED Overview, Patient Queue, Bed Management, Real-time Monitoring, Statistics/Reports, User Management.
- Admin: Dashboard, User Management, Role Management, System Configuration, System Monitoring, Audit/System Logs.

**Section sources**
- [frontend/src/lib/navigation.tsx:26-64](file://frontend/src/lib/navigation.tsx#L26-L64)