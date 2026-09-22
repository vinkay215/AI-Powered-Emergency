# Vital Signs Collection

<cite>
**Referenced Files in This Document**
- [VitalSignsSection.tsx](file://frontend/src/components/intake/VitalSignsSection.tsx)
- [intake.ts](file://frontend/src/lib/validations/intake.ts)
- [triage-schema.ts](file://frontend/src/lib/triage-schema.ts)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
- [entities.py](file://backend/app/models/entities.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [test_patient_triage_flow.py](file://backend/tests/test_patient_triage_flow.py)
- [page.tsx (Nurse Triage)](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx)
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
This document explains the end-to-end workflow for collecting patient vital signs in the emergency triage system. It covers how heart rate (HR), respiratory rate (RR), oxygen saturation (SpO2), systolic and diastolic blood pressure (SBP/DBP), temperature, and pain scale are captured, validated, stored, and used to support triage assessment and ESI scoring. It also details real-time feedback for abnormal readings, alerting mechanisms for critical values, and procedures to verify data accuracy.

## Project Structure
The vital signs workflow spans frontend UI components, validation schemas, backend API endpoints and services, database models, and a realtime alerting layer:
- Frontend: A dedicated VitalSignsSection component renders inputs with live warnings; Zod schemas enforce ranges and relationships; a nurse triage page collects additional fields and triggers AI evaluation.
- Backend: FastAPI endpoints accept encounter updates; services normalize and validate vital sign snapshots; Pydantic schemas define strict ranges and consistency rules; SQLAlchemy models persist measurements.
- Database: Tables store vital signs and triage-related entities with constraints ensuring data integrity.
- Realtime: Frontend listens to events (e.g., alerts, prediction ready) and surfaces them as toast notifications, with classification logic for critical ESI values.

```mermaid
graph TB
subgraph "Frontend"
VS["VitalSignsSection.tsx"]
VZ["intake.ts (Zod schema)"]
TS["triage-schema.ts"]
RTA["realtime-alerts.tsx"]
NURSE["Nurse Triage Page"]
end
subgraph "Backend"
API["encounters.py"]
SVC["encounter_service.py"]
SCH["emergency.py (schemas)"]
MOD["entities.py (models)"]
end
subgraph "Database"
DBMIG["001_initial_ed_schema.sql"]
end
subgraph "Realtime"
EVT["events.ts"]
end
VS --> VZ
NURSE --> TS
VS --> API
NURSE --> API
API --> SVC
SVC --> SCH
SVC --> MOD
MOD --> DBMIG
RTA --> EVT
SVC -.-> EVT
```

**Diagram sources**
- [VitalSignsSection.tsx:67-190](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L190)
- [intake.ts:5-40](file://frontend/src/lib/validations/intake.ts#L5-L40)
- [triage-schema.ts:3-22](file://frontend/src/lib/triage-schema.ts#L3-L22)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:26-47](file://backend/app/services/encounter_service.py#L26-L47)
- [emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [entities.py:120-133](file://backend/app/models/entities.py#L120-L133)
- [001_initial_ed_schema.sql:67-79](file://database/migrations/001_initial_ed_schema.sql#L67-L79)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [realtime-alerts.tsx:36-65](file://frontend/src/components/realtime-alerts.tsx#L36-L65)

**Section sources**
- [VitalSignsSection.tsx:67-190](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L190)
- [intake.ts:5-40](file://frontend/src/lib/validations/intake.ts#L5-L40)
- [triage-schema.ts:3-22](file://frontend/src/lib/triage-schema.ts#L3-L22)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:26-47](file://backend/app/services/encounter_service.py#L26-L47)
- [emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [entities.py:120-133](file://backend/app/models/entities.py#L120-L133)
- [001_initial_ed_schema.sql:67-79](file://database/migrations/001_initial_ed_schema.sql#L67-L79)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [realtime-alerts.tsx:36-65](file://frontend/src/components/realtime-alerts.tsx#L36-L65)

## Core Components
- VitalSignsSection: Renders input fields for HR, RR, SpO2, SBP/DBP, temperature, and pain scale. Provides immediate visual warnings when values fall outside safe thresholds and highlights critical values with distinct styling.
- Validation Schemas:
  - intake.ts defines required numeric ranges and cross-field checks (e.g., DBP < SBP).
  - triage-schema.ts provides broader ranges for optional intake fields used elsewhere in the app.
- Backend Schemas and Models:
  - Pydantic schemas enforce strict bounds and BP ordering on creation payloads.
  - SQLAlchemy model maps persisted columns for vital signs with appropriate types and defaults.
- Realtime Alerts:
  - Frontend subscribes to alert events and classifies severity based on ESI or explicit severity flags, showing persistent toasts and invalidating queries.

**Section sources**
- [VitalSignsSection.tsx:72-105](file://frontend/src/components/intake/VitalSignsSection.tsx#L72-L105)
- [intake.ts:5-40](file://frontend/src/lib/validations/intake.ts#L5-L40)
- [triage-schema.ts:3-22](file://frontend/src/lib/triage-schema.ts#L3-L22)
- [emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [entities.py:120-133](file://backend/app/models/entities.py#L120-L133)
- [realtime-alerts.tsx:36-65](file://frontend/src/components/realtime-alerts.tsx#L36-L65)
- [events.ts:44-86](file://frontend/src/lib/realtime/events.ts#L44-L86)

## Architecture Overview
The vital signs flow integrates user input, validation, persistence, and realtime feedback:

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant VS as "VitalSignsSection"
participant API as "Encounters API"
participant SVC as "Encounter Service"
participant SCH as "Schemas"
participant DB as "Database"
participant RT as "Realtime Alerts"
Nurse->>VS : Enter HR, RR, SpO2, SBP/DBP, Temp, Pain
VS->>VS : Validate ranges + warnings (client-side)
Nurse->>API : PATCH/PUT /encounters/{id} with vital_signs
API->>SVC : update_encounter(data, user_id)
SVC->>SCH : Validate payload (ranges, BP order)
SCH-->>SVC : Validated snapshot
SVC->>DB : Persist vital signs snapshot
SVC-->>RT : Emit alert if critical (ESI or severity)
RT-->>Nurse : Toast notification (critical/warning)
```

**Diagram sources**
- [VitalSignsSection.tsx:67-190](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L190)
- [encounters.py:46-66](file://backend/app/api/v1/endpoints/encounters.py#L46-L66)
- [encounter_service.py:26-47](file://backend/app/services/encounter_service.py#L26-L47)
- [emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [entities.py:120-133](file://backend/app/models/entities.py#L120-L133)
- [realtime-alerts.tsx:36-65](file://frontend/src/components/realtime-alerts.tsx#L36-L65)
- [events.ts:44-86](file://frontend/src/lib/realtime/events.ts#L44-L86)

## Detailed Component Analysis

### VitalSignsSection Component
- Inputs: HR (bpm), RR (breaths/min), SpO2 (%), SBP/DBP (mmHg), Temperature (°C), Pain Scale (0–10).
- Real-time Warnings:
  - SBP outside safe range triggers warning; DBP > threshold triggers warning; HR outside safe range triggers warning; RR outside safe range triggers warning; SpO2 below threshold triggers danger-level warning; Temperature outside safe range triggers warning; Pain >= 7 triggers warning.
- Visual Feedback:
  - Error states highlight borders and ring styles.
  - Critical warnings apply a red-themed style to draw attention immediately.
- Accessibility:
  - Uses aria-invalid and aria-describedby to associate errors/warnings with inputs.

```mermaid
flowchart TD
Start(["User enters vital sign"]) --> CheckRange["Check against safe ranges"]
CheckRange --> |Within range| NoWarn["No warning"]
CheckRange --> |Out of range| Warn["Show warning/alert"]
Warn --> Style["Apply critical styling"]
NoWarn --> End(["Ready to submit"])
Style --> End
```

**Diagram sources**
- [VitalSignsSection.tsx:72-105](file://frontend/src/components/intake/VitalSignsSection.tsx#L72-L105)
- [VitalSignsSection.tsx:119-187](file://frontend/src/components/intake/VitalSignsSection.tsx#L119-L187)

**Section sources**
- [VitalSignsSection.tsx:72-105](file://frontend/src/components/intake/VitalSignsSection.tsx#L72-L105)
- [VitalSignsSection.tsx:119-187](file://frontend/src/components/intake/VitalSignsSection.tsx#L119-L187)

### Input Validation and Unit Handling
- Client-side validation (Zod):
  - Enforces required fields and numeric ranges for each vital sign.
  - Cross-field rule ensures DBP < SBP.
- Backend validation (Pydantic):
  - Re-enforces ranges and BP ordering on create/update payloads.
  - Includes a completeness check helper to determine if a snapshot is suitable for inference.
- Units:
  - Frontend displays units (bpm, breaths/min, %, mmHg, °C).
  - Backend stores standardized units (e.g., temperature in Celsius, HR in bpm).
  - No unit conversion is implemented in the analyzed code; values are expected in standard units at entry.

**Section sources**
- [intake.ts:5-40](file://frontend/src/lib/validations/intake.ts#L5-L40)
- [emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [entities.py:120-133](file://backend/app/models/entities.py#L120-L133)

### Data Persistence and Integrity
- Database schema:
  - vital_signs table stores measured_at, HR, RR, SBP, DBP, SpO2, temperature, pain_score, recorded_by, and timestamps.
  - Constraints ensure valid ranges and relationships where applicable.
- Model mapping:
  - SQLAlchemy model maps fields to typed columns with precision for decimals and integer limits.
- Tests demonstrate creating assessments with vital signs arrays and asserting persistence.

**Section sources**
- [001_initial_ed_schema.sql:67-79](file://database/migrations/001_initial_ed_schema.sql#L67-L79)
- [entities.py:120-133](file://backend/app/models/entities.py#L120-L133)
- [test_patient_triage_flow.py:93-122](file://backend/tests/test_patient_triage_flow.py#L93-L122)

### Integration with Triage Assessment and ESI Scoring
- Triage page collects chief complaint and vitals, then simulates submission that triggers AI processing and ESI evaluation.
- Realtime events classify alerts by ESI:
  - ESI 1–2 considered critical; displayed with error-style toasts.
  - Other severities shown as warnings.
- The realtime event contract supports visit/patient identifiers, ESI, title/message, and severity.

```mermaid
sequenceDiagram
participant Nurse as "Nurse Triage Page"
participant API as "Encounters API"
participant SVC as "Encounter Service"
participant RT as "Realtime Alerts"
Nurse->>API : Submit triage with vitals
API->>SVC : Process assessment
SVC-->>RT : Emit alert : new with ESI/severity
RT-->>Nurse : Show toast (critical if ESI ≤ 2)
```

**Diagram sources**
- [page.tsx (Nurse Triage):65-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L65-L79)
- [events.ts:44-86](file://frontend/src/lib/realtime/events.ts#L44-L86)
- [realtime-alerts.tsx:36-65](file://frontend/src/components/realtime-alerts.tsx#L36-L65)

**Section sources**
- [page.tsx (Nurse Triage):18-26](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L18-L26)
- [page.tsx (Nurse Triage):65-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L65-L79)
- [events.ts:44-86](file://frontend/src/lib/realtime/events.ts#L44-L86)
- [realtime-alerts.tsx:36-65](file://frontend/src/components/realtime-alerts.tsx#L36-L65)

### Critical Values, Alerting, and Data Accuracy
- Critical value detection:
  - Frontend warns on out-of-range vitals and highlights dangerous SpO2 levels.
  - Backend schemas enforce hard bounds and BP ordering.
- Alerting:
  - Realtime alerts classify severity based on ESI or explicit severity flags and show persistent toasts.
- Data accuracy verification:
  - Use client-side range constraints and cross-field checks before submission.
  - Rely on backend validation to reject inconsistent or out-of-range data.
  - Store source and recorded_by metadata to trace provenance.
  - For device integrations, set source appropriately and ensure validation_status reflects confidence.

**Section sources**
- [VitalSignsSection.tsx:72-105](file://frontend/src/components/intake/VitalSignsSection.tsx#L72-L105)
- [intake.ts:5-40](file://frontend/src/lib/validations/intake.ts#L5-L40)
- [emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [realtime-alerts.tsx:36-65](file://frontend/src/components/realtime-alerts.tsx#L36-L65)
- [events.ts:44-86](file://frontend/src/lib/realtime/events.ts#L44-L86)

## Dependency Analysis
Key dependencies and their roles:
- Frontend UI depends on validation schemas to provide immediate feedback.
- Backend API depends on service logic and schemas to validate and transform inputs.
- Service normalizes values and determines readiness for inference.
- Database enforces structural constraints and stores measurement history.
- Realtime layer decouples alert presentation from data flow, using event contracts.

```mermaid
graph LR
VS["VitalSignsSection.tsx"] --> INT["intake.ts"]
VS --> API["encounters.py"]
API --> SVC["encounter_service.py"]
SVC --> SCH["emergency.py"]
SVC --> MOD["entities.py"]
MOD --> DB["001_initial_ed_schema.sql"]
SVC -.-> EVT["events.ts"]
RTA["realtime-alerts.tsx"] --> EVT
```

**Diagram sources**
- [VitalSignsSection.tsx:67-190](file://frontend/src/components/intake/VitalSignsSection.tsx#L67-L190)
- [intake.ts:5-40](file://frontend/src/lib/validations/intake.ts#L5-L40)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:26-47](file://backend/app/services/encounter_service.py#L26-L47)
- [emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [entities.py:120-133](file://backend/app/models/entities.py#L120-L133)
- [001_initial_ed_schema.sql:67-79](file://database/migrations/001_initial_ed_schema.sql#L67-L79)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [realtime-alerts.tsx:36-65](file://frontend/src/components/realtime-alerts.tsx#L36-L65)

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:26-47](file://backend/app/services/encounter_service.py#L26-L47)
- [emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [entities.py:120-133](file://backend/app/models/entities.py#L120-L133)
- [001_initial_ed_schema.sql:67-79](file://database/migrations/001_initial_ed_schema.sql#L67-L79)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [realtime-alerts.tsx:36-65](file://frontend/src/components/realtime-alerts.tsx#L36-L65)

## Performance Considerations
- Client-side validation reduces unnecessary network calls and improves responsiveness.
- Realtime alerts use deduplication IDs to prevent repeated toasts for the same event.
- Backend schemas enforce minimal validation overhead while ensuring data integrity.
- Storing only necessary fields per snapshot avoids excessive storage and simplifies inference readiness checks.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Invalid BP ordering:
  - Ensure DBP is less than SBP; both client and backend will reject invalid pairs.
- Out-of-range values:
  - Adjust inputs to meet defined ranges; frontend shows immediate errors and warnings.
- Missing required fields:
  - Complete all required vital signs to enable inference and avoid incomplete snapshots.
- Realtime alerts not appearing:
  - Verify socket connection and event subscription; ensure payload includes sufficient content (title/message/ESI/severity).
- Data accuracy issues:
  - Confirm source and recorded_by are set correctly; review validation_status for outliers or invalid entries.

**Section sources**
- [intake.ts:5-40](file://frontend/src/lib/validations/intake.ts#L5-L40)
- [emergency.py:141-171](file://backend/app/schemas/emergency.py#L141-L171)
- [events.ts:44-86](file://frontend/src/lib/realtime/events.ts#L44-L86)
- [realtime-alerts.tsx:36-65](file://frontend/src/components/realtime-alerts.tsx#L36-L65)

## Conclusion
The vital signs collection workflow combines robust client-side validation, strict backend enforcement, reliable persistence, and proactive realtime alerting. The VitalSignsSection component provides immediate feedback for abnormal readings, while backend schemas and database constraints ensure data integrity. Realtime alerts integrate with ESI scoring to surface critical cases promptly. Following the recommended practices—accurate unit usage, complete field entry, and leveraging validation and alerts—supports safe and effective triage workflows.

[No sources needed since this section summarizes without analyzing specific files]