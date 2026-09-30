# Integration Testing

<cite>
**Referenced Files in This Document**
- [frontend/tests/socket-client.test.ts](file://frontend/tests/socket-client.test.ts)
- [frontend/tests/realtime-events.test.ts](file://frontend/tests/realtime-events.test.ts)
- [frontend/tests/queue-targets.test.ts](file://frontend/tests/queue-targets.test.ts)
- [frontend/tests/wait-time-badge.test.tsx](file://frontend/tests/wait-time-badge.test.tsx)
- [frontend/src/lib/realtime/socket-client.ts](file://frontend/src/lib/realtime/socket-client.ts)
- [frontend/src/lib/realtime/events.ts](file://frontend/src/lib/realtime/events.ts)
- [frontend/src/services/api-client.ts](file://frontend/src/services/api-client.ts)
- [frontend/src/components/auth-provider.tsx](file://frontend/src/components/auth-provider.tsx)
- [frontend/src/stores/useAuthStore.ts](file://frontend/src/stores/useAuthStore.ts)
- [frontend/src/lib/auth.ts](file://frontend/src/lib/auth.ts)
- [frontend/src/lib/queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [frontend/src/lib/mock-data.ts](file://frontend/src/lib/mock-data.ts)
- [frontend/tests/setup.ts](file://frontend/tests/setup.ts)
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
This document provides integration testing guidance for frontend services and client-side integrations in the Emergency Department application. It focuses on:
- WebSocket connections and real-time event handling
- API client interactions and authentication flows
- Queue management logic and data synchronization across components
- Mocking strategies for backend APIs, database connections, and external services
- Utilities for simulating network requests, asynchronous operations, and verifying state updates

The goal is to help teams write reliable tests that validate end-to-end behaviors such as socket lifecycle, alert classification, queue wait evaluation, and role-based access control.

## Project Structure
The frontend integrates with a Next.js app using:
- A shared WebSocket singleton for real-time features
- An API client wrapper that handles auth and redirects on 401/403
- Authentication context and store for session and role-based access
- Real-time event contracts and utilities for alerts and predictions
- Queue target rules and UI badges for wait time visualization
- Vitest-based tests with React Testing Library for component and utility validation

```mermaid
graph TB
subgraph "Frontend"
APIClient["API Client"]
AuthProvider["Auth Provider"]
AuthStore["Auth Store (Zustand)"]
SocketClient["WebSocket Singleton"]
Events["Realtime Events Utils"]
QueueTargets["Queue Targets Logic"]
WaitBadge["Wait Time Badge (UI)"]
end
subgraph "Backend"
API["REST API (/api/*)"]
WS["WebSocket Server"]
end
APIClient --> API
AuthProvider --> API
SocketClient --> WS
Events --> SocketClient
QueueTargets --> WaitBadge
```

**Diagram sources**
- [frontend/src/services/api-client.ts:1-18](file://frontend/src/services/api-client.ts#L1-L18)
- [frontend/src/components/auth-provider.tsx:1-114](file://frontend/src/components/auth-provider.tsx#L1-L114)
- [frontend/src/stores/useAuthStore.ts:1-48](file://frontend/src/stores/useAuthStore.ts#L1-L48)
- [frontend/src/lib/realtime/socket-client.ts:1-113](file://frontend/src/lib/realtime/socket-client.ts#L1-L113)
- [frontend/src/lib/realtime/events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [frontend/src/lib/queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)
- [frontend/tests/wait-time-badge.test.tsx:1-26](file://frontend/tests/wait-time-badge.test.tsx#L1-L26)

**Section sources**
- [frontend/src/services/api-client.ts:1-18](file://frontend/src/services/api-client.ts#L1-L18)
- [frontend/src/components/auth-provider.tsx:1-114](file://frontend/src/components/auth-provider.tsx#L1-L114)
- [frontend/src/stores/useAuthStore.ts:1-48](file://frontend/src/stores/useAuthStore.ts#L1-L48)
- [frontend/src/lib/realtime/socket-client.ts:1-113](file://frontend/src/lib/realtime/socket-client.ts#L1-L113)
- [frontend/src/lib/realtime/events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [frontend/src/lib/queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)
- [frontend/tests/wait-time-badge.test.tsx:1-26](file://frontend/tests/wait-time-badge.test.tsx#L1-L26)

## Core Components
- WebSocket singleton: Provides a single socket instance with ref-counting, connection status tracking, and subscription mechanisms.
- Realtime events: Defines event names and utilities to classify alerts and describe AI prediction readiness.
- API client: Wraps fetch calls, sets content type, handles 401/403 by clearing auth and redirecting to login.
- Authentication provider and store: Manages user session, persists auth state, and exposes role checks.
- Queue targets: Encodes ESI-based wait targets and evaluates current wait status.
- UI badge: Renders wait status text based on queue evaluation.

Testing strategy highlights:
- Use Vitest mocks to simulate socket.io behavior and emit events.
- Validate event contract constants and classification logic.
- Assert queue evaluation outcomes and UI rendering.
- Mock network responses and verify auth flow side effects.

**Section sources**
- [frontend/src/lib/realtime/socket-client.ts:1-113](file://frontend/src/lib/realtime/socket-client.ts#L1-L113)
- [frontend/src/lib/realtime/events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [frontend/src/services/api-client.ts:1-18](file://frontend/src/services/api-client.ts#L1-L18)
- [frontend/src/components/auth-provider.tsx:1-114](file://frontend/src/components/auth-provider.tsx#L1-L114)
- [frontend/src/stores/useAuthStore.ts:1-48](file://frontend/src/stores/useAuthStore.ts#L1-L48)
- [frontend/src/lib/queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)
- [frontend/tests/wait-time-badge.test.tsx:1-26](file://frontend/tests/wait-time-badge.test.tsx#L1-L26)

## Architecture Overview
The integration architecture centers around three layers:
- Presentation layer: Components like WaitTimeBadge render state derived from business logic.
- Business logic layer: Queue targets evaluate wait times; realtime events classify alerts.
- Integration layer: API client communicates with REST endpoints; WebSocket singleton manages real-time channels.

```mermaid
sequenceDiagram
participant UI as "Components"
participant Auth as "AuthProvider"
participant Store as "AuthStore"
participant API as "API Client"
participant WS as "Socket Client"
participant BE_API as "Backend REST"
participant BE_WS as "Backend WS"
UI->>Auth : "login(identifier, password)"
Auth->>BE_API : "POST /api/auth/login"
BE_API-->>Auth : "{ user }"
Auth->>Store : "setAuth(user)"
Auth->>UI : "navigate to role-based dashboard"
UI->>WS : "acquireSocket()"
WS->>BE_WS : "connect()"
BE_WS-->>WS : "connect event"
WS-->>UI : "status = connected"
BE_WS-->>WS : "alert : new payload"
WS-->>UI : "classifyAlert(payload)"
UI->>UI : "render toast/alert"
```

**Diagram sources**
- [frontend/src/components/auth-provider.tsx:64-99](file://frontend/src/components/auth-provider.tsx#L64-L99)
- [frontend/src/stores/useAuthStore.ts:19-47](file://frontend/src/stores/useAuthStore.ts#L19-L47)
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [frontend/src/lib/realtime/socket-client.ts:37-63](file://frontend/src/lib/realtime/socket-client.ts#L37-L63)
- [frontend/src/lib/realtime/events.ts:53-86](file://frontend/src/lib/realtime/events.ts#L53-L86)

## Detailed Component Analysis

### WebSocket Connection and Real-Time Event Handling
- The socket singleton uses ref-counting to ensure only one active connection while multiple consumers can safely acquire/release sockets.
- Connection status transitions are tracked and subscribers are notified.
- Tests mock socket.io-client to assert connect/disconnect behavior, ref-counting semantics, and event emission.

```mermaid
flowchart TD
Start(["Test Start"]) --> Acquire["acquireSocket()"]
Acquire --> Ensure{"Socket exists?"}
Ensure --> |No| Create["io(WS_URL)<br/>setup listeners"]
Ensure --> |Yes| ConnectCheck{"connected?"}
Create --> ConnectCheck
ConnectCheck --> |No| Connect["instance.connect()"]
ConnectCheck --> |Yes| ReturnSock["return socket"]
Connect --> ReturnSock
ReturnSock --> Emit["emit('connect')"]
Emit --> Status["setStatus('connected')"]
Status --> Notify["notify subscribers"]
Notify --> Release["releaseSocket()"]
Release --> DecRef{"refCount > 0?"}
DecRef --> |Yes| End(["End"])
DecRef --> |No| Disconnect["socket.disconnect()<br/>setStatus('disconnected')"]
Disconnect --> End
```

**Diagram sources**
- [frontend/src/lib/realtime/socket-client.ts:37-72](file://frontend/src/lib/realtime/socket-client.ts#L37-L72)
- [frontend/tests/socket-client.test.ts:56-101](file://frontend/tests/socket-client.test.ts#L56-L101)

**Section sources**
- [frontend/src/lib/realtime/socket-client.ts:1-113](file://frontend/src/lib/realtime/socket-client.ts#L1-L113)
- [frontend/tests/socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)

### Real-Time Event Contracts and Alert Classification
- Event names are centralized to keep frontend and backend contracts aligned.
- Alert classification determines severity and stable IDs for deduplication.
- Prediction description formats concise messages combining stay/visit identifiers, ESI, and confidence.

```mermaid
flowchart TD
In(["Alert payload"]) --> HasContent{"Has title/message/esi/severity?"}
HasContent --> |No| NullOut["Return null"]
HasContent --> |Yes| BuildId["Build stable id<br/>alert-{visitId|patientId|title|unknown}"]
BuildId --> Critical{"severity === 'critical' or ESI <= 2?"}
Critical --> |Yes| CriticalOut["{ severity: 'critical', title, description }"]
Critical --> |No| WarningOut["{ severity: 'warning', title, description }"]
```

**Diagram sources**
- [frontend/src/lib/realtime/events.ts:53-86](file://frontend/src/lib/realtime/events.ts#L53-L86)

**Section sources**
- [frontend/src/lib/realtime/events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [frontend/tests/realtime-events.test.ts:1-85](file://frontend/tests/realtime-events.test.ts#L1-L85)

### API Client Interactions and Authentication Flow
- The API client sets JSON headers, routes requests through a proxied path, and clears auth on 401/403, redirecting to login when not already there.
- The authentication provider initializes user state, performs login/logout, and navigates based on roles.
- Role-based routing uses a central policy to determine allowed paths per role.

```mermaid
sequenceDiagram
participant Comp as "Component"
participant API as "API Client"
participant Store as "AuthStore"
participant Router as "Next Router"
participant BE as "Backend REST"
Comp->>API : "fetch('/some/path')"
API->>BE : "GET /api/backend/some/path"
BE-->>API : "401 Unauthorized"
API->>Store : "clearAuth()"
API->>Router : "replace('/login')"
Note over API,Router : "Redirect to login if not already there"
```

**Diagram sources**
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [frontend/src/components/auth-provider.tsx:64-99](file://frontend/src/components/auth-provider.tsx#L64-L99)
- [frontend/src/lib/auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)

**Section sources**
- [frontend/src/services/api-client.ts:1-18](file://frontend/src/services/api-client.ts#L1-L18)
- [frontend/src/components/auth-provider.tsx:1-114](file://frontend/src/components/auth-provider.tsx#L1-L114)
- [frontend/src/stores/useAuthStore.ts:1-48](file://frontend/src/stores/useAuthStore.ts#L1-L48)
- [frontend/src/lib/auth.ts:1-126](file://frontend/src/lib/auth.ts#L1-L126)

### Queue Management Logic and Data Synchronization
- Queue targets define maximum wait thresholds per ESI level and compute current status (immediate, on_track, at_risk, breached).
- UI badge renders appropriate labels based on evaluation results.
- Tests validate thresholds, status transitions, and label presence.

```mermaid
flowchart TD
Start(["evaluateWait(esi, waitMinutes)"]) --> Target["targetMinutes = ESI_WAIT_TARGET_MINUTES[esi]"]
Target --> Immediate{"esi === 1?"}
Immediate --> |Yes| Imm["status='immediate'<br/>remaining=0<br/>overBy=0"]
Immediate --> |No| Remaining["remaining = target - wait"]
Remaining --> Breached{"remaining <= 0?"}
Breached --> |Yes| Breach["status='breached'<br/>remaining=0<br/>overBy=round(-remaining)"]
Breached --> |No| AtRisk{"wait >= target * 0.8?"}
AtRisk --> |Yes| Risk["status='at_risk'<br/>remaining=round(remaining)"]
AtRisk --> |No| OnTrack["status='on_track'<br/>remaining=round(remaining)"]
```

**Diagram sources**
- [frontend/src/lib/queue-targets.ts:40-78](file://frontend/src/lib/queue-targets.ts#L40-L78)

**Section sources**
- [frontend/src/lib/queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)
- [frontend/tests/queue-targets.test.ts:1-60](file://frontend/tests/queue-targets.test.ts#L1-L60)
- [frontend/tests/wait-time-badge.test.tsx:1-26](file://frontend/tests/wait-time-badge.test.tsx#L1-L26)

### Testing Utilities and Setup
- Vitest setup includes DOM cleanup after each test to isolate component renders.
- Mock data provides realistic patient and bed records for UI and logic tests.
- Socket tests use vi.mock to stub socket.io-client and simulate events.

**Section sources**
- [frontend/tests/setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)
- [frontend/src/lib/mock-data.ts:1-245](file://frontend/src/lib/mock-data.ts#L1-L245)
- [frontend/tests/socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)

## Dependency Analysis
Key dependencies and their relationships:
- AuthProvider depends on API endpoints and AuthStore for session persistence.
- API Client depends on AuthStore to clear auth on unauthorized responses.
- Socket Client depends on environment variables for WS URL and emits connection status changes.
- Realtime Events depend on event name constants and provide classification utilities used by UI.
- Queue Targets provide pure functions consumed by UI components like WaitTimeBadge.

```mermaid
graph LR
AuthProvider["AuthProvider"] --> API["REST API"]
AuthProvider --> AuthStore["AuthStore"]
API["REST API"] --> AuthStore
SocketClient["Socket Client"] --> WS["WebSocket Server"]
Events["Events Utils"] --> SocketClient
QueueTargets["Queue Targets"] --> WaitBadge["WaitTimeBadge"]
```

**Diagram sources**
- [frontend/src/components/auth-provider.tsx:1-114](file://frontend/src/components/auth-provider.tsx#L1-L114)
- [frontend/src/stores/useAuthStore.ts:1-48](file://frontend/src/stores/useAuthStore.ts#L1-L48)
- [frontend/src/lib/realtime/socket-client.ts:1-113](file://frontend/src/lib/realtime/socket-client.ts#L1-L113)
- [frontend/src/lib/realtime/events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [frontend/src/lib/queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)

**Section sources**
- [frontend/src/components/auth-provider.tsx:1-114](file://frontend/src/components/auth-provider.tsx#L1-L114)
- [frontend/src/stores/useAuthStore.ts:1-48](file://frontend/src/stores/useAuthStore.ts#L1-L48)
- [frontend/src/lib/realtime/socket-client.ts:1-113](file://frontend/src/lib/realtime/socket-client.ts#L1-L113)
- [frontend/src/lib/realtime/events.ts:1-103](file://frontend/src/lib/realtime/events.ts#L1-L103)
- [frontend/src/lib/queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)

## Performance Considerations
- Reuse a single WebSocket instance to avoid redundant connections and reduce overhead.
- Minimize re-renders by subscribing to connection status changes and using stable references where possible.
- Keep queue evaluation logic pure and memoized in UI to prevent unnecessary recalculations.
- Avoid heavy computations during event handling; offload to background tasks if needed.

## Troubleshooting Guide
Common issues and resolutions:
- WebSocket not connecting: Verify environment variables for WS URL and ensure backend endpoint is available. Check connection status via subscription and logs.
- Alerts not appearing: Confirm event names match backend contract and payload contains required fields. Validate classification logic returns non-null.
- Auth redirects loop: Ensure 401/403 handling clears auth and redirects correctly. Verify login flow sets user and navigates to role-appropriate route.
- Queue status incorrect: Validate ESI values and wait minutes inputs. Check threshold calculations and edge cases (e.g., exact target reached).

**Section sources**
- [frontend/src/lib/realtime/socket-client.ts:37-72](file://frontend/src/lib/realtime/socket-client.ts#L37-L72)
- [frontend/src/lib/realtime/events.ts:53-86](file://frontend/src/lib/realtime/events.ts#L53-L86)
- [frontend/src/services/api-client.ts:5-17](file://frontend/src/services/api-client.ts#L5-L17)
- [frontend/src/components/auth-provider.tsx:64-99](file://frontend/src/components/auth-provider.tsx#L64-L99)
- [frontend/src/lib/queue-targets.ts:40-78](file://frontend/src/lib/queue-targets.ts#L40-L78)

## Conclusion
This integration testing guide covers essential areas for ensuring robust frontend behavior:
- Reliable WebSocket lifecycle and real-time event processing
- Secure and predictable API interactions with proper auth handling
- Accurate queue management logic reflected in UI
- Effective mocking and utilities for consistent, isolated tests

Adopt these patterns to maintain high test coverage, improve reliability, and streamline debugging across the application’s critical integrations.