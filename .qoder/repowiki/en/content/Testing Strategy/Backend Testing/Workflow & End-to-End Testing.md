# Workflow & End-to-End Testing

<cite>
**Referenced Files in This Document**
- [test_patient_triage_flow.py](file://backend/tests/test_patient_triage_flow.py)
- [test_encounter_api.py](file://backend/tests/test_encounter_api.py)
- [test_inference_readiness.py](file://backend/tests/test_inference_readiness.py)
- [inference_readiness.py](file://backend/app/validators/inference_readiness.py)
- [encounter_service.py](file://backend/app/services/encounter_service.py)
- [encounters.py](file://backend/app/api/v1/endpoints/encounters.py)
- [conftest.py](file://backend/tests/conftest.py)
- [socket-client.ts](file://frontend/src/lib/realtime/socket-client.ts)
- [useWebSocket.ts](file://frontend/src/lib/hooks/useWebSocket.ts)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [socket-client.test.ts](file://frontend/tests/socket-client.test.ts)
- [realtime-events.test.ts](file://frontend/tests/realtime-events.test.ts)
- [api.ts](file://frontend/src/services/api.ts)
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
This document provides comprehensive workflow testing guidance for complete patient triage processes across the system. It covers end-to-end strategies for multi-step clinical workflows including patient intake, vital signs collection, AI triage prediction readiness validation, and treatment planning. It also details test orchestration across services and databases, inference readiness testing for AI model integration, error recovery and state transitions, data consistency checks, and guidelines for testing asynchronous operations, background tasks, and real-time updates.

## Project Structure
The repository is organized into backend (FastAPI), frontend (Next.js with React), database migrations, tests, and documentation. The testing strategy spans:
- Backend unit and integration tests using FastAPI TestClient and Pytest fixtures
- Frontend unit tests using Vitest and React Testing Library
- Real-time event handling tests via mocked socket connections
- Inference readiness validation tests to ensure safe AI inputs

```mermaid
graph TB
subgraph "Backend"
API["Encounters API<br/>/encounters"]
Service["EncounterService"]
Validator["InferenceReadiness"]
DB["Database"]
end
subgraph "Frontend"
WS["Socket Client Singleton"]
Hooks["useWebSocket Hook"]
UI["Status Indicators"]
end
subgraph "Tests"
BE_Tests["Backend Tests"]
FE_Tests["Frontend Tests"]
end
API --> Service
Service --> DB
Service --> Validator
UI --> Hooks
Hooks --> WS
BE_Tests --> API
FE_Tests --> WS
```

**Diagram sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [status-indicators.tsx:1-57](file://frontend/src/components/status-indicators.tsx#L1-L57)

**Section sources**
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [status-indicators.tsx:1-57](file://frontend/src/components/status-indicators.tsx#L1-L57)

## Core Components
- EncounterService orchestrates transactional business logic for creating and updating emergency encounters, persisting symptoms, vital signs snapshots, and audit logs. It computes readiness flags based on completeness of vital sign snapshots.
- InferenceReadiness validator ensures that assessments submitted for AI inference contain required fields and valid states, guarding against incomplete or invalid data.
- Encounters API exposes endpoints for creating, retrieving, and updating encounters with role-based access control.
- Frontend WebSocket client provides a singleton connection with ref-counting, status tracking, and subscription mechanisms for real-time events.
- Frontend hooks abstract socket lifecycle and event subscriptions for components.
- Status indicators reflect both WebSocket connectivity and backend health via polling.

**Section sources**
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)
- [encounters.py:17-66](file://backend/app/api/v1/endpoints/encounters.py#L17-L66)
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [status-indicators.tsx:1-57](file://frontend/src/components/status-indicators.tsx#L1-L57)

## Architecture Overview
The triage workflow involves multiple steps:
- Patient intake creates an encounter with initial chief complaint and optional symptoms.
- Vital signs are collected and appended as snapshots; completeness determines readiness for inference.
- AI triage prediction readiness is validated before invoking models.
- Treatment planning proceeds after predictions and clinician review.

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant API as "Encounters API"
participant Service as "EncounterService"
participant Validator as "InferenceReadiness"
participant DB as "Database"
participant Frontend as "Frontend Socket"
Nurse->>API : POST /encounters (intake)
API->>Service : create_patient_encounter(data, nurse_id)
Service->>DB : persist patient, visit, symptoms, vitals snapshot
Service->>Validator : evaluate readiness if vitals present
Validator-->>Service : ready flag + reasons
Service->>DB : set is_ready_for_inference
Service-->>API : EncounterResponse
API-->>Nurse : 201 Created
Note over Frontend,DB : Realtime updates via WebSocket when available
```

**Diagram sources**
- [encounters.py:17-30](file://backend/app/api/v1/endpoints/encounters.py#L17-L30)
- [encounter_service.py:78-143](file://backend/app/services/encounter_service.py#L78-L143)
- [inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)
- [socket-client.ts:37-63](file://frontend/src/lib/realtime/socket-client.ts#L37-L63)

## Detailed Component Analysis

### Patient Intake and Visit Creation Workflow
This workflow validates end-to-end creation of patients, visits, and triage assessments through the API. Tests use dependency overrides to isolate repository interactions and assert correct state transitions and data persistence.

```mermaid
flowchart TD
Start(["Start Test"]) --> CreatePatient["POST /api/v1/patients"]
CreatePatient --> AssertPatient["Assert 201 Created<br/>Capture patient_id"]
AssertPatient --> CreateVisit["POST /api/v1/visits"]
CreateVisit --> AssertVisit["Assert 201 Created<br/>Capture visit_id"]
AssertVisit --> SubmitAssessment["POST /api/v1/visits/{visit_id}/triage-assessments"]
SubmitAssessment --> AssertAssessment["Assert 201 Created<br/>Validate assessment_number and visit_id"]
AssertAssessment --> CheckVitals["Verify vital_signs stored correctly"]
CheckVitals --> End(["End Test"])
```

**Diagram sources**
- [test_patient_triage_flow.py:54-123](file://backend/tests/test_patient_triage_flow.py#L54-L123)

**Section sources**
- [test_patient_triage_flow.py:54-123](file://backend/tests/test_patient_triage_flow.py#L54-L123)

### Inference Readiness Validation
The inference readiness validator enforces strict requirements for AI model inputs. Tests cover scenarios where vitals are missing, incomplete, invalid, or restored to valid states, ensuring robust guardrails before model invocation.

```mermaid
flowchart TD
Entry(["evaluate_inference_readiness(assessment)"]) --> CheckChief["Check chief_complaint not blank"]
CheckChief --> LatestVital["Find latest vital_sign by measured_at"]
LatestVital --> HasVitals{"Any vitals?"}
HasVitals --> |No| MarkMissing["Add 'vital_signs_missing' reason"]
HasVitals --> |Yes| ValidateStatus{"validation_status valid?"}
ValidateStatus --> |invalid/incomplete| MarkInvalid["Add 'vital_signs_invalid' or 'vital_signs_incomplete'"]
ValidateStatus --> |valid| CheckFields["Check required vital fields present"]
CheckFields --> MissingFields{"Any missing fields?"}
MissingFields --> |Yes| AddReasons["Add field-specific '_missing' reasons"]
MissingFields --> |No| Ready["ready = True"]
MarkMissing --> ReturnFalse["ready = False"]
MarkInvalid --> ReturnFalse
AddReasons --> ReturnFalse
ReturnFalse --> Exit(["Return InferenceReadiness"])
Ready --> Exit
```

**Diagram sources**
- [inference_readiness.py:35-64](file://backend/app/validators/inference_readiness.py#L35-L64)

**Section sources**
- [test_inference_readiness.py:49-118](file://backend/tests/test_inference_readiness.py#L49-L118)
- [inference_readiness.py:1-65](file://backend/app/validators/inference_readiness.py#L1-L65)

### Encounter Service Transactional Logic
EncounterService manages transactions for creating and updating encounters, appending vital sign snapshots, and computing readiness flags. It includes error handling with rollback and audit logging.

```mermaid
classDiagram
class EncounterService {
+create_patient_encounter(db, data, nurse_id) EmergencyVisit
+get_encounter_by_id(db, encounter_id) EmergencyVisit
+update_encounter(db, encounter_id, data, user_id) EmergencyVisit
-_query() select
-_snapshot_values(data, previous) dict
-_is_complete(vital_sign) bool
}
class AuditLog {
+user_id UUID
+action string
+entity_type string
+entity_id UUID
+payload object
}
class EmergencyVisit {
+id UUID
+patient_id UUID
+chief_complaint string
+status string
+is_ready_for_inference bool
+vital_signs list
+symptoms list
+predictions list
+queue_entry object
}
EncounterService --> EmergencyVisit : "creates/updates"
EncounterService --> AuditLog : "logs changes"
```

**Diagram sources**
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)

**Section sources**
- [encounter_service.py:67-214](file://backend/app/services/encounter_service.py#L67-L214)

### Realtime Updates and WebSocket Testing
The frontend uses a singleton WebSocket client with ref-counting to manage connections efficiently. Tests verify connection lifecycle, status updates, and event subscriptions.

```mermaid
sequenceDiagram
participant Component as "React Component"
participant Hook as "useWebSocket Hook"
participant Client as "Socket Client"
participant Backend as "Backend WS Server"
Component->>Hook : mount
Hook->>Client : acquireSocket()
Client->>Client : ensureSocket()
Client->>Backend : connect()
Backend-->>Client : connect event
Client-->>Hook : status = "connected"
Component->>Hook : subscribe to events
Hook->>Client : socket.on(event, handler)
Backend-->>Client : event payload
Client-->>Hook : invoke handler
Component->>Hook : unmount
Hook->>Client : releaseSocket()
Client->>Backend : disconnect()
```

**Diagram sources**
- [useWebSocket.ts:44-61](file://frontend/src/lib/hooks/useWebSocket.ts#L44-L61)
- [socket-client.ts:37-72](file://frontend/src/lib/realtime/socket-client.ts#L37-L72)

**Section sources**
- [socket-client.test.ts:56-102](file://frontend/tests/socket-client.test.ts#L56-L102)
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)

### Realtime Event Classification and Contract Validation
Frontend tests validate event classification logic and ensure event names match backend contracts.

```mermaid
flowchart TD
Event["Realtime Event Payload"] --> Classify["classifyAlert(payload)"]
Classify --> Critical{"ESI 1-2 or severity=critical?"}
Critical --> |Yes| SetCritical["Set severity='critical'<br/>Generate stable id"]
Critical --> |No| SetWarning["Set severity='warning'"]
SetCritical --> Describe["describePrediction(payload)"]
SetWarning --> Describe
Describe --> Output["Return formatted alert text"]
```

**Diagram sources**
- [realtime-events.test.ts:27-75](file://frontend/tests/realtime-events.test.ts#L27-L75)

**Section sources**
- [realtime-events.test.ts:1-85](file://frontend/tests/realtime-events.test.ts#L1-L85)

## Dependency Analysis
Testing dependencies are managed through:
- Pytest fixtures to clear dependency overrides between tests
- FastAPI TestClient for API endpoint testing
- Vitest mocks for frontend modules like socket.io-client
- Shared service abstractions for repository patterns

```mermaid
graph LR
Conftest["conftest.py<br/>clear_dependency_overrides"] --> APITests["test_encounter_api.py"]
Conftest --> TriageFlow["test_patient_triage_flow.py"]
TriageFlow --> RepoOverride["FakeEmergencyRepository"]
APITests --> RepoOverride
FE_Socket["socket-client.test.ts"] --> MockSocket["vi.mock('socket.io-client')"]
FE_Socket --> SocketClient["socket-client.ts"]
```

**Diagram sources**
- [conftest.py:6-11](file://backend/tests/conftest.py#L6-L11)
- [test_encounter_api.py:54-95](file://backend/tests/test_encounter_api.py#L54-L95)
- [test_patient_triage_flow.py:11-57](file://backend/tests/test_patient_triage_flow.py#L11-L57)
- [socket-client.test.ts:31-45](file://frontend/tests/socket-client.test.ts#L31-L45)

**Section sources**
- [conftest.py:6-11](file://backend/tests/conftest.py#L6-L11)
- [test_encounter_api.py:54-95](file://backend/tests/test_encounter_api.py#L54-L95)
- [test_patient_triage_flow.py:11-57](file://backend/tests/test_patient_triage_flow.py#L11-L57)
- [socket-client.test.ts:31-45](file://frontend/tests/socket-client.test.ts#L31-L45)

## Performance Considerations
- Use dependency injection and repository mocks to avoid database calls in unit tests
- Leverage FastAPI TestClient for efficient API testing without full server startup
- Minimize WebSocket reconnections by using singleton pattern with ref-counting
- Batch vital sign updates to reduce database writes and improve throughput
- Implement pagination for large encounter histories to prevent memory issues

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- **Dependency Override Leakage**: Ensure pytest fixtures clear dependency overrides between tests to prevent cross-test contamination
- **WebSocket Connection Issues**: Verify environment variables for WebSocket URLs and handle connection errors gracefully in UI
- **Incomplete Vital Signs**: Validate all required fields before submitting assessments to avoid inference readiness failures
- **Transaction Rollbacks**: Monitor database exceptions and ensure proper rollback handling in service layer
- **Event Subscription Memory Leaks**: Always unsubscribe from WebSocket events when components unmount

**Section sources**
- [conftest.py:6-11](file://backend/tests/conftest.py#L6-L11)
- [socket-client.ts:103-112](file://frontend/src/lib/realtime/socket-client.ts#L103-L112)
- [inference_readiness.py:42-56](file://backend/app/validators/inference_readiness.py#L42-L56)
- [encounter_service.py:144-150](file://backend/app/services/encounter_service.py#L144-L150)

## Conclusion
This testing strategy provides comprehensive coverage for patient triage workflows, ensuring data integrity, AI inference safety, and reliable real-time updates. By combining backend integration tests, frontend unit tests, and inference readiness validation, the system maintains high reliability across complex clinical processes. The modular approach allows for easy extension and maintenance as workflows evolve.

[No sources needed since this section summarizes without analyzing specific files]