# Real-time Integration Tests

<cite>
**Referenced Files in This Document**
- [socket-client.ts](file://frontend/src/lib/realtime/socket-client.ts)
- [useWebSocket.ts](file://frontend/src/lib/hooks/useWebSocket.ts)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [queueStore.ts](file://frontend/src/lib/stores/queueStore.ts)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [bed-store.tsx](file://frontend/src/lib/bed-store.tsx)
- [manager-dashboard/page.tsx](file://frontend/src/app/manager/dashboard/page.tsx)
- [socket-client.test.ts](file://frontend/tests/socket-client.test.ts)
- [realtime-events.test.ts](file://frontend/tests/realtime-events.test.ts)
- [setup.ts](file://frontend/tests/setup.ts)
- [conftest.py](file://backend/tests/conftest.py)
- [emergency.py](file://backend/app/schemas/emergency.py)
- [DATABASE_SCHEMA.md](file://docs/database/DATABASE_SCHEMA.md)
- [SEQUENCE_DIAGRAM.md](file://docs/architecture/SEQUENCE_DIAGRAM.md)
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
This document provides a comprehensive guide to testing real-time features in the Emergency Department application, focusing on WebSocket connections, event broadcasting, and live data synchronization. It covers strategies for multi-user collaboration scenarios, real-time alerts, queue position updates, connection lifecycle management, reconnection logic, error handling, and performance monitoring. It also includes mock strategies for WebSocket servers, event simulation tools, and timing-sensitive tests, with concrete examples such as patient status updates, bed availability changes, and critical alert notifications.

## Project Structure
The real-time integration spans frontend modules that manage a shared WebSocket singleton, React hooks for subscribing to events, UI components that render alerts and indicators, and stores that reflect live state changes. Backend schemas and documentation define the expected event contracts and data models used by real-time flows.

```mermaid
graph TB
subgraph "Frontend"
A["socket-client.ts"]
B["useWebSocket.ts"]
C["realtime-alerts.tsx"]
D["status-indicators.tsx"]
E["queueStore.ts"]
F["wait-time-badge.tsx"]
G["queue-targets.ts"]
H["bed-store.tsx"]
I["manager-dashboard/page.tsx"]
end
subgraph "Backend"
J["emergency.py (schemas)"]
K["DATABASE_SCHEMA.md"]
L["SEQUENCE_DIAGRAM.md"]
end
A --> B
B --> C
B --> D
C --> E
C --> H
F --> G
I --> C
C -.-> J
C -.-> K
C -.-> L
```

**Diagram sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [status-indicators.tsx:1-57](file://frontend/src/components/status-indicators.tsx#L1-L57)
- [queueStore.ts:1-34](file://frontend/src/lib/stores/queueStore.ts#L1-L34)
- [wait-time-badge.tsx:1-44](file://frontend/src/components/wait-time-badge.tsx#L1-L44)
- [queue-targets.ts:40-78](file://frontend/src/lib/queue-targets.ts#L40-L78)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [manager-dashboard/page.tsx:1-118](file://frontend/src/app/manager/dashboard/page.tsx#L1-L118)
- [emergency.py:334-384](file://backend/app/schemas/emergency.py#L334-L384)
- [DATABASE_SCHEMA.md:186-235](file://docs/database/DATABASE_SCHEMA.md#L186-L235)
- [SEQUENCE_DIAGRAM.md:124-136](file://docs/architecture/SEQUENCE_DIAGRAM.md#L124-L136)

**Section sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [status-indicators.tsx:1-57](file://frontend/src/components/status-indicators.tsx#L1-L57)
- [queueStore.ts:1-34](file://frontend/src/lib/stores/queueStore.ts#L1-L34)
- [wait-time-badge.tsx:1-44](file://frontend/src/components/wait-time-badge.tsx#L1-L44)
- [queue-targets.ts:40-78](file://frontend/src/lib/queue-targets.ts#L40-L78)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [manager-dashboard/page.tsx:1-118](file://frontend/src/app/manager/dashboard/page.tsx#L1-L118)
- [emergency.py:334-384](file://backend/app/schemas/emergency.py#L334-L384)
- [DATABASE_SCHEMA.md:186-235](file://docs/database/DATABASE_SCHEMA.md#L186-L235)
- [SEQUENCE_DIAGRAM.md:124-136](file://docs/architecture/SEQUENCE_DIAGRAM.md#L124-L136)

## Core Components
- Shared WebSocket singleton with ref-counting and reconnection configuration.
- React hooks to acquire/release the socket and subscribe to events safely.
- Centralized real-time alert component that displays toast notifications and invalidates caches based on events.
- Status indicator component showing WebSocket connectivity and REST health via polling.
- Queue store and wait time evaluation logic for queue position updates and SLA monitoring.
- Bed store for bed assignment and availability state changes.
- Manager dashboard demonstrating real-time alert counting and live metrics.

Key testing entry points:
- Unit tests for the socket client singleton and connection lifecycle.
- Event contract tests validating classification and description helpers.
- Test setup ensuring clean DOM and isolated test runs.

**Section sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [status-indicators.tsx:1-57](file://frontend/src/components/status-indicators.tsx#L1-L57)
- [queueStore.ts:1-34](file://frontend/src/lib/stores/queueStore.ts#L1-L34)
- [wait-time-badge.tsx:1-44](file://frontend/src/components/wait-time-badge.tsx#L1-L44)
- [queue-targets.ts:40-78](file://frontend/src/lib/queue-targets.ts#L40-L78)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [manager-dashboard/page.tsx:1-118](file://frontend/src/app/manager/dashboard/page.tsx#L1-L118)
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)
- [realtime-events.test.ts:1-85](file://frontend/tests/realtime-events.test.ts#L1-L85)
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)

## Architecture Overview
The real-time architecture centers on a single WebSocket instance managed by a module-level singleton. Components acquire the socket when mounted and release it on unmount. Events are consumed via a hook that attaches and detaches listeners safely. Alerts are centralized to ensure consistent user feedback and cache invalidation.

```mermaid
sequenceDiagram
participant UI as "RealtimeAlerts"
participant Hook as "useRealtimeEvent"
participant WS as "socket-client"
participant Store as "TanStack Query"
UI->>Hook : Subscribe to REALTIME_EVENTS.alertNew
Hook->>WS : socket.on("alert : new", handler)
Note over UI,WS : When backend emits alert : new
WS-->>Hook : payload { visitId, esi, severity }
Hook->>UI : classifyAlert(payload)
UI->>UI : toast.error/warning (dedupe by id)
UI->>Store : invalidateQueries()
```

**Diagram sources**
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [useWebSocket.ts:63-89](file://frontend/src/lib/hooks/useWebSocket.ts#L63-L89)
- [events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)

```mermaid
flowchart TD
Start(["Acquire Socket"]) --> Ensure["ensureSocket()<br/>create or reuse singleton"]
Ensure --> Connected{"instance.connected?"}
Connected -- No --> SetConnecting["setStatus('connecting')"]
SetConnecting --> Connect["instance.connect()"]
Connected -- Yes --> ReturnSock["return socket"]
Connect --> OnConnect{"'connect' event"}
OnConnect --> SetConnected["setStatus('connected')"]
SetConnected --> ReturnSock
ReturnSock --> End(["Ready for events"])
```

**Diagram sources**
- [socket-client.ts:37-63](file://frontend/src/lib/realtime/socket-client.ts#L37-L63)

**Section sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

## Detailed Component Analysis

### WebSocket Singleton and Lifecycle
- The singleton creates one socket per app with configurable reconnection delays and max backoff.
- Connection status transitions: disconnected → connecting → connected; errors revert to disconnected.
- Ref-counting ensures only one disconnect occurs when all consumers release.
- Test coverage validates acquisition, ref-count behavior, status updates, and subscription lifecycle.

```mermaid
classDiagram
class SocketClient {
+acquireSocket() Socket
+releaseSocket() void
+subscribeConnectionStatus(listener) () => void
+getConnectionStatus() ConnectionStatus
+getSocket() Socket|null
+resetSocketForTests() void
}
class ReactHooks {
+useSocket() Socket|null
+useConnectionStatus() ConnectionStatus
+useSocketConnection() void
+useWebSocket() {socket, isConnected}
+useRealtimeEvent(event, handler) void
}
SocketClient <.. ReactHooks : "consumed by"
```

**Diagram sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)

**Section sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)

### Event Contract and Alert Classification
- Event names are centrally defined to match backend contracts.
- Alert payloads are optional and robustly handled; classification determines severity and toast type.
- Prediction-ready events produce concise descriptions including target, ESI, and confidence.

```mermaid
flowchart TD
In(["alert:new payload"]) --> Validate{"Has content?"}
Validate -- No --> Ignore["Return null"]
Validate -- Yes --> Classify{"severity=critical<br/>or ESI<=2?"}
Classify -- Yes --> Critical["Create classified alert<br/>id=alert-{visitId|patientId|title}"]
Classify -- No --> Warning["Create warning alert"]
Critical --> Emit["toast.error with dedupe id"]
Warning --> Emit
Emit --> Invalidate["invalidateQueries()"]
```

**Diagram sources**
- [events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

**Section sources**
- [events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [realtime-events.test.ts:1-85](file://frontend/tests/realtime-events.test.ts#L1-L85)

### Queue Position Updates and Wait Time Evaluation
- Queue store maintains sorted queue by priority score and supports update/remove operations.
- Wait time evaluation computes target minutes per ESI level and determines status: immediate, on_track, at_risk, breached.
- UI badge reflects current wait vs target and highlights breaches.

```mermaid
flowchart TD
QStart(["Queue item updated"]) --> Update["updateQueueItem(item)"]
Update --> Sort["Sort by priority_score desc"]
Sort --> Render["Render queue list"]
WStart(["Wait time check"]) --> Evaluate["evaluateWait(esi, waitMinutes)"]
Evaluate --> Status{"immediate | breached | at_risk | on_track"}
Status --> Badge["Update WaitTimeBadge"]
```

**Diagram sources**
- [queueStore.ts:1-34](file://frontend/src/lib/stores/queueStore.ts#L1-L34)
- [queue-targets.ts:40-78](file://frontend/src/lib/queue-targets.ts#L40-L78)
- [wait-time-badge.tsx:1-44](file://frontend/src/components/wait-time-badge.tsx#L1-L44)

**Section sources**
- [queueStore.ts:1-34](file://frontend/src/lib/stores/queueStore.ts#L1-L34)
- [queue-targets.ts:40-78](file://frontend/src/lib/queue-targets.ts#L40-L78)
- [wait-time-badge.tsx:1-44](file://frontend/src/components/wait-time-badge.tsx#L1-L44)

### Bed Availability Changes and Multi-User Collaboration
- Bed store manages assignments, releases, and patient states with validation and persistence.
- Real-time events can trigger bed updates; manager dashboard demonstrates live counters and metrics.
- Testing should simulate concurrent actions across roles (nurse assigning beds, doctor updating ESI, manager viewing occupancy).

```mermaid
sequenceDiagram
participant Nurse as "Nurse UI"
participant BedStore as "bed-store.tsx"
participant WS as "socket-client"
participant Manager as "Manager Dashboard"
Nurse->>BedStore : assignBed(patientId, bedId)
BedStore-->>Nurse : result { ok, error? }
Note over BedStore : Persist state change
WS-->>Manager : bed : updated
Manager->>Manager : refresh metrics (occupancy rate)
```

**Diagram sources**
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [manager-dashboard/page.tsx:1-118](file://frontend/src/app/manager/dashboard/page.tsx#L1-L118)

**Section sources**
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [manager-dashboard/page.tsx:1-118](file://frontend/src/app/manager/dashboard/page.tsx#L1-L118)

### Connection Status Indicator
- Displays real-time connectivity status and REST API health via polling.
- Useful for verifying that UI degrades gracefully when WebSocket is unavailable.

**Section sources**
- [status-indicators.tsx:1-57](file://frontend/src/components/status-indicators.tsx#L1-L57)

## Dependency Analysis
- Frontend real-time flow depends on:
  - socket-client singleton for connection management.
  - useWebSocket hooks for safe event subscriptions.
  - events contract for consistent event names and payload handling.
  - TanStack Query for cache invalidation triggered by real-time events.
- Backend schemas define alert structures and bed-related entities used in real-time contexts.

```mermaid
graph LR
SC["socket-client.ts"] --> HW["useWebSocket.ts"]
HW --> RA["realtime-alerts.tsx"]
RA --> EV["events.ts"]
RA --> TQ["TanStack Query"]
RA --> QS["queueStore.ts"]
RA --> BS["bed-store.tsx"]
BS --> MD["manager-dashboard/page.tsx"]
EV -.-> BE["backend/app/schemas/emergency.py"]
```

**Diagram sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [queueStore.ts:1-34](file://frontend/src/lib/stores/queueStore.ts#L1-L34)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [manager-dashboard/page.tsx:1-118](file://frontend/src/app/manager/dashboard/page.tsx#L1-L118)
- [emergency.py:334-384](file://backend/app/schemas/emergency.py#L334-L384)

**Section sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [queueStore.ts:1-34](file://frontend/src/lib/stores/queueStore.ts#L1-L34)
- [bed-store.tsx:1-379](file://frontend/src/lib/bed-store.tsx#L1-L379)
- [manager-dashboard/page.tsx:1-118](file://frontend/src/app/manager/dashboard/page.tsx#L1-L118)
- [emergency.py:334-384](file://backend/app/schemas/emergency.py#L334-L384)

## Performance Considerations
- Use the shared socket singleton to avoid multiple connections and reduce overhead.
- Leverage reconnection settings to balance responsiveness and network load.
- Debounce or throttle high-frequency events if needed; currently, events trigger targeted cache invalidations.
- Monitor toast density to prevent UX degradation during bursts of alerts.
- For scalability under concurrent connections:
  - Simulate many consumers acquiring and releasing sockets in tests.
  - Measure memory usage and event listener counts to detect leaks.
  - Validate that ref-counting prevents premature disconnections.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and how to address them:
- Socket not connecting:
  - Verify environment variables for WebSocket URL.
  - Check reconnection settings and network path.
  - Confirm that acquireSocket is called before subscribing to events.
- Toasts not appearing:
  - Ensure RealtimeAlerts is mounted once at root layout.
  - Verify Toaster provider exists in the DOM.
- Cache not refreshing:
  - Confirm event handlers call invalidateQueries with correct keys.
  - Check that event names match backend contracts.
- Memory leaks:
  - Ensure releaseSocket is called on unmount.
  - Validate that event listeners are removed via off.

**Section sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)

## Conclusion
The real-time integration relies on a robust singleton WebSocket layer, safe React hooks, and centralized alert handling. Tests cover connection lifecycle, event contracts, and UI reactions. By extending these patterns, you can confidently test multi-user collaboration, queue updates, bed availability changes, and critical alerts while maintaining performance and reliability.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Testing Strategies and Examples

- WebSocket connection lifecycle:
  - Acquire socket on mount, release on unmount.
  - Assert status transitions: disconnected → connecting → connected.
  - Simulate connect_error and verify fallback to disconnected.

- Event broadcasting and live synchronization:
  - Mock socket.io-client to emit events and assert UI responses.
  - Validate toast creation with deduplication IDs.
  - Confirm cache invalidation triggers for queue and beds.

- Multi-user collaboration:
  - Simulate nurse assigning beds and doctor updating ESI concurrently.
  - Assert manager dashboard metrics update correctly.
  - Use separate test instances to isolate side effects.

- Real-time alerts:
  - Test classification for critical and warning alerts.
  - Verify severity mapping and message composition.
  - Ensure prediction-ready events produce descriptive toasts.

- Queue position updates:
  - Trigger queue:updated events and assert list reordering.
  - Validate wait time evaluation and badge updates.

- Bed availability changes:
  - Emit bed:updated events and confirm occupancy metrics refresh.
  - Test edge cases: invalid bed codes, occupied beds, completed visits.

- Timing-sensitive scenarios:
  - Use timers to simulate delayed events and reconnection attempts.
  - Assert that UI remains stable during transient failures.

- Scalability under concurrent connections:
  - Spin up multiple consumers and measure resource usage.
  - Ensure ref-counting prevents premature disconnects.
  - Validate no duplicate listeners accumulate.

**Section sources**
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)
- [realtime-events.test.ts:1-85](file://frontend/tests/realtime-events.test.ts#L1-L85)
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)
- [conftest.py:1-11](file://backend/tests/conftest.py#L1-L11)
- [DATABASE_SCHEMA.md:186-235](file://docs/database/DATABASE_SCHEMA.md#L186-L235)
- [SEQUENCE_DIAGRAM.md:124-136](file://docs/architecture/SEQUENCE_DIAGRAM.md#L124-L136)