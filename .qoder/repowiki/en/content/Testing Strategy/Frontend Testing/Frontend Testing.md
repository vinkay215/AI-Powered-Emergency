# Frontend Testing

<cite>
**Referenced Files in This Document**
- [vitest.config.ts](file://frontend/vitest.config.ts)
- [package.json](file://frontend/package.json)
- [setup.ts](file://frontend/tests/setup.ts)
- [shap-waterfall.test.tsx](file://frontend/tests/shap-waterfall.test.tsx)
- [wait-time-badge.test.tsx](file://frontend/tests/wait-time-badge.test.tsx)
- [queue-targets.test.ts](file://frontend/tests/queue-targets.test.ts)
- [realtime-events.test.ts](file://frontend/tests/realtime-events.test.ts)
- [socket-client.test.ts](file://frontend/tests/socket-client.test.ts)
- [shap-waterfall.tsx](file://frontend/src/components/xai/shap-waterfall.tsx)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [events.ts](file://frontend/src/lib/realtime/events.ts)
- [socket-client.ts](file://frontend/src/lib/realtime/socket-client.ts)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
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
This document provides comprehensive frontend testing guidance for the Next.js application using Vitest. It covers component testing strategies for React components, hooks, and UI elements; test setup configuration; mocking external APIs and WebSocket clients; state management testing; user interaction and form validation testing; real-time features with WebSocket connections; authentication flows, navigation guards, and role-based access control; end-to-end strategies for critical workflows such as patient intake, triage assessment, and dashboard interactions; and guidelines for responsive design, accessibility compliance, and cross-browser compatibility.

The project already includes a working Vitest setup with jsdom environment, React Testing Library integration, and tests covering UI components, queue target logic, realtime event classification, and a mocked socket client.

## Project Structure
The frontend uses Vitest with jsdom to render React components and assert DOM output. Tests are colocated under frontend/tests and include:
- Unit tests for pure logic (queue targets, realtime events)
- Component tests for UI elements (SHAP waterfall, wait time badge)
- Integration-style tests for a singleton WebSocket client via mocking

```mermaid
graph TB
A["Vitest Config<br/>vitest.config.ts"] --> B["Test Setup<br/>tests/setup.ts"]
A --> C["Tests<br/>tests/*.test.{ts,tsx}"]
C --> D["Components<br/>src/components/*"]
C --> E["Libraries<br/>src/lib/*"]
E --> F["Realtime Events<br/>src/lib/realtime/events.ts"]
E --> G["Queue Targets<br/>src/lib/queue-targets.ts"]
E --> H["Socket Client<br/>src/lib/realtime/socket-client.ts"]
```

**Diagram sources**
- [vitest.config.ts:5-16](file://frontend/vitest.config.ts#L5-L16)
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)
- [shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)
- [wait-time-badge.test.tsx:1-26](file://frontend/tests/wait-time-badge.test.tsx#L1-L26)
- [queue-targets.test.ts:1-60](file://frontend/tests/queue-targets.test.ts#L1-L60)
- [realtime-events.test.ts:1-85](file://frontend/tests/realtime-events.test.ts#L1-L85)
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)

**Section sources**
- [vitest.config.ts:5-16](file://frontend/vitest.config.ts#L5-L16)
- [package.json:10-18](file://frontend/package.json#L10-L18)
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)

## Core Components
This section documents how existing tests exercise core UI and logic components and how to extend them.

- SHAP Waterfall component tests verify rendering behavior for empty features, predicted ESI display, confidence percentage, feature rows, base value, total contribution, and visual indicators.
- Wait Time Badge tests validate status labels and formatting for immediate care, on-track waiting, breached thresholds, and optional target visibility.
- Queue targets tests assert target minutes per ESI level, evaluateWait outcomes across on-track, at-risk, and breached states, and label completeness.
- Realtime events tests cover alert classification, severity determination, stable IDs for deduplication, prediction description composition, and event name contracts.
- Socket client tests mock socket.io-client to validate singleton lifecycle, ref-counting connect/disconnect, connection status subscription, and safe release behavior.

These tests demonstrate best practices for:
- Rendering components with minimal props and asserting visible text and structure
- Isolating business logic behind pure functions
- Mocking third-party libraries to simulate network and real-time behaviors
- Ensuring deterministic IDs and stable outputs for notifications

**Section sources**
- [shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)
- [wait-time-badge.test.tsx:1-26](file://frontend/tests/wait-time-badge.test.tsx#L1-L26)
- [queue-targets.test.ts:1-60](file://frontend/tests/queue-targets.test.ts#L1-L60)
- [realtime-events.test.ts:1-85](file://frontend/tests/realtime-events.test.ts#L1-L85)
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)

## Architecture Overview
The testing architecture centers around Vitest with jsdom for DOM rendering, React Testing Library for queries and assertions, and mocks for external dependencies like socket.io-client. Pure logic modules are tested directly without side effects.

```mermaid
sequenceDiagram
participant V as "Vitest"
participant S as "Setup<br/>tests/setup.ts"
participant T as "Test File"
participant C as "Component / Logic"
participant M as "Mocked Module"
V->>S : Load setup
V->>T : Run tests
T->>C : Render or call function
C-->>T : Output / result
T->>M : Use mocks (e.g., socket.io-client)
M-->>T : Controlled behavior
T-->>V : Assertions pass/fail
```

**Diagram sources**
- [vitest.config.ts:5-16](file://frontend/vitest.config.ts#L5-L16)
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)
- [socket-client.test.ts:31-41](file://frontend/tests/socket-client.test.ts#L31-L41)

## Detailed Component Analysis

### SHAP Waterfall Component
The SHAP Waterfall component renders an explanation visualization for AI predictions. Tests ensure:
- Empty features show an informative message
- Predicted ESI and confidence are displayed when provided
- Feature rows compute cumulative values and totals correctly

```mermaid
flowchart TD
Start(["Render ShapWaterfall"]) --> CheckFeatures{"features length > 0?"}
CheckFeatures --> |No| ShowEmpty["Show 'no explanation' message"]
CheckFeatures --> |Yes| BuildRows["Compute rows and totals"]
BuildRows --> RenderUI["Render header, bars, and totals"]
RenderUI --> End(["Done"])
ShowEmpty --> End
```

**Diagram sources**
- [shap-waterfall.tsx:16-48](file://frontend/src/components/xai/shap-waterfall.tsx#L16-L48)
- [shap-waterfall.tsx:61-83](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L83)
- [shap-waterfall.tsx:85-179](file://frontend/src/components/xai/shap-waterfall.tsx#L85-L179)

**Section sources**
- [shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)
- [shap-waterfall.tsx:16-48](file://frontend/src/components/xai/shap-waterfall.tsx#L16-L48)
- [shap-waterfall.tsx:61-83](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L83)
- [shap-waterfall.tsx:85-179](file://frontend/src/components/xai/shap-waterfall.tsx#L85-L179)

### Wait Time Badge Component
The Wait Time Badge displays current wait status based on ESI level and elapsed minutes. Tests validate:
- Immediate care for ESI 1
- On-track vs breached messaging
- Optional target display toggle

```mermaid
flowchart TD
Start(["Render WaitTimeBadge"]) --> Evaluate["Evaluate wait status by ESI and waitMinutes"]
Evaluate --> Status{"Status"}
Status --> |immediate| TextImmediate["Text: 'Immediate care'"]
Status --> |breached| TextBreached["Text: 'Waiting X min · exceeded Y min'"]
Status --> |on_track/at_risk| TextNormal["Text: 'Waiting X min / target' or 'Waiting X min'"]
TextImmediate --> ApplyStyles["Apply status styles"]
TextBreached --> ApplyStyles
TextNormal --> ApplyStyles
ApplyStyles --> End(["Done"])
```

**Diagram sources**
- [wait-time-badge.tsx:21-59](file://frontend/src/components/wait-time-badge.tsx#L21-L59)
- [queue-targets.ts:40-78](file://frontend/src/lib/queue-targets.ts#L40-L78)

**Section sources**
- [wait-time-badge.test.tsx:1-26](file://frontend/tests/wait-time-badge.test.tsx#L1-L26)
- [wait-time-badge.tsx:21-59](file://frontend/src/components/wait-time-badge.tsx#L21-L59)
- [queue-targets.ts:40-78](file://frontend/src/lib/queue-targets.ts#L40-L78)

### Queue Targets Logic
Pure logic for evaluating wait times against ESI targets. Tests assert:
- Target minutes mapping per ESI
- Correct evaluation across on-track, at-risk, and breached scenarios
- Label completeness

```mermaid
flowchart TD
Start(["evaluateWait(esi, waitMinutes)"]) --> Target["Lookup targetMinutes by ESI"]
Target --> ESI1{"ESI == 1?"}
ESI1 --> |Yes| Immediate["Return immediate"]
ESI1 --> |No| Remaining["remaining = target - wait"]
Remaining --> Breach{"remaining <= 0?"}
Breach --> |Yes| Breached["Return breached with overByMinutes"]
Breach --> |No| AtRisk{"wait >= target * 0.8?"}
AtRisk --> |Yes| AtRiskState["Return at_risk"]
AtRisk --> |No| OnTrack["Return on_track"]
```

**Diagram sources**
- [queue-targets.ts:40-78](file://frontend/src/lib/queue-targets.ts#L40-L78)

**Section sources**
- [queue-targets.test.ts:1-60](file://frontend/tests/queue-targets.test.ts#L1-L60)
- [queue-targets.ts:11-17](file://frontend/src/lib/queue-targets.ts#L11-L17)
- [queue-targets.ts:30-35](file://frontend/src/lib/queue-targets.ts#L30-L35)
- [queue-targets.ts:40-78](file://frontend/src/lib/queue-targets.ts#L40-L78)

### Realtime Events Utilities
Utilities classify alerts and describe predictions from backend payloads. Tests ensure:
- Robust handling of missing or invalid payload fields
- Stable IDs for toast deduplication
- Severity rules (critical for ESI 1–2 or explicit severity)
- Event name contract alignment

```mermaid
flowchart TD
Start(["classifyAlert(payload)"]) --> HasPayload{"payload exists?"}
HasPayload --> |No| Null["Return null"]
HasPayload --> |Yes| Content{"Has title/message/esi/severity?"}
Content --> |No| Null
Content --> |Yes| Critical{"severity === 'critical' or ESI <= 2?"}
Critical --> |Yes| CriticalOut["Return critical alert with id"]
Critical --> |No| WarningOut["Return warning alert with id"]
```

**Diagram sources**
- [events.ts:53-86](file://frontend/src/lib/realtime/events.ts#L53-L86)

**Section sources**
- [realtime-events.test.ts:1-85](file://frontend/tests/realtime-events.test.ts#L1-L85)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [events.ts:44-47](file://frontend/src/lib/realtime/events.ts#L44-L47)
- [events.ts:53-86](file://frontend/src/lib/realtime/events.ts#L53-L86)
- [events.ts:88-102](file://frontend/src/lib/realtime/events.ts#L88-L102)

### Socket Client Singleton
A singleton WebSocket client manages connection lifecycle with ref-counting and status subscriptions. Tests mock socket.io-client to validate:
- First acquire triggers connect and sets connecting status
- Multiple consumers share one socket instance
- Release decrements ref count and disconnects only when last consumer leaves
- Connection status updates propagate to subscribers

```mermaid
sequenceDiagram
participant Test as "Test"
participant SC as "Socket Client"
participant IO as "Mocked socket.io-client"
Test->>SC : acquireSocket()
SC->>IO : io(url, options)
SC->>SC : setStatus("connecting")
SC->>IO : connect()
IO-->>SC : "connect"
SC->>SC : setStatus("connected")
Test->>SC : subscribeConnectionStatus(listener)
IO-->>SC : "disconnect"
SC->>SC : setStatus("disconnected")
Test->>SC : releaseSocket()
alt refCount > 0
SC-->>Test : No disconnect
else refCount == 0
SC->>IO : disconnect()
SC->>SC : setStatus("disconnected")
end
```

**Diagram sources**
- [socket-client.ts:22-52](file://frontend/src/lib/realtime/socket-client.ts#L22-L52)
- [socket-client.ts:54-72](file://frontend/src/lib/realtime/socket-client.ts#L54-L72)
- [socket-client.ts:74-85](file://frontend/src/lib/realtime/socket-client.ts#L74-L85)
- [socket-client.test.ts:31-41](file://frontend/tests/socket-client.test.ts#L31-L41)
- [socket-client.test.ts:56-102](file://frontend/tests/socket-client.test.ts#L56-L102)

**Section sources**
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)
- [socket-client.ts:22-52](file://frontend/src/lib/realtime/socket-client.ts#L22-L52)
- [socket-client.ts:54-72](file://frontend/src/lib/realtime/socket-client.ts#L54-L72)
- [socket-client.ts:74-85](file://frontend/src/lib/realtime/socket-client.ts#L74-L85)
- [socket-client.ts:87-113](file://frontend/src/lib/realtime/socket-client.ts#L87-L113)

## Dependency Analysis
The test suite depends on:
- Vitest runtime and jsdom environment
- React Testing Library for DOM queries and cleanup
- Mocked socket.io-client for real-time behavior simulation
- Application modules for queue targets, realtime events, and components

```mermaid
graph LR
VT["Vitest + jsdom"] --> ST["React Testing Library"]
ST --> CT["Component Tests"]
VT --> UT["Unit Tests"]
UT --> QT["queue-targets.ts"]
UT --> RE["events.ts"]
CT --> SWF["shap-waterfall.tsx"]
CT --> WTB["wait-time-badge.tsx"]
UT --> MOCK["socket.io-client (mock)"]
MOCK --> SC["socket-client.ts"]
```

**Diagram sources**
- [vitest.config.ts:5-16](file://frontend/vitest.config.ts#L5-L16)
- [package.json:40-54](file://frontend/package.json#L40-L54)
- [socket-client.test.ts:31-41](file://frontend/tests/socket-client.test.ts#L31-L41)

**Section sources**
- [package.json:40-54](file://frontend/package.json#L40-L54)
- [vitest.config.ts:5-16](file://frontend/vitest.config.ts#L5-L16)

## Performance Considerations
- Keep tests fast and isolated: prefer unit tests for pure logic and lightweight component tests that render minimal DOM.
- Use mocks for expensive or flaky dependencies (e.g., socket.io-client) to avoid network calls during tests.
- Avoid heavy re-renders in tests by passing minimal required props and leveraging React Testing Library’s precise queries.
- Leverage Vitest’s parallel execution by organizing tests into focused files and suites.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing globals: Ensure React Testing Library is configured in setup file and cleanup runs after each test to prevent DOM leaks.
- Flaky real-time tests: Always reset module state before tests (e.g., reset socket client) and clear handlers to avoid cross-test pollution.
- Assertion failures due to locale or formatting: Verify expected strings match localized labels and computed formats exactly.
- Mock not applied: Confirm mocks are declared before imports of modules that depend on them.

**Section sources**
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)
- [socket-client.test.ts:47-54](file://frontend/tests/socket-client.test.ts#L47-L54)
- [socket-client.test.ts:56-102](file://frontend/tests/socket-client.test.ts#L56-L102)

## Conclusion
The frontend test suite demonstrates robust patterns for validating UI components, pure business logic, and real-time integrations using Vitest and React Testing Library. By continuing to isolate concerns, mock external dependencies, and assert both behavior and accessibility, the team can maintain high confidence in critical workflows such as patient intake, triage assessment, and dashboard interactions. Extending these patterns to authentication flows, navigation guards, and role-based access control will further strengthen reliability and safety in production.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Test Setup Configuration
- Environment: jsdom for DOM rendering
- Setup file: loads React Testing Library matchers and ensures cleanup after each test
- Include pattern: all files under tests matching *.test.{ts,tsx}
- Aliases: @ maps to src for consistent imports in tests

**Section sources**
- [vitest.config.ts:5-16](file://frontend/vitest.config.ts#L5-L16)
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)

### Mock Implementations for External APIs
- WebSocket: Mock socket.io-client to simulate connect/disconnect/on/off/removeAllListeners and expose a connected flag for controlled behavior.
- API clients: For REST endpoints, use Vitest’s vi.fn() to return predictable responses and assert request parameters.
- Stores: For Zustand stores, reset store state between tests and spy on actions to verify side effects.

**Section sources**
- [socket-client.test.ts:31-41](file://frontend/tests/socket-client.test.ts#L31-L41)
- [socket-client.test.ts:56-102](file://frontend/tests/socket-client.test.ts#L56-L102)

### State Management Testing
- Validate store initialization and default values
- Assert actions update state and trigger re-renders
- Ensure side effects (e.g., subscriptions) are cleaned up after tests

[No sources needed since this section provides general guidance]

### User Interactions and Form Validations
- Simulate user input using React Testing Library’s fireEvent or userEvent
- Assert validation messages and field states
- Submit forms and verify outcomes through mocked API responses

[No sources needed since this section provides general guidance]

### Real-Time Features (WebSocket)
- Mock socket events to simulate incoming alerts and predictions
- Assert UI updates and notification behavior
- Verify connection status transitions and subscriber notifications

**Section sources**
- [socket-client.test.ts:56-102](file://frontend/tests/socket-client.test.ts#L56-L102)
- [events.ts:8-13](file://frontend/src/lib/realtime/events.ts#L8-L13)
- [events.ts:53-86](file://frontend/src/lib/realtime/events.ts#L53-L86)

### Authentication Flows, Navigation Guards, and Role-Based Access Control
- Mock authentication state and tokens
- Assert protected routes redirect appropriately for unauthenticated users
- Validate role checks and menu visibility based on roles

[No sources needed since this section provides general guidance]

### End-to-End Testing Strategies
- Use Playwright or Cypress for critical workflows: patient intake, triage assessment, dashboard interactions
- Seed test data and authenticate users with known roles
- Assert key UI states and data flows across pages

[No sources needed since this section provides general guidance]

### Responsive Design, Accessibility, and Cross-Browser Compatibility
- Test layout changes across breakpoints using viewport resizing
- Assert accessible attributes (aria-*), keyboard navigation, and screen reader announcements
- Run tests in multiple browsers via CI matrix to catch compatibility issues

[No sources needed since this section provides general guidance]