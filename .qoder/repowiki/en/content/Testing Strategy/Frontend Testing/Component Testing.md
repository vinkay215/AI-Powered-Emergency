# Component Testing

<cite>
**Referenced Files in This Document**
- [package.json](file://frontend/package.json)
- [vitest.config.ts](file://frontend/vitest.config.ts)
- [setup.ts](file://frontend/tests/setup.ts)
- [shap-waterfall.test.tsx](file://frontend/tests/shap-waterfall.test.tsx)
- [wait-time-badge.test.tsx](file://frontend/tests/wait-time-badge.test.tsx)
- [queue-targets.test.ts](file://frontend/tests/queue-targets.test.ts)
- [socket-client.test.ts](file://frontend/tests/socket-client.test.ts)
- [realtime-events.test.ts](file://frontend/tests/realtime-events.test.ts)
- [shap-waterfall.tsx](file://frontend/src/components/xai/shap-waterfall.tsx)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [button.tsx](file://frontend/src/components/ui/button.tsx)
- [Header.tsx](file://frontend/src/components/layouts/Header.tsx)
- [auth-provider.tsx](file://frontend/src/components/auth-provider.tsx)
- [utils.ts](file://frontend/src/lib/utils.ts)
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
This document provides comprehensive component testing guidance for the Next.js frontend, focusing on unit tests for React components using Vitest and React Testing Library. It covers rendering assertions, props validation, event handling, state changes, and strategies for mocking external dependencies, context providers, and third-party libraries. It includes examples for complex UI such as SHAP waterfall visualizations and wait time badges, plus best practices for responsive behavior, accessibility, user interactions, composition patterns, and reusable UI elements.

## Project Structure
The frontend uses Vitest with jsdom for a browser-like environment and React Testing Library for DOM queries and interactions. The test configuration sets up global cleanup and aliases to simplify imports. Existing tests demonstrate:
- Rendering and text assertions for UI components
- Logic tests for queue targets and wait evaluation
- Mocking of socket.io-client for real-time features
- Event classification and label mapping tests

```mermaid
graph TB
A["Vitest Config<br/>vitest.config.ts"] --> B["Test Setup<br/>tests/setup.ts"]
B --> C["Component Tests<br/>tests/*.test.{ts,tsx}"]
C --> D["Components Under Test<br/>src/components/*"]
C --> E["Utilities & Libs<br/>src/lib/*"]
C --> F["Mocks<br/>vi.mock(...)"]
```

**Diagram sources**
- [vitest.config.ts:1-18](file://frontend/vitest.config.ts#L1-L18)
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)
- [shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)
- [wait-time-badge.test.tsx:1-26](file://frontend/tests/wait-time-badge.test.tsx#L1-L26)
- [queue-targets.test.ts:1-60](file://frontend/tests/queue-targets.test.ts#L1-L60)
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)

**Section sources**
- [package.json:10-18](file://frontend/package.json#L10-L18)
- [vitest.config.ts:1-18](file://frontend/vitest.config.ts#L1-L18)
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)

## Core Components
Key components under test include:
- ShapWaterfall: Renders an explainability visualization based on SHAP feature impacts and predicted ESI level.
- WaitTimeBadge: Displays waiting status relative to ESI-based targets, with optional target visibility.
- Button (UI primitive): Base button with variants and sizes used across the app.
- Header: Composite layout component that integrates auth context and status indicators.

Testing focus areas:
- Rendering: Ensure correct output for given props and data states.
- Props validation: Verify behavior when props are missing or invalid.
- Event handling: Simulate user actions and assert side effects.
- State changes: Confirm re-renders and derived values update correctly.

**Section sources**
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)
- [wait-time-badge.tsx:1-60](file://frontend/src/components/wait-time-badge.tsx#L1-L60)
- [button.tsx:1-59](file://frontend/src/components/ui/button.tsx#L1-L59)
- [Header.tsx:1-79](file://frontend/src/components/layouts/Header.tsx#L1-L79)

## Architecture Overview
The testing architecture centers on Vitest + jsdom, with React Testing Library for assertions. Tests import components via path aliases and mock external modules where necessary. Utilities like evaluateWait are tested independently to ensure deterministic logic.

```mermaid
sequenceDiagram
participant T as "Vitest Runner"
participant S as "Setup (cleanup)"
participant RTL as "React Testing Library"
participant C as "Component Under Test"
participant U as "Utility/Service"
participant M as "Mocked Module"
T->>S : Initialize environment
T->>RTL : render(<C />)
RTL->>C : Mount component
C->>U : Call utility (e.g., evaluateWait)
U-->>C : Return result
C-->>RTL : Rendered DOM
RTL-->>T : Assertions
Note over C,M : For network/events, use vi.mock to isolate behavior
```

**Diagram sources**
- [vitest.config.ts:1-18](file://frontend/vitest.config.ts#L1-L18)
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)

## Detailed Component Analysis

### SHAP Waterfall Component
Purpose: Visualize SHAP contributions per feature, showing base value, cumulative impact, and total contribution leading to predicted ESI.

Testing strategy:
- Empty features: Assert placeholder message is present.
- With features: Assert title shows predicted ESI and confidence percentage if provided.
- Feature rows: Assert labels for base value, each feature, and total contribution; verify computed totals.

```mermaid
flowchart TD
Start(["Render ShapWaterfall"]) --> CheckFeatures{"features.length > 0?"}
CheckFeatures --> |No| ShowPlaceholder["Show 'no explanation' message"]
CheckFeatures --> |Yes| BuildRows["Compute rows and totals"]
BuildRows --> RenderBars["Render bars with positive/negative styling"]
RenderBars --> End(["DOM ready for assertions"])
```

**Diagram sources**
- [shap-waterfall.tsx:16-48](file://frontend/src/components/xai/shap-waterfall.tsx#L16-L48)
- [shap-waterfall.tsx:61-181](file://frontend/src/components/xai/shap-waterfall.tsx#L61-L181)

Best practices:
- Use screen queries by exact text or regex for robust assertions.
- Provide minimal but sufficient props to cover branches (empty vs populated).
- Validate numeric formatting and sign display for impacts.

**Section sources**
- [shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)
- [shap-waterfall.tsx:1-181](file://frontend/src/components/xai/shap-waterfall.tsx#L1-L181)

### Wait Time Badge Component
Purpose: Display waiting status against ESI-based targets, including immediate care, on-track, at-risk, and breached states.

Testing strategy:
- Immediate care: For ESI 1, assert immediate-care label.
- On-track/at-risk: Assert current wait minutes and target when visible.
- Breached: Assert exceeded minutes and appropriate styling cues.
- Target visibility: Toggle showTarget prop to hide target in text.

```mermaid
flowchart TD
Start(["Render WaitTimeBadge"]) --> Evaluate["evaluateWait(esi, waitMinutes)"]
Evaluate --> Status{"status"}
Status --> |immediate| Immediate["Display 'immediate care'"]
Status --> |breached| Breached["Display 'wait X · exceeded Y'"]
Status --> |on_track| OnTrack["Display 'wait X / target' or 'wait X'"]
Status --> |at_risk| AtRisk["Display 'wait X / target' or 'wait X'"]
OnTrack --> End(["Assertions"])
AtRisk --> End
Breached --> End
Immediate --> End
```

**Diagram sources**
- [wait-time-badge.tsx:1-60](file://frontend/src/components/wait-time-badge.tsx#L1-L60)
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)

Best practices:
- Cover all statuses with representative inputs.
- Assert both visible text and title attributes for accessibility.
- Verify conditional rendering based on showTarget.

**Section sources**
- [wait-time-badge.test.tsx:1-26](file://frontend/tests/wait-time-badge.test.tsx#L1-L26)
- [wait-time-badge.tsx:1-60](file://frontend/src/components/wait-time-badge.tsx#L1-L60)
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)

### Queue Targets Utility
Purpose: Define ESI wait targets and compute wait status, remaining minutes, and overrun.

Testing strategy:
- Validate target constants for correctness and ordering.
- Exercise evaluateWait across boundary conditions (immediate, on-track, at-risk threshold, breached).
- Ensure labels exist for all statuses.

```mermaid
flowchart TD
Start(["evaluateWait(esi, waitMinutes)"]) --> GetTarget["Get targetMinutes by esi"]
GetTarget --> IsImmediate{"esi === 1?"}
IsImmediate --> |Yes| Immediate["Return immediate with 0 remaining"]
IsImmediate --> |No| Remaining["remaining = target - wait"]
Remaining --> Overdue{"remaining <= 0?"}
Overdue --> |Yes| Breached["Return breached with overByMinutes"]
Overdue --> |No| Risk{"wait >= 80% target?"}
Risk --> |Yes| AtRisk["Return at_risk with remaining"]
Risk --> |No| OnTrack["Return on_track with remaining"]
```

**Diagram sources**
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)

**Section sources**
- [queue-targets.test.ts:1-60](file://frontend/tests/queue-targets.test.ts#L1-L60)
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)

### Socket Client Real-Time Integration
Purpose: Manage a singleton socket connection with ref-counting, status tracking, and subscription notifications.

Testing strategy:
- Mock socket.io-client to control connect/disconnect and events.
- Verify acquire/release lifecycle and ref-count semantics.
- Assert connection status transitions and subscriber notifications.
- Ensure unsubscribe prevents further notifications.

```mermaid
sequenceDiagram
participant T as "Test"
participant SC as "Socket Client"
participant IO as "Mocked socket.io-client"
T->>SC : acquireSocket()
SC->>IO : connect()
T->>SC : subscribeConnectionStatus(listener)
IO-->>SC : emit("connect")
SC-->>T : listener("connected")
T->>SC : releaseSocket()
T->>SC : releaseSocket()
SC->>IO : disconnect()
```

**Diagram sources**
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)

**Section sources**
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)

### Realtime Events Classification
Purpose: Classify alerts and describe predictions from backend payloads.

Testing strategy:
- Validate criticality checks for ESI levels.
- Ensure classifyAlert returns null for invalid payloads and correct severity/id for valid ones.
- Confirm description strings include visit/stay identifiers, ESI, and confidence.
- Verify event name constants match backend contract.

**Section sources**
- [realtime-events.test.ts:1-85](file://frontend/tests/realtime-events.test.ts#L1-L85)

### Context Provider Testing (Auth)
Purpose: Test components that consume AuthContext, ensuring proper provider setup and mocked fetch calls.

Guidelines:
- Wrap components under test with <AuthProvider> and provide initialUser to avoid network calls.
- Mock fetch endpoints (/api/auth/me, /api/auth/login, /api/auth/logout) to control responses.
- Assert navigation and store updates after login/logout flows.

**Section sources**
- [auth-provider.tsx:1-114](file://frontend/src/components/auth-provider.tsx#L1-L114)

### Reusable UI Elements (Button)
Purpose: Test variant and size combinations, accessibility attributes, and disabled states.

Guidelines:
- Render with different variants/sizes and assert class names or roles.
- Interact with buttons (click) and assert callbacks or side effects.
- Validate aria-invalid and focus-visible behaviors for accessibility.

**Section sources**
- [button.tsx:1-59](file://frontend/src/components/ui/button.tsx#L1-L59)

## Dependency Analysis
External dependencies and their testing considerations:
- socket.io-client: Mocked to simulate connection lifecycle and events.
- @base-ui/react: Used for accessible primitives; test via standard DOM queries and ARIA attributes.
- lucide-react: Icons rendered as SVGs; assert presence via role or tag selectors.
- Tailwind CSS classes: Verified indirectly through rendered structure and behavior rather than class names.

```mermaid
graph LR
Comp["Components"] --> Utils["Utils (cn)"]
Comp --> Libs["Libs (queue-targets)"]
Comp --> Ext["External Modules (socket.io-client, base-ui, lucide)"]
Tests["Tests"] --> Comp
Tests --> Ext
Tests --> Libs
```

**Diagram sources**
- [utils.ts:1-7](file://frontend/src/lib/utils.ts#L1-L7)
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)

**Section sources**
- [utils.ts:1-7](file://frontend/src/lib/utils.ts#L1-L7)
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)

## Performance Considerations
- Keep tests fast and isolated: Mock expensive operations (network, sockets) to avoid flakiness.
- Prefer minimal renders: Pass only required props to reduce re-render overhead.
- Batch assertions: Group related checks to minimize rerenders.
- Avoid heavy DOM trees: For complex charts, consider snapshotting only stable regions or asserting key metrics instead of full markup.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing globals: Ensure setup file registers jest-dom matchers and performs cleanup after each test.
- Network calls: Mock fetch or API clients to prevent real requests during tests.
- Context errors: Always wrap components with required providers and supply initial state to avoid runtime errors.
- Event listeners: For real-time features, use vi.mock to control event emission and verify subscriptions/unsubscriptions.

**Section sources**
- [setup.ts:1-10](file://frontend/tests/setup.ts#L1-L10)
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)

## Conclusion
This guide outlines a practical approach to testing React components in the Next.js application using Vitest and React Testing Library. By focusing on rendering, props, events, and state, while employing robust mocking strategies for external dependencies and contexts, teams can maintain high confidence in UI behavior. The included examples for SHAP waterfalls and wait time badges illustrate how to validate complex logic and presentation. Adopting these practices ensures reliable, accessible, and responsive components across the application.