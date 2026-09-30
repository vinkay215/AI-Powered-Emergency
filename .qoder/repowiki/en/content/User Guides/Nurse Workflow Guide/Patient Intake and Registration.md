# Patient Intake and Registration

<cite>
**Referenced Files in This Document**
- [page.tsx](file://frontend/src/app/nurse/patients/new/page.tsx)
- [SymptomsMedicalHistorySection.tsx](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx)
- [patient-intake-form.tsx](file://frontend/src/components/nurse/patient-intake-form.tsx)
- [triage-schema.ts](file://frontend/src/lib/triage-schema.ts)
- [api.ts](file://frontend/src/services/api.ts)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [encounter.py](file://backend/app/schemas/encounter.py)
- [entities.py](file://backend/app/models/entities.py)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [dashboard page.tsx](file://frontend/src/app/nurse/dashboard/page.tsx)
- [triage page.tsx](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx)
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
This document explains the patient intake and registration workflow in the nurse interface, from navigating the nurse dashboard to creating a new encounter, capturing demographic data, chief complaint, symptom description, and medical history via the SymptomsMedicalHistorySection, validating inputs, submitting to the backend, and integrating with the AI triage system for ESI scoring. It includes step-by-step instructions, validation rules, error handling, and how intake data feeds into ESI algorithms.

## Project Structure
The intake flow spans frontend pages and components, a client-side store for local state during intake, and backend endpoints and services that persist encounters and prepare data for AI inference.

```mermaid
graph TB
subgraph "Frontend"
D["Nurse Dashboard"]
NP["New Patient Page"]
Triage["Triage Form"]
SMH["Symptoms & Medical History Section"]
Store["Bed Store (local state)"]
end
subgraph "Backend"
API["Encounters API"]
Svc["Encounter Service"]
DB["PostgreSQL"]
end
D --> NP
NP --> Store
NP --> Triage
Triage --> SMH
Triage --> API
API --> Svc
Svc --> DB
```

**Diagram sources**
- [dashboard page.tsx:11-34](file://frontend/src/app/nurse/dashboard/page.tsx#L11-L34)
- [page.tsx:26-55](file://frontend/src/app/nurse/patients/new/page.tsx#L26-L55)
- [triage page.tsx:31-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L31-L79)
- [SymptomsMedicalHistorySection.tsx:18-41](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx#L18-L41)
- [encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)

**Section sources**
- [dashboard page.tsx:11-34](file://frontend/src/app/nurse/dashboard/page.tsx#L11-L34)
- [page.tsx:26-55](file://frontend/src/app/nurse/patients/new/page.tsx#L26-L55)
- [triage page.tsx:31-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L31-L79)
- [encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)

## Core Components
- New Patient Page: Captures name, age, gender, optional symptoms, sets arrival time, and creates an intake record; then navigates to triage.
- Triage Form: Collects vital signs and chief complaint, validates ranges, and simulates submission to AI triage.
- Symptoms & Medical History Section: Provides structured fields for chief complaint, symptom description, and medical history with accessible error messages.
- Backend Encounters API: Creates and updates emergency encounters, persists patient and symptom data, and tracks readiness for AI inference.
- Encounter Service: Implements business logic for creating encounters, managing vital signs snapshots, and setting inference readiness.
- Bed Store: Local state manager used by the nurse UI to add patients and manage status transitions during intake.

**Section sources**
- [page.tsx:16-55](file://frontend/src/app/nurse/patients/new/page.tsx#L16-L55)
- [triage page.tsx:17-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L17-L79)
- [SymptomsMedicalHistorySection.tsx:8-41](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx#L8-L41)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [bed-store.tsx:102-115](file://frontend/src/lib/bed-store.tsx#L102-L115)

## Architecture Overview
End-to-end flow from nurse dashboard to AI triage integration:

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant Dashboard as "Dashboard"
participant NewPatient as "New Patient Page"
participant Store as "Bed Store"
participant Triage as "Triage Form"
participant API as "Encounters API"
participant Service as "Encounter Service"
participant DB as "Database"
Nurse->>Dashboard : Open nurse dashboard
Dashboard->>NewPatient : Navigate to create new patient
NewPatient->>Store : addPatient({name, age, gender, arrivalTime})
Store-->>NewPatient : {ok, patientId}
NewPatient->>Triage : Redirect to triage with patientId
Triage->>API : POST /encounters (create or update)
API->>Service : create/update encounter
Service->>DB : Persist patient, symptoms, vitals
DB-->>Service : Success
Service-->>API : EncounterResponse
API-->>Triage : Response (status, readiness)
Triage->>Triage : Show success and continue to bed assignment
```

**Diagram sources**
- [dashboard page.tsx:25-34](file://frontend/src/app/nurse/dashboard/page.tsx#L25-L34)
- [page.tsx:31-55](file://frontend/src/app/nurse/patients/new/page.tsx#L31-L55)
- [bed-store.tsx:102-115](file://frontend/src/lib/bed-store.tsx#L102-L115)
- [triage page.tsx:65-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L65-L79)
- [encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)

## Detailed Component Analysis

### Step-by-Step: From Dashboard to Patient Creation
1. Open the nurse dashboard and click “Create New Patient.”
2. Fill required fields:
   - Name (required)
   - Age (non-negative integer)
   - Gender (male/female)
   - Optional symptoms (chief complaint placeholder if empty)
3. Submit to create an intake record; on success, navigate to triage.

Validation rules are enforced via Zod schema on the New Patient Page. Errors display inline beneath each field. On success, a toast confirms creation and redirects to triage.

**Section sources**
- [dashboard page.tsx:25-34](file://frontend/src/app/nurse/dashboard/page.tsx#L25-L34)
- [page.tsx:16-55](file://frontend/src/app/nurse/patients/new/page.tsx#L16-L55)

### Chief Complaint, Symptom Description, and Medical History
The Symptoms & Medical History Section provides:
- Chief Complaint (required)
- Symptom Description (optional)
- Medical History (optional)

It renders accessible labels, placeholders, and error messages using aria attributes and alert roles.

**Section sources**
- [SymptomsMedicalHistorySection.tsx:8-41](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx#L8-L41)
- [SymptomsMedicalHistorySection.tsx:51-101](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx#L51-L101)

### Triage Form and Vital Signs
The Triage form collects:
- Chief complaint (required)
- Heart rate, respiratory rate, SpO2, systolic/diastolic BP, temperature
- Validation enforces clinically reasonable ranges
- Submission shows a success message and proceeds to bed assignment

Note: The current triage page simulates submission; production should call the backend API to persist vitals and trigger inference readiness.

**Section sources**
- [triage page.tsx:17-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L17-L79)

### Backend Encounter Creation and Updates
- Create endpoint accepts encounter data including patient demographics, chief complaint, symptom text, and optional vital signs.
- Service logic:
  - Upserts patient record
  - Creates encounter with status “intake”
  - Appends symptom text
  - Records vital signs snapshot if provided
  - Sets readiness flag based on completeness of vital signs
  - Audits actions

Update endpoint allows adding symptom text, chronic comorbidities, vital signs, and changing status while preserving history.

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [encounter_service.py:162-213](file://backend/app/services/encounter_service.py#L162-L213)

### Data Models and Relationships
Key database entities involved in intake:
- Patients: demographic data
- EdVisits: encounter records with arrival time and status
- TriageAssessments: chief complaint, symptom description, medical history, initial ESI, readiness flag
- VitalSigns: measured vitals linked to assessments
- AiPredictions: model outputs including predicted ESI and confidence
- QueueEntries: priority and waiting metrics

These models support persistence and downstream AI triage workflows.

**Section sources**
- [entities.py:64-118](file://backend/app/models/entities.py#L64-L118)
- [entities.py:120-167](file://backend/app/models/entities.py#L120-L167)
- [entities.py:192-204](file://backend/app/models/entities.py#L192-L204)

### Form Validation Rules
- Frontend schemas enforce:
  - Required fields and minimum lengths
  - Numeric ranges for vitals
  - Enumerated values for gender and mental status
- Backend Pydantic schemas validate:
  - Vital sign ranges and relationships (e.g., diastolic < systolic)
  - Text length constraints for clinical fields
  - Normalization of biological sex values

Errors surface inline in the UI and as HTTP errors when submitted to the backend.

**Section sources**
- [triage-schema.ts:3-22](file://frontend/src/lib/triage-schema.ts#L3-L22)
- [encounter.py:31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [encounter.py:76-124](file://backend/app/schemas/encounter.py#L76-L124)

### Error Handling
- Frontend:
  - Inline validation errors displayed under fields
  - Toast notifications for success and failure
  - Disabled submit button during submission
- Backend:
  - HTTP exceptions for not found and internal server errors
  - Rollback on database errors with user-friendly messages

**Section sources**
- [page.tsx:31-55](file://frontend/src/app/nurse/patients/new/page.tsx#L31-L55)
- [triage page.tsx:65-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L65-L79)
- [encounter_service.py:144-150](file://backend/app/services/encounter_service.py#L144-L150)
- [encounter_service.py:207-213](file://backend/app/services/encounter_service.py#L207-L213)

### Integration with AI Triage System
- Readiness for inference is determined by completeness of vital signs.
- When all required vitals are present, the encounter’s readiness flag is set to true, enabling downstream AI prediction.
- Predictions include predicted ESI level, confidence, and optional explainability features.
- Queue entries track effective ESI and priority scores for scheduling.

Current triage page simulates submission; integrate with backend endpoints to persist vitals and trigger inference readiness.

**Section sources**
- [encounter_service.py:50-64](file://backend/app/services/encounter_service.py#L50-L64)
- [encounter_service.py:122-131](file://backend/app/services/encounter_service.py#L122-L131)
- [encounter.py:152-160](file://backend/app/schemas/encounter.py#L152-L160)
- [entities.py:151-167](file://backend/app/models/entities.py#L151-L167)
- [entities.py:192-204](file://backend/app/models/entities.py#L192-L204)

## Dependency Analysis
Component interactions and data flow:

```mermaid
flowchart TD
A["Nurse Dashboard"] --> B["New Patient Page"]
B --> C["Bed Store"]
B --> D["Triage Form"]
D --> E["Symptoms & Medical History Section"]
D --> F["Encounters API"]
F --> G["Encounter Service"]
G --> H["Database Entities"]
```

**Diagram sources**
- [dashboard page.tsx:25-34](file://frontend/src/app/nurse/dashboard/page.tsx#L25-L34)
- [page.tsx:31-55](file://frontend/src/app/nurse/patients/new/page.tsx#L31-L55)
- [bed-store.tsx:102-115](file://frontend/src/lib/bed-store.tsx#L102-L115)
- [triage page.tsx:65-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L65-L79)
- [encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [entities.py:64-118](file://backend/app/models/entities.py#L64-L118)

**Section sources**
- [dashboard page.tsx:25-34](file://frontend/src/app/nurse/dashboard/page.tsx#L25-L34)
- [page.tsx:31-55](file://frontend/src/app/nurse/patients/new/page.tsx#L31-L55)
- [triage page.tsx:65-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L65-L79)
- [encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [entities.py:64-118](file://backend/app/models/entities.py#L64-L118)

## Performance Considerations
- Prefer batching vital signs updates to minimize round trips.
- Validate inputs early on the client to reduce unnecessary backend calls.
- Use readonly queries for dashboard lists where appropriate to avoid heavy joins.
- Ensure database indexes on frequently queried columns like visit_code and patient_id for fast lookups.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Validation errors: Check field-specific messages and ensure numeric ranges are within allowed limits.
- Submission failures: Verify network connectivity and backend health; inspect toast messages for details.
- Not found errors: Confirm encounter IDs and patient IDs are correct before updating.
- Database errors: Review backend logs for stack traces; check transaction rollbacks and retry operations.

**Section sources**
- [page.tsx:31-55](file://frontend/src/app/nurse/patients/new/page.tsx#L31-L55)
- [triage page.tsx:65-79](file://frontend/src/app/nurse/ed-stays/[stayId]/triage/page.tsx#L65-L79)
- [encounter_service.py:144-150](file://backend/app/services/encounter_service.py#L144-L150)
- [encounter_service.py:207-213](file://backend/app/services/encounter_service.py#L207-L213)

## Conclusion
The nurse intake workflow captures essential demographic and clinical data, validates it rigorously, and prepares encounters for AI-driven ESI scoring. By following the steps outlined here—navigating from the dashboard, completing forms, and understanding validation and error handling—you can reliably create and triage patients. Integrating the triage form with the backend ensures that complete vital signs enable inference readiness and accurate prioritization in the queue.

[No sources needed since this section summarizes without analyzing specific files]