# Patient Diagnosis & Treatment Planning

<cite>
**Referenced Files in This Document**
- [encounter.py](file://backend/app/models/encounter.py)
- [entities.py](file://backend/app/models/entities.py)
- [encounter.py (schemas)](file://backend/app/schemas/encounter.py)
- [encounters API endpoints](file://backend/app/api/v1/endpoints/encounters.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [emergency repository](file://backend/app/repositories/emergency.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [002_patient_encounter_api.sql](file://database/migrations/002_patient_encounter_api.sql)
- [Doctor Stay Detail page](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx)
- [Symptoms & Medical History Section](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx)
- [Patient Care Panel](file://frontend/src/components/patient-care-panel.tsx)
- [Frontend types](file://frontend/src/types/index.ts)
- [API client types](file://frontend/src/services/api.ts)
- [Database Schema](file://docs/database/DATABASE_SCHEMA.md)
- [ERD](file://docs/database/ERD.md)
- [UI Flowchart](file://docs/ui/FLOWCHART.md)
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
This document describes the end-to-end diagnosis and treatment planning workflow in the Emergency Department (ED). It explains how clinicians enter chief complaints and symptoms, how AI-assisted triage informs prioritization, how doctors review patient data to confirm or override triage decisions, and how disposition is recorded when a patient leaves the ED. The system currently supports structured intake, vital signs capture, symptom documentation, AI triage prediction with explainability, queue management, bed assignment, and visit completion.

Where standardized coding systems such as ICD-10 or SNOMED CT are not yet implemented in code, this guide outlines recommended integration points for future expansion while remaining grounded in the existing schema and services.

## Project Structure
The ED workflow spans:
- Frontend interfaces for intake, triage review, and disposition
- Backend APIs for encounter creation, updates, and retrieval
- Services enforcing business rules and audit logging
- Repository layer managing complex state transitions (queue, beds, reviews)
- Database schema defining core entities and constraints

```mermaid
graph TB
subgraph "Frontend"
FE_Intake["Intake Form<br/>Chief Complaint + Symptoms"]
FE_Doctor["Doctor Stay Detail<br/>Vitals, ESI, SHAP"]
FE_Care["Patient Care Panel<br/>Bed Assignment + Disposition"]
end
subgraph "Backend API"
API_Encounters["Encounters API<br/>POST / GET / PATCH"]
end
subgraph "Services & Repositories"
Svc_Encounter["EncounterService"]
Repo_Emergency["EmergencyRepository"]
end
subgraph "Database"
DB_Schema["PostgreSQL Tables<br/>patients, emergency_visits,<br/>vital_signs, symptoms,<br/>triage_predictions, queue_entries,<br/>beds, bed_assignments"]
end
FE_Intake --> API_Encounters
FE_Doctor --> API_Encounters
FE_Care --> API_Encounters
API_Encounters --> Svc_Encounter
Svc_Encounter --> Repo_Emergency
Repo_Emergency --> DB_Schema
```

**Diagram sources**
- [encounters API endpoints:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency repository:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [001_initial_ed_schema.sql:27-211](file://database/migrations/001_initial_ed_schema.sql#L27-L211)

**Section sources**
- [encounters API endpoints:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency repository:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [001_initial_ed_schema.sql:27-211](file://database/migrations/001_initial_ed_schema.sql#L27-L211)

## Core Components
- Encounter models and schemas define patients, visits, vital signs, symptoms, predictions, and queue entries.
- Encounter service orchestrates creation and updates, enforces completeness for AI readiness, and records audit events.
- Emergency repository manages advanced workflows including AI predictions, clinical reviews, queue entry creation, and bed assignments.
- Frontend components provide intake forms, doctor review screens, and care coordination panels.

Key capabilities relevant to diagnosis and treatment planning:
- Capture chief complaint and symptoms at intake
- Record vital signs to enable AI triage readiness
- Review AI-predicted ESI with explainability (SHAP)
- Confirm or override ESI via clinical review
- Assign ED beds and manage status transitions
- Complete visits with disposition

**Section sources**
- [encounter.py:20-157](file://backend/app/models/encounter.py#L20-L157)
- [encounter.py (schemas):19-189](file://backend/app/schemas/encounter.py#L19-L189)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency repository:240-419](file://backend/app/repositories/emergency.py#L240-L419)
- [Doctor Stay Detail page:18-210](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L18-L210)
- [Patient Care Panel:15-307](file://frontend/src/components/patient-care-panel.tsx#L15-L307)

## Architecture Overview
The system follows a layered architecture:
- Presentation layer (Next.js pages and components) captures clinical data and presents AI insights
- API layer exposes REST endpoints for encounters with role-based access
- Service layer encapsulates transactional logic and validation
- Repository layer handles complex domain operations and state transitions
- Data layer persists structured ED data with constraints and indexes

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant API as "Encounters API"
participant Svc as "EncounterService"
participant Repo as "EmergencyRepository"
participant DB as "PostgreSQL"
Nurse->>API : POST /encounters (patient, chief_complaint, symptoms, vitals)
API->>Svc : create_patient_encounter(data, nurse_id)
Svc->>DB : Create patient + visit + symptoms + vitals
Svc-->>API : EncounterResponse (is_ready_for_inference)
API-->>Nurse : 201 Created
Note over Svc,DB : AuditLog recorded on create/update
```

**Diagram sources**
- [encounters API endpoints:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)
- [001_initial_ed_schema.sql:27-86](file://database/migrations/001_initial_ed_schema.sql#L27-L86)

**Section sources**
- [encounters API endpoints:17-67](file://backend/app/api/v1/endpoints/encounters.py#L17-L67)
- [encounter_service.py:78-214](file://backend/app/services/encounter_service.py#L78-L214)

## Detailed Component Analysis

### Intake: Chief Complaint and Symptoms
- Frontend form collects chief complaint and symptom description, plus medical history fields.
- Backend schemas validate text length and strip whitespace; vital signs can be partially provided.
- On creation, symptoms are appended to the encounter and vital sign completeness determines AI readiness.

```mermaid
flowchart TD
Start(["Intake Entry"]) --> Validate["Validate chief_complaint<br/>and symptom_text"]
Validate --> Vitals{"Vitals complete?"}
Vitals --> |Yes| MarkReady["Set is_ready_for_inference = true"]
Vitals --> |No| MarkNotReady["Keep is_ready_for_inference = false"]
MarkReady --> Save["Persist encounter + symptoms + vitals"]
MarkNotReady --> Save
Save --> End(["Encounter created"])
```

**Diagram sources**
- [Symptoms & Medical History Section:37-106](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx#L37-L106)
- [encounter.py (schemas):101-124](file://backend/app/schemas/encounter.py#L101-L124)
- [encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)

**Section sources**
- [Symptoms & Medical History Section:37-106](file://frontend/src/components/intake/SymptomsMedicalHistorySection.tsx#L37-L106)
- [encounter.py (schemas):101-124](file://backend/app/schemas/encounter.py#L101-L124)
- [encounter_service.py:78-150](file://backend/app/services/encounter_service.py#L78-L150)

### Doctor Review: Vitals, AI Triage, and Explainability
- Doctor stay detail displays current vitals, AI-predicted ESI, confidence, and SHAP feature contributions.
- Doctors can override ESI with a reason, aligning clinical judgment with AI suggestions.

```mermaid
sequenceDiagram
participant Doc as "Doctor UI"
participant API as "Encounters API"
participant Svc as "EncounterService"
participant Repo as "EmergencyRepository"
participant DB as "PostgreSQL"
Doc->>API : GET /encounters/{id}
API->>Svc : get_encounter_by_id(id)
Svc-->>API : EncounterResponse (vitals, predictions, queue_entry)
API-->>Doc : Encounter details + AI ESI + SHAP
Doc->>Repo : Create clinical review (confirm or override)
Repo->>DB : Persist review + update visit status
Repo-->>Doc : Confirmation result
```

**Diagram sources**
- [Doctor Stay Detail page:43-183](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L43-L183)
- [encounters API endpoints:33-43](file://backend/app/api/v1/endpoints/encounters.py#L33-L43)
- [emergency repository:341-373](file://backend/app/repositories/emergency.py#L341-L373)

**Section sources**
- [Doctor Stay Detail page:43-183](file://frontend/src/app/doctor/ed-stays/[stayId]/page.tsx#L43-L183)
- [emergency repository:341-373](file://backend/app/repositories/emergency.py#L341-L373)

### Bed Assignment and Queue Management
- Beds are modeled per ED zones (Resus, Acute, Observation) with availability states.
- Queue entries compute priority based on effective ESI and waiting time using active policies.
- Bed assignments enforce state transitions and prevent conflicts.

```mermaid
classDiagram
class EmergencyBed {
+uuid id
+string bed_number
+string zone
+string status
}
class BedAssignment {
+uuid assignment_id
+uuid bed_id FK
+uuid visit_id FK
+string status
+datetime assigned_at
+datetime patient_entered_at
+datetime patient_left_at
}
class QueueEntry {
+uuid queue_entry_id
+uuid visit_id FK
+decimal priority_score
+int queue_position
+string status
}
EmergencyBed ||--o{ BedAssignment : "assigned to"
EmergencyVisit ||--o{ QueueEntry : "queued"
```

**Diagram sources**
- [001_initial_ed_schema.sql:124-149](file://database/migrations/001_initial_ed_schema.sql#L124-L149)
- [001_initial_ed_schema.sql:112-120](file://database/migrations/001_initial_ed_schema.sql#L112-L120)
- [emergency repository:464-559](file://backend/app/repositories/emergency.py#L464-L559)
- [emergency repository:375-419](file://backend/app/repositories/emergency.py#L375-L419)

**Section sources**
- [001_initial_ed_schema.sql:112-149](file://database/migrations/001_initial_ed_schema.sql#L112-L149)
- [emergency repository:375-559](file://backend/app/repositories/emergency.py#L375-L559)

### Visit Completion and Disposition
- Disposition options include discharged home, admitted, transferred, left AMA, deceased.
- Completing a visit finalizes the ED stay and releases the bed.

```mermaid
flowchart TD
Select["Select Disposition"] --> Validate{"Valid disposition?"}
Validate --> |Yes| Complete["Complete visit + release bed"]
Validate --> |No| Error["Show error message"]
Complete --> Done(["Visit completed"])
Error --> Select
```

**Diagram sources**
- [Patient Care Panel:96-106](file://frontend/src/components/patient-care-panel.tsx#L96-L106)
- [Frontend types:16-22](file://frontend/src/types/index.ts#L16-L22)
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)

**Section sources**
- [Patient Care Panel:96-106](file://frontend/src/components/patient-care-panel.tsx#L96-L106)
- [Frontend types:16-22](file://frontend/src/types/index.ts#L16-L22)
- [001_initial_ed_schema.sql:37-61](file://database/migrations/001_initial_ed_schema.sql#L37-L61)

### Evidence-Based Protocols and Compliance Notes
- Current implementation focuses on ED triage, queue, and bed management.
- Standardized diagnosis coding (ICD-10, SNOMED CT) and medication orders are not present in the current schema; they can be added as new tables linked to emergency_visits.
- For compliance with ED documentation standards, ensure:
  - Capturing chief complaint, symptoms, and vital signs
  - Recording AI triage predictions and clinical decisions
  - Maintaining audit logs for all critical actions
  - Enforcing valid dispositions and visit statuses

[No sources needed since this section provides general guidance]

## Dependency Analysis
The following diagram shows key dependencies between frontend, backend, and database layers involved in the ED workflow.

```mermaid
graph LR
FE_Intake["Frontend Intake"] --> API_Enc["Encounters API"]
FE_Doctor["Frontend Doctor Review"] --> API_Enc
FE_Care["Frontend Care Panel"] --> API_Enc
API_Enc --> Svc["EncounterService"]
Svc --> Repo["EmergencyRepository"]
Repo --> DB["PostgreSQL"]
```

**Diagram sources**
- [encounters API endpoints:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency repository:66-591](file://backend/app/repositories/emergency.py#L66-L591)

**Section sources**
- [encounters API endpoints:1-67](file://backend/app/api/v1/endpoints/encounters.py#L1-L67)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [emergency repository:66-591](file://backend/app/repositories/emergency.py#L66-L591)

## Performance Considerations
- Use selective loading for encounter details to avoid N+1 queries; the service already uses eager loading for related entities.
- Indexes on visit_id and recorded_at improve performance for vital signs and symptoms retrieval.
- Keep payload sizes reasonable; split large histories into multiple symptom entries if needed.
- Avoid frequent small writes; batch updates where possible in future expansions.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Validation errors on vital signs: Ensure systolic > diastolic and ranges are within bounds.
- AI inference not ready: Provide complete vital signs snapshot to set readiness flag.
- Cannot complete visit: Ensure required disposition is selected; status transitions must follow allowed paths.
- Bed assignment conflicts: Verify bed availability and that the visit does not already have an active assignment.

**Section sources**
- [encounter.py (schemas):31-74](file://backend/app/schemas/encounter.py#L31-L74)
- [encounter_service.py:162-214](file://backend/app/services/encounter_service.py#L162-L214)
- [emergency repository:464-559](file://backend/app/repositories/emergency.py#L464-L559)

## Conclusion
The current ED system provides a robust foundation for intake, triage, and disposition. While standardized diagnosis coding and medication ordering are not yet implemented, the architecture supports future extensions. Clinicians can reliably document chief complaints and symptoms, leverage AI triage with explainability, coordinate beds and queues, and finalize visits with compliant dispositions.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### A. Workflow Diagrams

#### Intake and AI Readiness
```mermaid
flowchart TD
A["Enter chief complaint + symptoms"] --> B["Record vital signs"]
B --> C{"All vitals present?"}
C --> |Yes| D["Mark ready for inference"]
C --> |No| E["Await additional vitals"]
D --> F["AI predicts ESI + SHAP"]
E --> F
```

**Diagram sources**
- [encounter_service.py:26-65](file://backend/app/services/encounter_service.py#L26-L65)
- [encounter.py (schemas):31-74](file://backend/app/schemas/encounter.py#L31-L74)

#### Clinical Review and Override
```mermaid
sequenceDiagram
participant Doc as "Doctor"
participant Repo as "EmergencyRepository"
participant DB as "PostgreSQL"
Doc->>Repo : Create clinical review (decision, final_esi, reason)
Repo->>DB : Insert review + update visit status
Repo-->>Doc : Success or validation error
```

**Diagram sources**
- [emergency repository:341-373](file://backend/app/repositories/emergency.py#L341-L373)

### B. Data Model Highlights

```mermaid
erDiagram
PATIENTS {
uuid id PK
string patient_code UK
string full_name
int age
char gender
string phone
timestamp created_at
}
EMERGENCY_VISITS {
uuid id PK
string visit_code UK
uuid patient_id FK
uuid registered_by FK
text chief_complaint
timestamp arrival_at
timestamp departed_at
string status
string disposition
string transport_mode
boolean is_ready_for_inference
timestamp created_at
timestamp updated_at
}
VITAL_SIGNS {
uuid id PK
uuid visit_id FK
uuid recorded_by FK
smallint heart_rate
smallint respiratory_rate
smallint systolic_bp
smallint diastolic_bp
smallint spo2
decimal temperature
smallint pain_score
timestamp recorded_at
}
SYMPTOMS {
uuid id PK
uuid visit_id FK
text symptom_text
string severity
timestamp recorded_at
}
TRIAGE_PREDICTIONS {
uuid id PK
uuid visit_id FK
smallint predicted_esi
decimal confidence_score
string model_version
jsonb shap_features
timestamp predicted_at
}
QUEUE_ENTRIES {
uuid id PK
uuid visit_id UK FK
decimal priority_score
int queue_position
string status
timestamp enqueued_at
timestamp updated_at
}
BEDS {
uuid id PK
string bed_code UK
string zone
string status
}
BED_ASSIGNMENTS {
uuid id PK
uuid visit_id FK
uuid bed_id FK
uuid assigned_by FK
timestamp assigned_at
timestamp released_at
boolean is_active
}
PATIENTS ||--o{ EMERGENCY_VISITS : "has many"
EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "has many"
EMERGENCY_VISITS ||--o{ SYMPTOMS : "has many"
EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "has many"
EMERGENCY_VISITS ||--o{ QUEUE_ENTRIES : "has one"
BEDS ||--o{ BED_ASSIGNMENTS : "has many"
EMERGENCY_VISITS ||--o{ BED_ASSIGNMENTS : "has many"
```

**Diagram sources**
- [001_initial_ed_schema.sql:27-211](file://database/migrations/001_initial_ed_schema.sql#L27-L211)

### C. Integration Points for Future Enhancements
- Add diagnosis codes (ICD-10, SNOMED CT) to emergency_visits or a separate diagnoses table linked by visit_id.
- Introduce medication orders and procedures linked to visits with safety checks (allergies, interactions).
- Extend schemas to support lab results and imaging references tied to visits.
- Implement evidence-based protocol templates selectable during treatment planning.

[No sources needed since this section provides general guidance]