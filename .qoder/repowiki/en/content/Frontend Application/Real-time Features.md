# Real-time Features

<cite>
**Referenced Files in This Document**
- [socket-client.ts](file://frontend/src/lib/realtime/socket-client.ts)
- [useWebSocket.ts](file://frontend/src/lib/hooks/useWebSocket.ts)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [realtime-alerts.tsx](file://frontend/src/components/realtime-alerts.tsx)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [queries.ts](file://frontend/src/services/queries.ts)
- [query-provider.tsx](file://frontend/src/components/query-provider.tsx)
- [main.py](file://backend/app/main.py)
- [package.json](file://frontend/package.json)
- [socket-client.test.ts](file://frontend/tests/socket-client.test.ts)
- [realtime-events.test.ts](file://frontend/tests/realtime-events.test.ts)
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
This document explains the real-time communication features built with Socket.io and WebSocket in the frontend, and how they integrate with TanStack Query for server state synchronization. It covers:
- A singleton socket client with reconnection logic and connection state management
- An event-driven architecture for live patient updates, queue position changes, and critical alerts
- A centralized real-time alerts system that displays notifications and visual indicators
- State synchronization patterns across multiple clients, conflict handling via REST error codes, and offline fallback using polling
- Integration with TanStack Query for cache invalidation on real-time events
- Guidance for implementing custom real-time events, handling connection errors, and optimizing performance

## Project Structure
The real-time layer is implemented entirely in the frontend. The backend currently exposes a REST API; WebSocket support is prepared but not yet enabled. The frontend uses a single shared Socket.io instance to minimize overhead and coordinate UI updates consistently.

```mermaid
graph TB
subgraph "Frontend"
SC["Socket Client<br/>singleton"]
HOOKS["React Hooks<br/>useWebSocket"]
ALERTS["Realtime Alerts<br/>component"]
STATUS["Status Indicators<br/>pill"]
QP["Query Provider<br/>TanStack Query"]
QUERIES["Query Layer<br/>hooks + keys"]
end
subgraph "Backend"
API["REST API<br/>FastAPI"]
end
SC --> HOOKS
HOOKS --> ALERTS
HOOKS --> STATUS
ALERTS --> QUERIES
QUERIES --> QP
QUERIES --> API
```

**Diagram sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)
- [queries.ts:1-221](file://frontend/src/services/queries.ts#L1-L221)
- [query-provider.tsx:1-31](file://frontend/src/components/query-provider.tsx#L1-L31)
- [main.py:1-64](file://backend/app/main.py#L1-L64)

**Section sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)
- [queries.ts:1-221](file://frontend/src/services/queries.ts#L1-L221)
- [query-provider.tsx:1-31](file://frontend/src/components/query-provider.tsx#L1-L31)
- [main.py:1-64](file://backend/app/main.py#L1-L64)

## Core Components
- Socket client singleton: Creates one shared Socket.io instance with reconnection and status broadcasting. Consumers acquire/release it safely with ref-counting.
- React hooks: Provide stable access to the socket instance, connection status, and a generic event subscription hook.
- Event contract: Centralized event names and payload types for alerts, predictions, queue, and bed updates.
- Realtime alerts component: Listens to events, shows toast notifications, and invalidates relevant TanStack Query caches.
- Status indicators: Visual pills showing WebSocket connectivity and backend API health.
- Query layer: Polls REST endpoints as a fallback and invalidates caches when real-time events arrive.

**Section sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)
- [queries.ts:1-221](file://frontend/src/services/queries.ts#L1-L221)

## Architecture Overview
The system combines a real-time channel (Socket.io) with a robust caching layer (TanStack Query). When the backend enables WebSocket events, the frontend will receive live updates and invalidate only the affected queries. Until then, periodic polling ensures data freshness.

```mermaid
sequenceDiagram
participant C as "Component"
participant U as "useWebSocket"
participant S as "Socket Client"
participant B as "Backend WS"
participant RQ as "RealtimeAlerts"
participant Q as "TanStack Query"
C->>U : mount
U->>S : acquireSocket()
S-->>C : connected/disconnected status
Note over S,B : Reconnect with backoff if backend unavailable
B-->>S : event (alert : new | queue : updated | bed : updated | ai : prediction_ready)
S-->>RQ : event handler
RQ->>Q : invalidateQueries(...)
Q-->>C : fresh data via hooks
```

**Diagram sources**
- [socket-client.ts:37-71](file://frontend/src/lib/realtime/socket-client.ts#L37-L71)
- [useWebSocket.ts:44-89](file://frontend/src/lib/hooks/useWebSocket.ts#L44-L89)
- [realtime-alerts.tsx:36-73](file://frontend/src/components/realtime-alerts.tsx#L36-L73)
- [queries.ts:41-109](file://frontend/src/services/queries.ts#L41-L109)

## Detailed Component Analysis

### Socket Client Singleton
Responsibilities:
- Create a single Socket.io instance with explicit path and transports
- Manage connection lifecycle with autoConnect disabled and manual connect on first consumer
- Implement reconnection with exponential backoff
- Broadcast connection status to subscribers
- Provide safe acquire/release with reference counting to avoid duplicate connections

Key behaviors:
- On first acquire, sets status to connecting and calls connect
- On connect/disconnect/connect_error, updates global status
- Only disconnects when all consumers release

```mermaid
flowchart TD
Start(["acquireSocket"]) --> Ensure["ensureSocket()<br/>create or reuse"]
Ensure --> Connected{"instance.connected?"}
Connected --> |Yes| ReturnSock["return socket"]
Connected --> |No| SetConn["setStatus('connecting')"]
SetConn --> Connect["instance.connect()"]
Connect --> ReturnSock
ReturnSock --> End(["done"])
```

**Diagram sources**
- [socket-client.ts:37-71](file://frontend/src/lib/realtime/socket-client.ts#L37-L71)

**Section sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)

### React Hooks for WebSocket
Responsibilities:
- Expose stable socket snapshot via useSyncExternalStore to avoid unnecessary renders
- Provide connection status subscription
- Encapsulate acquire/release lifecycle in a hook
- Offer a generic event subscription hook that always calls the latest handler without re-subscribing

Usage patterns:
- Use useSocketConnection at app root to keep the socket alive
- Use useRealtimeEvent to subscribe to specific events
- Use useConnectionStatus to render status indicators

**Section sources**
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)

### Event Contract and Classification
Responsibilities:
- Define event names and payload shapes for alerts, AI predictions, queue, and beds
- Classify alerts into severity levels based on ESI or explicit severity
- Generate stable IDs for deduplication of toasts
- Describe prediction payloads for user-friendly messages

Design notes:
- Payloads are intentionally lenient to tolerate missing fields during development
- Critical classification prioritizes explicit severity and low ESI values

**Section sources**
- [events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)

### Realtime Alerts Component
Responsibilities:
- Mount once in the root layout to maintain a single active socket consumer
- Subscribe to real-time events and transform them into user feedback
- Invalidate TanStack Query caches for affected resources

Behavior per event:
- alert:new: show toast (critical vs warning), invalidate all queries
- ai:prediction_ready: show success toast with description, invalidate all queries
- queue:updated: invalidate queue queries
- bed:updated: invalidate bed queries

```mermaid
sequenceDiagram
participant WS as "Socket"
participant RA as "RealtimeAlerts"
participant T as "Toaster"
participant QC as "QueryClient"
WS-->>RA : alert : new(payload)
RA->>RA : classifyAlert(payload)
alt critical
RA->>T : toast.error(title, {id, description})
else warning
RA->>T : toast.warning(title, {id, description})
end
RA->>QC : invalidateQueries()
WS-->>RA : queue : updated
RA->>QC : invalidateQueries({ queryKey : queue })
WS-->>RA : bed : updated
RA->>QC : invalidateQueries({ queryKey : beds })
```

**Diagram sources**
- [realtime-alerts.tsx:36-73](file://frontend/src/components/realtime-alerts.tsx#L36-L73)
- [events.ts:53-86](file://frontend/src/lib/realtime/events.ts#L53-L86)

**Section sources**
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)

### Status Indicators
Responsibilities:
- Display WebSocket connection status pill (connected/connecting/disconnected)
- Display backend API health pill via REST health check polling

Implementation highlights:
- Reads connection status from useConnectionStatus
- Uses TanStack Query to poll backend health endpoint
- Provides tooltips explaining current state

**Section sources**
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)
- [queries.ts:54-70](file://frontend/src/services/queries.ts#L54-L70)

### TanStack Query Integration
Responsibilities:
- Provide typed query hooks for patients, queue, beds, and health
- Configure polling intervals as a fallback while WebSocket is not available
- Invalidate specific query groups on real-time events
- Centralize mutation helpers to invalidate related queries after successful writes

Key design points:
- Stable query keys enable targeted invalidation
- Polling intervals ensure eventual consistency even without real-time events
- Mutations automatically refresh dependent queries

**Section sources**
- [queries.ts:30-109](file://frontend/src/services/queries.ts#L30-L109)
- [queries.ts:112-221](file://frontend/src/services/queries.ts#L112-L221)
- [query-provider.tsx:1-31](file://frontend/src/components/query-provider.tsx#L1-L31)

## Dependency Analysis
```mermaid
graph LR
SC["socket-client.ts"] --> HW["useWebSocket.ts"]
HW --> RA["realtime-alerts.tsx"]
HW --> SI["status-indicators.tsx"]
RA --> EV["events.ts"]
RA --> QT["queries.ts"]
QT --> QP["query-provider.tsx"]
QT --> API["backend main.py"]
```

**Diagram sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [queries.ts:1-221](file://frontend/src/services/queries.ts#L1-L221)
- [query-provider.tsx:1-31](file://frontend/src/components/query-provider.tsx#L1-L31)
- [main.py:1-64](file://backend/app/main.py#L1-L64)

**Section sources**
- [socket-client.ts:1-112](file://frontend/src/lib/realtime/socket-client.ts#L1-L112)
- [useWebSocket.ts:1-89](file://frontend/src/lib/hooks/useWebSocket.ts#L1-L89)
- [realtime-alerts.tsx:1-77](file://frontend/src/components/realtime-alerts.tsx#L1-L77)
- [events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [queries.ts:1-221](file://frontend/src/services/queries.ts#L1-L221)
- [query-provider.tsx:1-31](file://frontend/src/components/query-provider.tsx#L1-L31)
- [main.py:1-64](file://backend/app/main.py#L1-L64)

## Performance Considerations
- Single socket instance: Avoids redundant connections and memory leaks by sharing one Socket.io instance across the app.
- Reconnection backoff: Configured delays prevent thundering herds and reduce server load during outages.
- Targeted cache invalidation: Invalidating only affected query keys minimizes network requests and UI churn.
- Polling fallback: Periodic polling ensures data freshness when WebSocket is unavailable; consider disabling or reducing intervals once WS is fully operational.
- Stable subscriptions: useRealtimeEvent keeps handlers up-to-date without re-subscription, reducing listener churn.
- Toast deduplication: Stable IDs prevent duplicate notifications for repeated events.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- No toasts appear: Ensure the root layout mounts the RealtimeAlerts component so Toaster is present and the socket consumer is active.
- Connection stuck on “connecting”: Verify environment variables for WebSocket URL and that the backend exposes the expected path. Check browser console for transport errors.
- Data not updating: Confirm that real-time events trigger invalidateQueries for the correct query keys. Validate that polling intervals are set appropriately.
- Backend errors: The API returns standard HTTP codes for conflicts and invalid states; handle these in mutations to update UI accordingly.

Operational checks:
- Use the status pills to verify WebSocket and API health.
- Inspect connection status via the connection status hook.
- Review tests for expected behavior of the socket client and event classification.

**Section sources**
- [realtime-alerts.tsx:18-34](file://frontend/src/components/realtime-alerts.tsx#L18-L34)
- [status-indicators.tsx:15-52](file://frontend/src/components/status-indicators.tsx#L15-L52)
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [socket-client.test.ts:56-102](file://frontend/tests/socket-client.test.ts#L56-L102)
- [realtime-events.test.ts:27-83](file://frontend/tests/realtime-events.test.ts#L27-L83)

## Conclusion
The frontend implements a robust real-time layer using a shared Socket.io client, React hooks for clean integration, and TanStack Query for reliable server state synchronization. The design supports live updates for alerts, queue positions, and beds, with graceful fallback to polling until WebSocket is fully enabled. With targeted cache invalidation, stable event contracts, and clear status indicators, the system remains performant and maintainable as real-time capabilities evolve.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Real-time Events Reference
- alert:new: New alert payload; classified into critical or warning; triggers toast and full cache invalidation.
- ai:prediction_ready: AI prediction result; triggers success toast with description and full cache invalidation.
- queue:updated: Queue changed; triggers targeted invalidation of queue queries.
- bed:updated: Bed assignment changed; triggers targeted invalidation of bed queries.

**Section sources**
- [events.ts:8-16](file://frontend/src/lib/realtime/events.ts#L8-L16)
- [realtime-alerts.tsx:36-73](file://frontend/src/components/realtime-alerts.tsx#L36-L73)

### Environment and Dependencies
- WebSocket URL resolution falls back to API URL or default localhost.
- Socket.io client dependency is declared in package configuration.

**Section sources**
- [socket-client.ts:5-8](file://frontend/src/lib/realtime/socket-client.ts#L5-L8)
- [package.json:32](file://frontend/package.json#L32)