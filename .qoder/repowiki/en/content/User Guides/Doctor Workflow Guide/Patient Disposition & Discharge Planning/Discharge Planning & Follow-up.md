# Discharge Planning & Follow-up

<cite>
**Referenced Files in This Document**
- [encounter.py](file://backend/app/models/encounter.py)
- [entities.py](file://backend/app/models/entities.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [encounter.py](file://backend/app/schemas/encounter.py)
- [patient-care-panel.tsx](file://frontend/src/components/patient-care-panel.tsx)
- [api.ts](file://frontend/src/services/api.ts)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [PATIENT_ENCOUNTER_DATA_MODEL.md](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md)
- [SEQUENCE_DIAGRAM.md](file://docs/architecture/SEQUENCE_DIAGRAM.md)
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
This document describes the comprehensive discharge planning process for emergency department patients as implemented and supported by the system. It covers how a patient encounter progresses to disposition, how discharge summaries are created, how medication reconciliation and follow-up coordination are captured, and how high-risk discharges and social work involvement are handled within the workflow. It also outlines quality measures that support successful transitions of care using the system’s queueing, bed management, audit logging, and alerting capabilities.

## Project Structure
The system models an end-to-end ED visit lifecycle from intake through disposition. The backend defines data models for patients, encounters, vital signs, triage predictions, queue entries, beds, and audit events. The frontend provides interfaces for bed assignment, ESI updates, and completing visits with a disposition. Documentation describes the data model and cross-cutting services such as audit logging and alerts.

```mermaid
graph TB
subgraph "Frontend"
PCP["Patient Care Panel<br/>Disposition UI"]
QT["Queue Targets<br/>Wait-time evaluation"]
end
subgraph "Backend"
SVC["Encounter Service<br/>Business Logic"]
MOD_ENC["Encounter Models<br/>Visit, Vitals, Predictions"]
MOD_ENT["Entities Model<br/>Beds, Queue, Alerts, Audit"]
end
subgraph "Data"
DB["PostgreSQL Schema<br/>ed_visits, vital_signs,<br/>queue_entries, emergency_beds,<br/>audit_events, alerts"]
end
PCP --> SVC
QT --> PCP
SVC --> MOD_ENC
SVC --> MOD_ENT
MOD_ENC --> DB
MOD_ENT --> DB
```

**Diagram sources**
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py:43-145](file://backend/app/models/encounter.py#L43-L145)
- [entities.py:88-274](file://backend/app/models/entities.py#L88-L274)
- [patient-care-panel.tsx:96-115](file://frontend/src/components/patient-care-panel.tsx#L96-L115)
- [queue-targets.ts:1-44](file://frontend/src/lib/queue-targets.ts#L1-L44)

**Section sources**
- [encounter.py:43-145](file://backend/app/models/encounter.py#L43-L145)
- [entities.py:88-274](file://backend/app/models/entities.py#L88-L274)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [patient-care-panel.tsx:96-115](file://frontend/src/components/patient-care-panel.tsx#L96-L115)
- [queue-targets.ts:1-44](file://frontend/src/lib/queue-targets.ts#L1-L44)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:1-61](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L1-L61)

## Core Components
- Encounter lifecycle and status management: The service enforces state transitions and prevents direct completion via generic updates; completion must occur through the disposition flow.
- Disposition capture: The frontend exposes a disposition selection and completes the visit with a chosen outcome (e.g., discharged home, admitted, transferred).
- Bed management: Beds can be assigned and released during the stay; release notes are recorded when beds are freed.
- Queue and wait-time targets: ESI-based target wait times guide prioritization and escalation.
- Audit and alerts: All significant actions are audited; alerts and notifications support high-risk scenarios and capacity issues.

**Section sources**
- [encounter_service.py:162-171](file://backend/app/services/encounter_service.py#L162-L171)
- [patient-care-panel.tsx:96-115](file://frontend/src/components/patient-care-panel.tsx#L96-L115)
- [entities.py:206-229](file://backend/app/models/entities.py#L206-L229)
- [queue-targets.ts:1-44](file://frontend/src/lib/queue-targets.ts#L1-L44)
- [SEQUENCE_DIAGRAM.md:124-136](file://docs/architecture/SEQUENCE_DIAGRAM.md#L124-L136)

## Architecture Overview
The discharge planning architecture integrates clinical data, decision support, and operational workflows:

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant Frontend as "Patient Care Panel"
participant API as "Encounter Service"
participant DB as "Database"
participant Audit as "Audit & Alerts"
Note over Nurse,API : Intake and assessment
Nurse->>API : Create/update encounter + vitals
API->>DB : Persist visit, symptoms, vitals
API-->>Nurse : Encounter with readiness flag
Note over Frontend,API : Disposition workflow
Frontend->>API : Complete visit with disposition
API->>DB : Update visit status and disposition
API->>Audit : Record audit event
API-->>Frontend : Success confirmation
```

**Diagram sources**
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [encounter.py:43-75](file://backend/app/models/encounter.py#L43-L75)
- [entities.py:263-274](file://backend/app/models/entities.py#L263-L274)

## Detailed Component Analysis

### Disposition and Visit Completion
- The frontend allows selecting a disposition and completing the visit. The service blocks direct status changes to completed via general updates, ensuring completion occurs through the designated disposition path.
- Disposition values are presented to users via labels and stored on the encounter/visit record.

```mermaid
flowchart TD
Start(["Open Disposition Screen"]) --> Select["Select Disposition"]
Select --> Confirm{"Confirm Completion?"}
Confirm --> |No| Cancel["Cancel"]
Confirm --> |Yes| Submit["Submit Completion"]
Submit --> Validate["Validate Disposition"]
Validate --> Persist["Persist Visit Status & Disposition"]
Persist --> Audit["Record Audit Event"]
Audit --> Done(["Visit Completed"])
```

**Diagram sources**
- [patient-care-panel.tsx:96-115](file://frontend/src/components/patient-care-panel.tsx#L96-L115)
- [encounter_service.py:162-171](file://backend/app/services/encounter_service.py#L162-L171)
- [encounter.py:43-75](file://backend/app/models/encounter.py#L43-L75)
- [entities.py:88-101](file://backend/app/models/entities.py#L88-L101)

**Section sources**
- [patient-care-panel.tsx:96-115](file://frontend/src/components/patient-care-panel.tsx#L96-L115)
- [encounter_service.py:162-171](file://backend/app/services/encounter_service.py#L162-L171)
- [encounter.py:43-75](file://backend/app/models/encounter.py#L43-L75)
- [entities.py:88-101](file://backend/app/models/entities.py#L88-L101)

### Medication Reconciliation and Clinical History Capture
- Chronic comorbidities are captured at the patient level and updated during encounter updates. While explicit medication lists or allergies are not modeled in the current schema, the design notes indicate future migrations will support coded medications and allergies rather than free text.
- Symptom descriptions and chief complaints are recorded per encounter, supporting clinical context for discharge decisions.

```mermaid
classDiagram
class Patient {
+string patient_code
+string full_name
+int age
+string gender
+string phone
+string chronic_comorbidities
}
class EmergencyVisit {
+string visit_code
+datetime arrival_at
+datetime departed_at
+string status
+string disposition
}
class Symptom {
+string symptom_text
+string severity
+datetime recorded_at
}
Patient "1" -- "many" EmergencyVisit : "has"
EmergencyVisit "1" -- "many" Symptom : "records"
```

**Diagram sources**
- [encounter.py:20-83](file://backend/app/models/encounter.py#L20-L83)

**Section sources**
- [encounter.py:20-83](file://backend/app/models/encounter.py#L20-L83)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:22-34](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L22-L34)

### Patient Education Requirements and Discharge Instructions
- The system supports capturing disposition outcomes and related notes (e.g., bed release notes), which can be used to document key discharge instructions and follow-up plans.
- For robust patient education tracking, consider adding structured fields for education topics, teach-back confirmation, and language preferences in future iterations.

[No sources needed since this section provides general guidance]

### Follow-up Coordination and Referral Scheduling
- The current models do not include dedicated referral scheduling entities. However, disposition and notes can be leveraged to document follow-up plans. Future enhancements could add referral records linked to visits with scheduled dates and provider details.

[No sources needed since this section provides general guidance]

### High-Risk Discharges and Social Work Involvement
- High-risk indicators can be inferred from ESI levels and wait-time breaches. The alerting subsystem and audit logs provide mechanisms to escalate and document interventions.
- Social work involvement can be documented via notes in disposition or bed release notes, and surfaced through alerts if integrated into the notification pipeline.

```mermaid
sequenceDiagram
participant Clinician as "Clinician"
participant System as "Alert Engine"
participant Audit as "Audit Log"
participant Notify as "Notifications"
Clinician->>System : Mark high-risk disposition
System->>Audit : Record action and payload
System->>Notify : Send alert to relevant roles
Notify-->>Clinician : Alert received
```

**Diagram sources**
- [SEQUENCE_DIAGRAM.md:124-136](file://docs/architecture/SEQUENCE_DIAGRAM.md#L124-L136)
- [entities.py:231-274](file://backend/app/models/entities.py#L231-L274)

**Section sources**
- [SEQUENCE_DIAGRAM.md:124-136](file://docs/architecture/SEQUENCE_DIAGRAM.md#L124-L136)
- [entities.py:231-274](file://backend/app/models/entities.py#L231-L274)

### Quality Measures for Successful Transitions of Care
- Wait-time targets by ESI level help ensure timely care and reduce bottlenecks. Breaches trigger risk statuses that can prompt escalation.
- Bed turnover is tracked with assignment states and release notes, enabling measurement of throughput and cleaning cycles.
- Audit events provide traceability for compliance and quality reviews.

```mermaid
flowchart TD
A["ESI Level"] --> B["Target Wait Time"]
B --> C{"Within Target?"}
C --> |Yes| D["On Track"]
C --> |No| E["At Risk / Breached"]
E --> F["Escalation Actions"]
D --> G["Monitor Continuously"]
F --> H["Document Interventions"]
```

**Diagram sources**
- [queue-targets.ts:1-44](file://frontend/src/lib/queue-targets.ts#L1-L44)

**Section sources**
- [queue-targets.ts:1-44](file://frontend/src/lib/queue-targets.ts#L1-L44)
- [entities.py:206-229](file://backend/app/models/entities.py#L206-L229)
- [entities.py:263-274](file://backend/app/models/entities.py#L263-L274)

## Dependency Analysis
The following diagram shows key dependencies among components involved in discharge planning:

```mermaid
graph LR
PCP["Patient Care Panel"] --> API["Encounter Service"]
API --> M_ENC["Encounter Models"]
API --> M_ENT["Entities Model"]
M_ENC --> DB["Database"]
M_ENT --> DB
PCP --> QT["Queue Targets"]
```

**Diagram sources**
- [patient-care-panel.tsx:96-115](file://frontend/src/components/patient-care-panel.tsx#L96-L115)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py:43-145](file://backend/app/models/encounter.py#L43-L145)
- [entities.py:88-274](file://backend/app/models/entities.py#L88-L274)
- [queue-targets.ts:1-44](file://frontend/src/lib/queue-targets.ts#L1-L44)

**Section sources**
- [patient-care-panel.tsx:96-115](file://frontend/src/components/patient-care-panel.tsx#L96-L115)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [encounter.py:43-145](file://backend/app/models/encounter.py#L43-L145)
- [entities.py:88-274](file://backend/app/models/entities.py#L88-L274)
- [queue-targets.ts:1-44](file://frontend/src/lib/queue-targets.ts#L1-L44)

## Performance Considerations
- Use ESI-based wait-time targets to prioritize high-acuity patients and prevent long waits for lower acuity cases.
- Minimize database round-trips by batching updates where possible (e.g., updating vitals and symptoms together).
- Leverage audit logs sparingly for critical events to avoid excessive write overhead.
- Monitor bed turnover metrics to optimize cleaning and availability.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- If a visit cannot be marked completed via general updates, use the disposition flow to finalize the encounter.
- Check audit logs for detailed records of who performed actions and what changed.
- Review alerts and notifications for escalations due to high ESI or capacity constraints.
- Validate vitals completeness to ensure AI readiness and accurate triage predictions.

**Section sources**
- [encounter_service.py:162-171](file://backend/app/services/encounter_service.py#L162-L171)
- [entities.py:263-274](file://backend/app/models/entities.py#L263-L274)
- [PATIENT_ENCOUNTER_DATA_MODEL.md:36-47](file://docs/database/PATIENT_ENCOUNTER_DATA_MODEL.md#L36-L47)

## Conclusion
The system provides a solid foundation for ED discharge planning through structured encounter management, disposition capture, bed operations, queue prioritization, and comprehensive audit and alerting. To fully realize medication reconciliation, patient education documentation, and referral scheduling, future enhancements should introduce dedicated models and workflows while preserving the existing integrity and traceability mechanisms.