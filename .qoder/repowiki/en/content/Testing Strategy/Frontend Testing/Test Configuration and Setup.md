# Test Configuration and Setup

<cite>
**Referenced Files in This Document**
- [vitest.config.ts](file://frontend/vitest.config.ts)
- [setup.ts](file://frontend/tests/setup.ts)
- [package.json](file://frontend/package.json)
- [queue-targets.test.ts](file://frontend/tests/queue-targets.test.ts)
- [socket-client.test.ts](file://frontend/tests/socket-client.test.ts)
- [shap-waterfall.test.tsx](file://frontend/tests/shap-waterfall.test.tsx)
- [wait-time-badge.test.tsx](file://frontend/tests/wait-time-badge.test.tsx)
- [socket-client.ts](file://frontend/src/lib/realtime/socket-client.ts)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [ci.yml](file://.github/workflows/ci.yml)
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
This document explains the Next.js frontend testing environment powered by Vitest. It covers configuration, test organization, mocking strategies for browser APIs and external dependencies, setup files, and CI integration. The goal is to help you run, extend, and maintain tests consistently across development and CI/CD pipelines.

## Project Structure
The frontend uses a dedicated tests directory with a clear naming convention and a centralized setup file.

- Test runner: Vitest configured via Vite’s config format.
- Environment: jsdom for DOM-based tests.
- Setup file: Initializes Testing Library matchers and ensures DOM cleanup between tests.
- Include pattern: Only files matching tests/**/*.test.{ts,tsx} are discovered.
- Path alias: @ resolves to src so tests can import application code using the same aliases as the app.

```mermaid
graph TB
A["Vitest Config<br/>frontend/vitest.config.ts"] --> B["Test Environment<br/>jsdom"]
A --> C["Setup File<br/>frontend/tests/setup.ts"]
A --> D["Include Pattern<br/>tests/**/*.test.{ts,tsx}"]
A --> E["Path Alias<br/>@ -> src"]
F["Tests<br/>frontend/tests/*.test.*"] --> A
```

**Diagram sources**
- [vitest.config.ts:5-16](file://frontend/vitest.config.ts#L5-L16)

**Section sources**
- [vitest.config.ts:5-16](file://frontend/vitest.config.ts#L5-L16)
- [package.json:10-18](file://frontend/package.json#L10-L18)

## Core Components
- Vitest configuration: Defines environment, setupFiles, include patterns, and path aliases.
- Test setup: Integrates Testing Library matchers and performs per-test cleanup.
- Test scripts: npm scripts to run unit tests and watch mode.

Key behaviors:
- jsdom provides a browser-like environment for React components and DOM APIs.
- setup.ts registers global matchers and cleans up after each test to avoid cross-test pollution.
- Tests import application modules using the @ alias, mirroring runtime imports.

**Section sources**
- [vitest.config.ts:5-16](file://frontend/vitest.config.ts#L5-L16)
- [setup.ts:1-9](file://frontend/tests/setup.ts#L1-L9)
- [package.json:10-18](file://frontend/package.json#L10-L18)

## Architecture Overview
The test execution flow starts from the npm script, runs Vitest with the provided configuration, loads the setup file, discovers tests, and executes them within the jsdom environment.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant NPM as "npm test"
participant VT as "Vitest"
participant CFG as "vitest.config.ts"
participant SETUP as "tests/setup.ts"
participant ENV as "jsdom"
participant TESTS as "tests/*.test.*"
Dev->>NPM : Run "npm test"
NPM->>VT : Start Vitest
VT->>CFG : Load config (environment, setupFiles, include, aliases)
VT->>SETUP : Execute setup once per worker
VT->>ENV : Initialize jsdom
VT->>TESTS : Discover and run tests
TESTS-->>VT : Results
VT-->>Dev : Exit code and report
```

**Diagram sources**
- [vitest.config.ts:5-16](file://frontend/vitest.config.ts#L5-L16)
- [setup.ts:1-9](file://frontend/tests/setup.ts#L1-L9)
- [package.json:10-18](file://frontend/package.json#L10-L18)

## Detailed Component Analysis

### Vitest Configuration
- Environment: jsdom enables DOM APIs for component tests.
- Setup files: Centralized initialization for matchers and cleanup.
- Include: Restricts discovery to the tests directory with .test.ts/.test.tsx suffixes.
- Aliases: @ maps to src, ensuring consistent imports across tests and app.

Recommendations:
- Keep all shared setup in setup.ts to avoid duplication.
- Use explicit include patterns to prevent accidental test discovery outside tests/.
- Maintain @ alias alignment with tsconfig to avoid import mismatches.

**Section sources**
- [vitest.config.ts:5-16](file://frontend/vitest.config.ts#L5-L16)

### Test Setup and Cleanup
- Registers Testing Library matchers for assertions like toBeInTheDocument.
- Ensures DOM cleanup after each test to prevent state leakage.

Best practices:
- Place all global mocks and utilities in setup.ts or separate files loaded by setup.ts.
- Avoid mutating global state without resetting it in beforeEach/afterEach.

**Section sources**
- [setup.ts:1-9](file://frontend/tests/setup.ts#L1-L9)

### Mocking External Dependencies
- socket.io-client is mocked inline in tests to simulate connection lifecycle and event handling.
- The mock exposes connect/disconnect/on/off/removeAllListeners and a connected flag.
- A helper emits events to trigger handlers during tests.

Guidelines:
- Prefer vi.mock at the top of the test file to isolate module-level imports.
- Reset mocks and state in beforeEach to ensure deterministic behavior.
- For complex modules, consider extracting a test-only reset function (as done in the source).

```mermaid
sequenceDiagram
participant T as "socket-client.test.ts"
participant M as "vi.mock('socket.io-client')"
participant S as "src/lib/realtime/socket-client.ts"
T->>M : Define fake socket and methods
T->>S : Import functions under test
T->>T : beforeEach reset state
T->>S : acquireSocket()
S->>M : io(...) returns fake socket
T->>T : emit("connect")
T->>T : Assert status and listeners
```

**Diagram sources**
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)
- [socket-client.ts:1-113](file://frontend/src/lib/realtime/socket-client.ts#L1-L113)

**Section sources**
- [socket-client.test.ts:1-103](file://frontend/tests/socket-client.test.ts#L1-L103)
- [socket-client.ts:1-113](file://frontend/src/lib/realtime/socket-client.ts#L1-L113)

### UI Component Tests
- Render components using Testing Library’s render and query helpers.
- Assert visible text and structure to validate user-facing behavior.
- Cover edge cases such as empty data and conditional rendering flags.

Tips:
- Keep assertions focused on user-visible outcomes.
- Group related scenarios under describe blocks for readability.

**Section sources**
- [shap-waterfall.test.tsx:1-43](file://frontend/tests/shap-waterfall.test.tsx#L1-L43)
- [wait-time-badge.test.tsx:1-26](file://frontend/tests/wait-time-badge.test.tsx#L1-L26)

### Business Logic Tests
- Validate pure functions and constants used across the app.
- Ensure thresholds, labels, and calculations meet requirements.

Example areas:
- Wait time evaluation logic based on ESI levels.
- Constants and label mappings for statuses.

**Section sources**
- [queue-targets.test.ts:1-60](file://frontend/tests/queue-targets.test.ts#L1-L60)
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)

## Dependency Analysis
The test stack depends on Vitest, jsdom, and Testing Library. The CI pipeline installs dependencies and runs linting; tests can be added to the workflow similarly to backend jobs.

```mermaid
graph LR
P["package.json<br/>scripts & devDependencies"] --> V["vitest"]
P --> JSDOM["jsdom"]
P --> RTL["@testing-library/react + jest-dom"]
V --> ENV["jsdom environment"]
RTL --> MATCHERS["DOM matchers"]
```

**Diagram sources**
- [package.json:10-54](file://frontend/package.json#L10-L54)

**Section sources**
- [package.json:10-54](file://frontend/package.json#L10-L54)

## Performance Considerations
Current configuration does not explicitly set parallelization or coverage options. To optimize:
- Parallelization: Enable workers in Vitest to run tests concurrently. Adjust worker count based on CI resources.
- Coverage: Add a coverage provider (e.g., V8 or Istanbul) and configure thresholds if needed.
- Isolation: Keep setup minimal and use per-test resets to reduce flakiness and speed up suites.
- Selective runs: Use Vitest’s filtering to run specific files or tests locally for faster feedback.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing DOM matchers: Ensure setup.ts is included via setupFiles and that Testing Library packages are installed.
- Stale DOM state: Rely on afterEach cleanup to remove rendered nodes between tests.
- Flaky network tests: Always reset socket state before each test and clear event handlers.
- Import errors with @ alias: Confirm vitest.resolve.alias matches your TypeScript paths.

**Section sources**
- [setup.ts:1-9](file://frontend/tests/setup.ts#L1-L9)
- [socket-client.test.ts:47-54](file://frontend/tests/socket-client.test.ts#L47-L54)
- [vitest.config.ts:12-16](file://frontend/vitest.config.ts#L12-L16)

## Conclusion
The frontend test suite is built on Vitest with jsdom and Testing Library, organized under a dedicated tests directory with a single setup file for global configuration. Mocking is applied where necessary to isolate external dependencies. To scale further, consider enabling parallelization and coverage reporting, and integrate test execution into CI alongside linting and builds.