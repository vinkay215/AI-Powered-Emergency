# Real-time Features

<cite>
**Referenced Files in This Document**
- [socket-client.ts](file://frontend/src/lib/realtime/socket-client.ts)
- [useWebSocket.ts](file://frontend/src/lib/hooks/useWebSocket.ts)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [queries.ts](file://frontend/src/services/queries.ts)
- [api.ts](file://frontend/src/services/api.ts)
- [entities.py](file://backend/app/models/entities.py)
- [socket-client.test.ts](file://frontend/tests/socket-client.test.ts)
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
This document explains the real-time communication features built with WebSocket (Socket.IO) for the emergency department application. It covers the client-side socket singleton, reconnection behavior, event broadcasting patterns for patient status updates, queue position changes, and critical alerts. It also documents the real-time alert system used by multiple users, client-side state synchronization with TanStack Query, optimistic update strategies, conflict resolution approaches, message formats, error handling, and guidelines for extending and debugging real-time features.

## Project Structure
The real-time layer is implemented on the frontend using a shared Socket.IO client, React hooks to manage lifecycle and events, and a centralized alert component that reacts to server events and invalidates cached data. The backend exposes domain models for queues and beds that will be updated via REST; when WebSocket support is enabled, the same event names defined on the frontend will be emitted by the backend.

```mermaid
graph TB
subgraph "Frontend"
A["RealtimeAlerts<br/>Component"]
B["useWebSocket Hooks"]
C["socket-client Singleton"]
D["TanStack Query Cache"]
end
subgraph "Backend"
E["REST API<br/>(Queue/Beds/Patients)"]
F["WebSocket Server<br/>(Future)"]
end
A --> B
B --> C
A --> D
C --> |Events: alert:new, ai:prediction_ready,<br/>queue:updated, bed:updated| F
D <- --> E
```

**Diagram sources**
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [useWebSocket.ts:25-89](file://frontend/src/lib/hooks/useWebSocket.ts#L25-L89)
- [socket-client.ts:37-72](file://frontend/src/lib/realtime/socket-client.ts#L37-L72)
- [queries.ts:41-109](file://frontend/src/services/queries.ts#L41-L109)

**Section sources**
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [useWebSocket.ts:25-89](file://frontend/src/lib/hooks/useWebSocket.ts#L25-L89)
- [socket-client.ts:37-72](file://frontend/src/lib/realtime/socket-client.ts#L37-L72)
- [queries.ts:41-109](file://frontend/src/services/queries.ts#L41-L109)

## Core Components
- Socket client singleton: manages a single Socket.IO instance with ref-counting, connection status tracking, and automatic reconnection with exponential backoff.
- React hooks: provide safe access to the socket instance, connection status, and typed event subscription with stable handler references.
- Event contract: defines event names and payload types for alerts, AI prediction readiness, queue updates, and bed updates.
- Alert component: centralizes toast notifications and cache invalidation based on incoming events.
- Query layer: polls REST endpoints as a fallback and invalidates caches upon real-time events.

**Section sources**
- [socket-client.ts:3-112](file://frontend/src/lib/realtime/socket-client.ts#L3-L112)
- [useWebSocket.ts:25-89](file://frontend/src/lib/hooks/useWebSocket.ts#L25-L89)
- [events.ts:8-103](file://frontend/src/lib/realtime/events.ts#L8-L103)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [queries.ts:41-109](file://frontend/src/services/queries.ts#L41-L109)

## Architecture Overview
The frontend maintains one shared Socket.IO connection. Components acquire the socket via hooks; the singleton ensures only one underlying connection exists and handles reconnection automatically. When events arrive, the alert component displays user-facing notifications and triggers TanStack Query cache invalidation so UI reflects the latest server state. Polling remains active as a safety net until WebSocket is fully operational.

```mermaid
sequenceDiagram
participant UI as "RealtimeAlerts"
participant Hook as "useWebSocket"
participant SC as "socket-client"
participant SQ as "TanStack Query"
participant WS as "WebSocket Server"
UI->>Hook : mount and subscribe to events
Hook->>SC : acquireSocket()
SC-->>UI : connection status updates
WS-->>SC : "alert : new", "ai : prediction_ready", "queue : updated", "bed : updated"
SC-->>UI : event payloads
UI->>SQ : invalidateQueries(queue, beds)
UI-->>UI : show toasts (critical/warning/success)
```

**Diagram sources**
- [realtime-alerts.tsx:36-73](file://frontend/src/components/realtime-alerts.tsx#L36-L73)
- [useWebSocket.ts:44-89](file://frontend/src/lib/hooks/useWebSocket.ts#L44-L89)
- [socket-client.ts:54-72](file://frontend/src/lib/realtime/socket-client.ts#L54-L72)
- [queries.ts:102-109](file://frontend/src/services/queries.ts#L102-L109)

## Detailed Component Analysis

### Socket Client Singleton
- Responsibilities:
  - Create and reuse a single Socket.IO instance across the app.
  - Manage connection lifecycle with autoConnect disabled and explicit connect on first consumer.
  - Track connection status and notify subscribers.
  - Provide test utilities to reset module state.
- Reconnection:
  - Enabled with initial delay and maximum delay to avoid thundering herds.
  - Status transitions: connecting → connected or disconnected on errors.
- Concurrency:
  - Ref-counted acquisition/release ensures one physical connection while supporting many consumers.

```mermaid
flowchart TD
Start(["acquireSocket"]) --> Ensure["ensureSocket()<br/>create if null"]
Ensure --> Connected{"instance.connected?"}
Connected -- "No" --> SetConnecting["setStatus('connecting')"]
SetConnecting --> Connect["instance.connect()"]
Connected -- "Yes" --> ReturnS["return instance"]
Connect --> ReturnS
ReturnS --> End(["done"])
```

**Diagram sources**
- [socket-client.ts:37-63](file://frontend/src/lib/realtime/socket-client.ts#L37-L63)

**Section sources**
- [socket-client.ts:3-112](file://frontend/src/lib/realtime/socket-client.ts#L3-L112)

### React Hooks for Real-time
- useSocketConnection: acquires the socket on mount and releases on unmount.
- useSocket: reads the current socket instance via an external store snapshot.
- useConnectionStatus: subscribes to connection status changes.
- useRealtimeEvent: attaches/detaches event listeners safely with stable handler references.

```mermaid
classDiagram
class UseWebSocket {
+useSocketConnection() void
+useSocket() Socket|null
+useConnectionStatus() ConnectionStatus
+useRealtimeEvent(event, handler) void
}
class SocketClient {
+acquireSocket() Socket
+releaseSocket() void
+subscribeConnectionStatus(listener) () => void
+getConnectionStatus() ConnectionStatus
+getSocket() Socket|null
}
UseWebSocket --> SocketClient : "uses"
```

**Diagram sources**
- [useWebSocket.ts:25-89](file://frontend/src/lib/hooks/useWebSocket.ts#L25-L89)
- [socket-client.ts:54-101](file://frontend/src/lib/realtime/socket-client.ts#L54-L101)

**Section sources**
- [useWebSocket.ts:25-89](file://frontend/src/lib/hooks/useWebSocket.ts#L25-L89)

### Event Contract and Classification
- Event names:
  - alert:new
  - ai:prediction_ready
  - queue:updated
  - bed:updated
- Payloads:
  - AlertEventPayload includes visit/patient identifiers, ESI, title/message, severity.
  - PredictionReadyPayload includes stay/visit identifiers, ESI, confidence.
- Classification:
  - Critical alerts are derived from severity or low ESI values.
  - Toast IDs deduplicate repeated alerts for the same case.

```mermaid
flowchart TD
In["AlertEventPayload"] --> HasContent{"Has title/message/ESI/severity?"}
HasContent -- "No" --> Ignore["Ignore event"]
HasContent -- "Yes" --> Classify{"severity == 'critical' or ESI <= 2?"}
Classify -- "Yes" --> Critical["ClassifiedAlert{severity:'critical'}"]
Classify -- "No" --> Warning["ClassifiedAlert{severity:'warning'}"]
Critical --> ToastCritical["toast.error(id, description)"]
Warning --> ToastWarning["toast.warning(id, description)"]
```

**Diagram sources**
- [events.ts:20-86](file://frontend/src/lib/realtime/events.ts#L20-L86)

**Section sources**
- [events.ts:8-103](file://frontend/src/lib/realtime/events.ts#L8-L103)

### Centralized Real-time Alerts
- Listens to all real-time events and:
  - Shows toasts for new alerts and AI prediction readiness.
  - Invalidates relevant TanStack Query caches for queue and beds.
- Ensures a single Toaster instance at the root level.

```mermaid
sequenceDiagram
participant RA as "RealtimeAlerts"
participant UWE as "useRealtimeEvent"
participant SQ as "QueryClient"
RA->>UWE : subscribe to "alert : new"
UWE-->>RA : payload
RA->>RA : classifyAlert(payload)
RA->>RA : toast (critical/warning)
RA->>SQ : invalidateQueries(queue, beds)
RA->>UWE : subscribe to "ai : prediction_ready"
UWE-->>RA : payload
RA->>RA : toast.success(description)
RA->>SQ : invalidateQueries()
RA->>UWE : subscribe to "queue : updated","bed : updated"
UWE-->>RA : events
RA->>SQ : invalidateQueries(queue), invalidateQueries(beds)
```

**Diagram sources**
- [realtime-alerts.tsx:36-73](file://frontend/src/components/realtime-alerts.tsx#L36-L73)
- [useWebSocket.ts:68-89](file://frontend/src/lib/hooks/useWebSocket.ts#L68-L89)
- [queries.ts:102-109](file://frontend/src/services/queries.ts#L102-L109)

**Section sources**
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)

### State Synchronization and Optimistic Updates
- Current approach:
  - Real-time events trigger cache invalidation; UI refreshes via polling-backed queries.
  - No in-memory optimistic writes yet; server state is authoritative after invalidation.
- Recommended pattern for optimistic updates:
  - On user actions (e.g., enqueue visit, assign bed), immediately update local UI state or query cache with expected results.
  - On success, keep optimistic state; on failure, revert to previous state and surface an error.
  - Combine with real-time events to reconcile conflicts (server wins).
- Conflict resolution:
  - Use event payloads to overwrite optimistic values when they diverge from server state.
  - Deduplicate alerts and normalize payloads before applying to UI.

[No sources needed since this section provides general guidance]

### Backend Data Model Context
- Queue entries track visit policy, effective ESI, priority score, waiting time, and lifecycle timestamps.
- Emergency beds track availability and assignment status.
- These models inform what real-time events should broadcast (queue positions, bed assignments).

**Section sources**
- [entities.py:192-214](file://backend/app/models/entities.py#L192-L214)

## Dependency Analysis
The following diagram shows how components depend on each other and on services.

```mermaid
graph LR
Events["events.ts"] --> Alerts["realtime-alerts.tsx"]
Alerts --> Hooks["useWebSocket.ts"]
Hooks --> Socket["socket-client.ts"]
Alerts --> Queries["queries.ts"]
Queries --> API["api.ts"]
API --> Models["entities.py"]
```

**Diagram sources**
- [events.ts:8-103](file://frontend/src/lib/realtime/events.ts#L8-L103)
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [useWebSocket.ts:25-89](file://frontend/src/lib/hooks/useWebSocket.ts#L25-L89)
- [socket-client.ts:37-72](file://frontend/src/lib/realtime/socket-client.ts#L37-L72)
- [queries.ts:41-109](file://frontend/src/services/queries.ts#L41-L109)
- [api.ts:247-303](file://frontend/src/services/api.ts#L247-L303)
- [entities.py:192-214](file://backend/app/models/entities.py#L192-L214)

**Section sources**
- [realtime-alerts.tsx:29-75](file://frontend/src/components/realtime-alerts.tsx#L29-L75)
- [useWebSocket.ts:25-89](file://frontend/src/lib/hooks/useWebSocket.ts#L25-L89)
- [socket-client.ts:37-72](file://frontend/src/lib/realtime/socket-client.ts#L37-L72)
- [queries.ts:41-109](file://frontend/src/services/queries.ts#L41-L109)
- [api.ts:247-303](file://frontend/src/services/api.ts#L247-L303)
- [entities.py:192-214](file://backend/app/models/entities.py#L192-L214)

## Performance Considerations
- Single socket instance: reduces overhead and avoids duplicate connections.
- Reconnection strategy: uses incremental backoff to prevent network storms.
- Event-driven cache invalidation: minimizes unnecessary polling once WebSocket is live.
- Stable handlers: hook implementation keeps handler references stable to avoid redundant subscriptions.
- Recommendations:
  - Debounce rapid queue/bed updates if bursts occur.
  - Limit toast frequency per patient/visit using IDs.
  - Consider coalescing multiple events into batched invalidations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Symptoms:
  - No toasts or stale UI: verify connection status and event subscriptions.
  - Excessive reconnects: check environment variables for WS/API URLs and backend availability.
  - Duplicate alerts: ensure alert IDs are unique per case and deduplicated by toast ID.
- Steps:
  - Inspect connection status via hooks and logs.
  - Confirm event names match between frontend and backend contracts.
  - Use test utilities to reset socket state in tests and isolate issues.
  - Validate payload shapes using TypeScript types and runtime checks.

**Section sources**
- [socket-client.ts:37-72](file://frontend/src/lib/realtime/socket-client.ts#L37-L72)
- [socket-client.test.ts:56-102](file://frontend/tests/socket-client.test.ts#L56-L102)
- [events.ts:20-86](file://frontend/src/lib/realtime/events.ts#L20-L86)

## Conclusion
The real-time layer provides a robust foundation for live updates in the emergency department workflow. It uses a shared Socket.IO connection, typed events, and centralized alert handling to keep the UI consistent with server state. With WebSocket enabled, polling can be reduced, and optimistic updates can further improve responsiveness. Following the guidelines here will help extend functionality safely and maintain performance and reliability.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### WebSocket Message Formats and Event Types
- Event names:
  - alert:new
  - ai:prediction_ready
  - queue:updated
  - bed:updated
- Payloads:
  - AlertEventPayload: optional fields for visit/patient IDs, ESI, title/message, severity.
  - PredictionReadyPayload: optional fields for stay/visit IDs, ESI, confidence.
- Behavior:
  - Critical alerts (severity or ESI ≤ 2) render as high-priority toasts.
  - Queue and bed updates trigger cache invalidation for respective lists.

**Section sources**
- [events.ts:8-103](file://frontend/src/lib/realtime/events.ts#L8-L103)

### Guidelines for Adding New Real-time Features
- Define a new event name and payload type in the event contract.
- Subscribe to the event in the centralized alert component or a dedicated component.
- Invalidate relevant TanStack Query keys to reflect changes.
- Add tests to validate event handling and connection lifecycle.
- If adding optimistic updates, ensure conflict resolution against real-time events.

[No sources needed since this section provides general guidance]

### Debugging Real-time Communication Issues
- Verify environment configuration for WS endpoint path and transports.
- Check connection status transitions and error events.
- Use unit tests to simulate events and assert UI reactions.
- Log event payloads during development to confirm schema compliance.

**Section sources**
- [socket-client.ts:37-72](file://frontend/src/lib/realtime/socket-client.ts#L37-L72)
- [socket-client.test.ts:56-102](file://frontend/tests/socket-client.test.ts#L56-L102)