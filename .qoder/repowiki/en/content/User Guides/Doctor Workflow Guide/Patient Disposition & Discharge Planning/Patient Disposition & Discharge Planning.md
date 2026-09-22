# Patient Disposition & Discharge Planning

<cite>
**Referenced Files in This Document**
- [encounter.py](file://backend/app/models/encounter.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [DATABASE_SCHEMA.md](file://docs/database/DATABASE_SCHEMA.md)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [patient-care-panel.tsx](file://frontend/src/components/patient-care-panel.tsx)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [page.tsx](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx)
- [emergency.py](file://backend/app/schemas/emergency.py)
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
This document explains how the system supports patient disposition and discharge planning in the emergency department (ED). It covers the disposition decision workflow, criteria for each disposition type, required documentation, coordination with services, and quality metrics. It also outlines the discharge planning process including medication reconciliation, follow-up instructions, patient education materials, and referral coordination. Legal requirements and insurance considerations are addressed as implementation guidance aligned to the repository’s data model and workflows.

## Project Structure
The ED disposition and discharge capabilities span:
- Database schema defining visit status and disposition values
- Backend models and services that enforce state transitions and audit trails
- Frontend components that allow clinicians to complete visits and record dispositions
- API endpoints used by the UI to persist encounter updates

```mermaid
graph TB
subgraph "Frontend"
PCP["PatientCarePanel"]
BSP["BedStore"]
DSP["Doctor Stay Detail Page"]
end
subgraph "Backend"
API["Encounters API"]
SVC["EncounterService"]
ORM["ORM Models"]
end
subgraph "Database"
SCHEMA["Schema Constraints<br/>Status + Disposition"]
end
PCP --> BSP
DSP --> PCP
PCP --> API
API --> SVC
SVC --> ORM
ORM --> SCHEMA
```

**Diagram sources**
- [patient-care-panel.tsx:245-283](file://frontend/src/components/patient-care-panel.tsx#L245-L283)
- [bed-store.tsx:273-318](file://frontend/src/lib/bed-store.tsx#L273-L318)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:163-213](file://backend/app/services/encounter_service.py#L163-L213)
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)

**Section sources**
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)
- [DATABASE_SCHEMA.md:63-107](file://docs/database/DATABASE_SCHEMA.md#L63-L107)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:163-213](file://backend/app/services/encounter_service.py#L163-L213)
- [patient-care-panel.tsx:245-283](file://frontend/src/components/patient-care-panel.tsx#L245-L283)
- [bed-store.tsx:273-318](file://frontend/src/lib/bed-store.tsx#L273-L318)

## Core Components
- Visit lifecycle and disposition storage:
  - The emergency visit entity tracks arrival/departure times, status, and disposition. Status transitions include intake, awaiting_review, in_treatment, completed. Disposition is recorded when a visit completes.
- Service-level validation:
  - The service prevents direct completion via generic update; completion must go through the designated disposition flow.
- Frontend disposition UI:
  - A panel allows selecting a disposition and completing the visit, which updates local state and triggers downstream actions.
- Data integrity constraints:
  - Database constraints ensure valid statuses and dispositions and require a disposition when a visit is completed.

**Section sources**
- [encounter.py:43-75](file://backend/app/models/encounter.py#L43-L75)
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)
- [encounter_service.py:163-171](file://backend/app/services/encounter_service.py#L163-L171)
- [patient-care-panel.tsx:245-283](file://frontend/src/components/patient-care-panel.tsx#L245-L283)
- [bed-store.tsx:273-318](file://frontend/src/lib/bed-store.tsx#L273-L318)

## Architecture Overview
Disposition and discharge involve coordinated steps across UI, backend, and database layers. Clinicians select a disposition in the frontend, which updates the visit state and records the final outcome. The backend enforces business rules and persists changes with audit logging.

```mermaid
sequenceDiagram
participant User as "Clinician"
participant UI as "PatientCarePanel"
participant Store as "BedStore"
participant API as "Encounters API"
participant Svc as "EncounterService"
participant DB as "PostgreSQL"
User->>UI : Select disposition and complete visit
UI->>Store : completeVisit(patientId, disposition)
Store->>Store : Update local state (status=completed, disposition)
Store-->>UI : Success or error feedback
Note over Store,DB : In production, store would call API to persist
API->>Svc : Update encounter (if applicable)
Svc->>DB : Persist changes and audit log
DB-->>Svc : Acknowledge
Svc-->>API : Updated encounter
API-->>UI : Response
```

**Diagram sources**
- [patient-care-panel.tsx:96-106](file://frontend/src/components/patient-care-panel.tsx#L96-L106)
- [bed-store.tsx:273-318](file://frontend/src/lib/bed-store.tsx#L273-L318)
- [encounters.py:46-66](file://backend/app/api/v1/endpoints/encounters.py#L46-L66)
- [encounter_service.py:163-213](file://backend/app/services/encounter_service.py#L163-L213)
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)

## Detailed Component Analysis

### Disposition Decision Workflow
The disposition decision workflow ensures that every ED visit ends with a documented outcome. The allowed dispositions are enforced at the database level and surfaced in the UI.

```mermaid
flowchart TD
Start(["Start Disposition"]) --> CheckStatus{"Visit status = completed?"}
CheckStatus --> |No| Block["Block direct completion via update"]
Block --> Route["Use disposition flow"]
CheckStatus --> |Yes| ValidateDisp{"Valid disposition value?"}
ValidateDisp --> |No| Error["Reject invalid disposition"]
ValidateDisp --> |Yes| Persist["Persist visit completion and disposition"]
Persist --> Audit["Create audit log entry"]
Audit --> End(["End"])
```

**Diagram sources**
- [encounter_service.py:163-171](file://backend/app/services/encounter_service.py#L163-L171)
- [001_initial_ed_schema.sql:50-61](file://database/migrations/001_initial_ed_schema.sql#L50-L61)
- [patient-care-panel.tsx:245-283](file://frontend/src/components/patient-care-panel.tsx#L245-L283)

**Section sources**
- [encounter_service.py:163-171](file://backend/app/services/encounter_service.py#L163-L171)
- [001_initial_ed_schema.sql:50-61](file://database/migrations/001_initial_ed_schema.sql#L50-L61)
- [patient-care-panel.tsx:245-283](file://frontend/src/components/patient-care-panel.tsx#L245-L283)

### Criteria for Each Disposition Type
The system defines five disposition types for ED exits. These values are constrained in the database and presented in the UI.

- Discharged home: Patient leaves the ED without admission.
- Admitted: Patient is admitted to an inpatient unit (ED stay ends).
- Transferred: Patient is transferred to another facility.
- Left against medical advice (AMA): Patient leaves before recommended care.
- Deceased: Patient dies during the ED stay.

These criteria should be documented clinically and mapped to the disposition field on the emergency visit.

**Section sources**
- [001_initial_ed_schema.sql:53-57](file://database/migrations/001_initial_ed_schema.sql#L53-L57)
- [DATABASE_SCHEMA.md:82-91](file://docs/database/DATABASE_SCHEMA.md#L82-L91)
- [encounter.py:54-55](file://backend/app/models/encounter.py#L54-L55)

### Required Documentation and Coordination
- Visit timestamps: Arrival and departure times are captured to measure length of stay and throughput.
- Transport mode: Captured to support transfer logistics and handoff coordination.
- Status and disposition: Must be consistent; completion requires a disposition.
- Audit trail: All updates are logged with user context and payload for traceability.
- Bed assignment: When relevant, bed assignments are released upon completion.

Coordination points:
- Admission: Notify inpatient units and bed management systems.
- Transfer: Coordinate receiving facility and transport team.
- AMA: Document reason and risks discussed with patient.
- Death: Initiate death protocols and notify appropriate teams.

**Section sources**
- [encounter.py:43-75](file://backend/app/models/encounter.py#L43-L75)
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)
- [encounter_service.py:196-205](file://backend/app/services/encounter_service.py#L196-L205)
- [bed-store.tsx:288-310](file://frontend/src/lib/bed-store.tsx#L288-L310)

### Discharge Planning Process
While the current codebase focuses on disposition recording, the following elements should be integrated into the ED workflow to support comprehensive discharge planning:

- Medication reconciliation:
  - Capture current medications, allergies, and reconciled orders prior to discharge.
  - Link to patient profile and encounter notes.
- Follow-up instructions:
  - Record follow-up appointments, referrals, and return precautions.
  - Ensure instructions are visible in the encounter summary.
- Patient education materials:
  - Provide condition-specific materials and confirm understanding.
  - Document education provided and patient acknowledgment.
- Referral coordination:
  - For admissions or transfers, coordinate with receiving teams and capture confirmation details.
  - For outpatient follow-ups, schedule and document referrals.

Implementation guidance:
- Extend schemas to include fields for discharge instructions, referrals, and education acknowledgments.
- Add UI sections to capture and display these items during disposition completion.
- Integrate with scheduling and referral management systems where available.

[No sources needed since this section provides general guidance]

### Legal Requirements and Insurance Considerations
- Privacy and consent:
  - Ensure compliance with applicable privacy regulations when capturing and storing patient information.
  - Restrict access to sensitive data based on roles.
- Documentation standards:
  - Maintain accurate timestamps, provider attribution, and clinical rationale for dispositions.
  - Preserve audit logs for all critical actions.
- Insurance and billing:
  - Capture transport mode and disposition accurately to support claims and coding.
  - Document AMA cases thoroughly to address coverage implications.
- Quality reporting:
  - Use disposition and timestamps to calculate key metrics such as left-before-being-seen rates, time-to-disposition, and transfer success rates.

[No sources needed since this section provides general guidance]

### Quality Metrics for ED Dispositions
Recommended metrics derived from the data model:
- Length of stay: departed_at minus arrival_at for completed visits.
- Disposition distribution: counts and percentages by disposition type.
- Time to disposition: elapsed time from arrival to completion.
- Transfer outcomes: proportion of transfers resulting in successful acceptance.
- AMA rate: percentage of visits ending as left against medical advice.
- Completion compliance: percentage of completed visits with a valid disposition.

Measurement approach:
- Use the dashboard view and visit fields to compute metrics.
- Segment by ESI levels and zones to identify bottlenecks.

**Section sources**
- [001_initial_ed_schema.sql:175-210](file://database/migrations/001_initial_ed_schema.sql#L175-L210)
- [DATABASE_SCHEMA.md:175-210](file://docs/database/DATABASE_SCHEMA.md#L175-L210)

## Dependency Analysis
The disposition workflow depends on tight coupling between UI state, backend validation, and database constraints.

```mermaid
graph LR
UI["PatientCarePanel"] --> Store["BedStore"]
Store --> API["Encounters API"]
API --> Svc["EncounterService"]
Svc --> ORM["ORM Models"]
ORM --> DB["PostgreSQL"]
DB --> View["Dashboard View"]
```

**Diagram sources**
- [patient-care-panel.tsx:245-283](file://frontend/src/components/patient-care-panel.tsx#L245-L283)
- [bed-store.tsx:273-318](file://frontend/src/lib/bed-store.tsx#L273-L318)
- [encounters.py:46-66](file://backend/app/api/v1/endpoints/encounters.py#L46-L66)
- [encounter_service.py:163-213](file://backend/app/services/encounter_service.py#L163-L213)
- [001_initial_ed_schema.sql:175-210](file://database/migrations/001_initial_ed_schema.sql#L175-L210)

**Section sources**
- [encounters.py:46-66](file://backend/app/api/v1/endpoints/encounters.py#L46-L66)
- [encounter_service.py:163-213](file://backend/app/services/encounter_service.py#L163-L213)
- [001_initial_ed_schema.sql:175-210](file://database/migrations/001_initial_ed_schema.sql#L175-L210)

## Performance Considerations
- Minimize round-trips: Batch updates where possible to reduce latency during disposition completion.
- Optimize queries: Use indexed fields (arrival_at, status, patient_id) for dashboards and reports.
- Avoid unnecessary loads: Load only required relationships when retrieving encounters.
- Audit efficiency: Keep audit payloads concise to reduce storage overhead while preserving traceability.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Attempting to mark a visit completed via generic update:
  - Symptom: Validation error indicating completion must go through disposition.
  - Resolution: Use the disposition flow to set status to completed and record disposition.
- Invalid disposition value:
  - Symptom: Constraint violation or rejection.
  - Resolution: Choose from the supported disposition values.
- Missing timestamps or inconsistent status:
  - Symptom: Dashboard shows incomplete data.
  - Resolution: Ensure arrival and departure times are recorded and status aligns with disposition.
- Bed not released on completion:
  - Symptom: Bed remains occupied after disposition.
  - Resolution: Verify bed release logic and reassign if necessary.

**Section sources**
- [encounter_service.py:163-171](file://backend/app/services/encounter_service.py#L163-L171)
- [001_initial_ed_schema.sql:50-61](file://database/migrations/001_initial_ed_schema.sql#L50-L61)
- [bed-store.tsx:288-310](file://frontend/src/lib/bed-store.tsx#L288-L310)

## Conclusion
The system provides a robust foundation for ED disposition and discharge planning with clear state transitions, validated disposition values, and auditability. To fully support discharge planning, extend the data model and UI to capture medication reconciliation, follow-up instructions, patient education, and referral coordination. Align legal and insurance requirements with documentation practices and leverage quality metrics to monitor performance and outcomes.