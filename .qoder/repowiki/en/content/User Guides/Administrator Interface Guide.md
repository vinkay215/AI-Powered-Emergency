# Administrator Interface Guide

<cite>
**Referenced Files in This Document**
- [admin page](file://frontend/src/app/admin/page.tsx)
- [queue config page](file://frontend/src/app/admin/queue-config/page.tsx)
- [auth utilities](file://frontend/src/lib/auth.ts)
- [protected route component](file://frontend/src/components/auth/ProtectedRoute.tsx)
- [queue targets](file://frontend/src/lib/queue-targets.ts)
- [API routes](file://backend/app/api/routes.py)
- [API dependencies](file://backend/app/api/dependencies.py)
- [security module](file://backend/app/core/security.py)
- [application settings](file://backend/app/core/config.py)
- [health endpoints](file://backend/app/api/health.py)
- [database schema](file://database/migrations/db.sql)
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
This guide explains how system administrators configure and operate the AI-Powered Emergency Triage System. It covers:
- User account management with role-based access control (RBAC), permissions, and provisioning
- Queue configuration for triage rules, priority algorithms, and workflow automation
- System monitoring for health checks, performance indicators, and audit logs
- Notification configuration and integration points
- Backup and recovery considerations
- Security configurations, compliance settings, and maintenance tasks

The goal is to help administrators provision users, tune triage workflows, monitor system health, and maintain secure, compliant operations.

## Project Structure
The system consists of a Next.js frontend providing administrative UIs and a FastAPI backend exposing REST APIs, authentication, and data persistence via PostgreSQL. Key areas relevant to administration include:
- Frontend admin pages for staff overview and queue parameter tuning
- Backend authentication, authorization, and protected endpoints
- Database schema defining roles, users, queue entries, notifications, and audit logs
- Health endpoints for application and database status

```mermaid
graph TB
subgraph "Frontend"
A["Admin Dashboard<br/>staff & ED overview"]
B["Queue Config UI<br/>priority parameters"]
end
subgraph "Backend"
C["Auth & RBAC<br/>JWT, token decode"]
D["REST API<br/>users, queue, beds, alerts, notifications"]
E["Health Probes<br/>/health, /health/database"]
end
subgraph "Data"
F["PostgreSQL<br/>roles, users, queue_entries,<br/>notifications, audit_logs"]
end
A --> D
B --> D
D --> C
D --> F
E --> F
```

**Diagram sources**
- [admin page:32-191](file://frontend/src/app/admin/page.tsx#L32-L191)
- [queue config page:9-87](file://frontend/src/app/admin/queue-config/page.tsx#L9-L87)
- [API routes:45-333](file://backend/app/api/routes.py#L45-L333)
- [security module:39-84](file://backend/app/core/security.py#L39-L84)
- [health endpoints:15-46](file://backend/app/api/health.py#L15-L46)
- [database schema:6-173](file://database/migrations/db.sql#L6-L173)

**Section sources**
- [admin page:32-191](file://frontend/src/app/admin/page.tsx#L32-L191)
- [queue config page:9-87](file://frontend/src/app/admin/queue-config/page.tsx#L9-L87)
- [API routes:45-333](file://backend/app/api/routes.py#L45-L333)
- [health endpoints:15-46](file://backend/app/api/health.py#L15-L46)
- [database schema:6-173](file://database/migrations/db.sql#L6-L173)

## Core Components
- Admin dashboard: Displays ED staff counts, active patients, bed availability, and quick links to role-specific dashboards. Provides filtering by role and an ED bed map view.
- Queue configuration UI: Allows administrators to adjust priority score parameters such as ESI weight, wait divisor, and wait threshold minutes.
- Authentication and RBAC: JWT-based access tokens with required claims; client-side routing protection based on roles; backend enforcement via protected routes.
- Health monitoring: Application-level and database-level probes to verify service readiness and correct schema usage.
- Data model: Roles and users, queue entries with priority scores, notifications, and audit logs for compliance and traceability.

**Section sources**
- [admin page:32-191](file://frontend/src/app/admin/page.tsx#L32-L191)
- [queue config page:9-87](file://frontend/src/app/admin/queue-config/page.tsx#L9-L87)
- [auth utilities:53-74](file://frontend/src/lib/auth.ts#L53-L74)
- [protected route component:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)
- [API routes:45-333](file://backend/app/api/routes.py#L45-L333)
- [security module:39-84](file://backend/app/core/security.py#L39-L84)
- [health endpoints:15-46](file://backend/app/api/health.py#L15-L46)
- [database schema:6-173](file://database/migrations/db.sql#L6-L173)

## Architecture Overview
Administrators interact with the frontend admin pages to manage users and tune triage queues. Requests are routed through Next.js to backend REST endpoints secured by JWT-based authentication and RBAC. The backend validates tokens, enforces role-based access, and persists changes to PostgreSQL. Health endpoints provide operational visibility.

```mermaid
sequenceDiagram
participant AdminUI as "Admin UI"
participant FE as "Next.js App"
participant BE as "FastAPI Backend"
participant Auth as "Security Module"
participant DB as "PostgreSQL"
AdminUI->>FE : Open Admin Dashboard
FE->>BE : GET /api/v1/... (protected)
BE->>Auth : Decode JWT & validate claims
Auth-->>BE : Claims {sub, username, role}
BE->>DB : Query entities (e.g., queue, beds)
DB-->>BE : Results
BE-->>FE : JSON response
FE-->>AdminUI : Render admin views
```

**Diagram sources**
- [API routes:45-333](file://backend/app/api/routes.py#L45-L333)
- [security module:39-84](file://backend/app/core/security.py#L39-L84)
- [API dependencies:36-64](file://backend/app/api/dependencies.py#L36-L64)

## Detailed Component Analysis

### User Account Management and RBAC
- Provisioning endpoint: Create accounts using a protected provisioning key header to prevent unauthorized user creation.
- Login flow: Authenticate with identifier and password, receive JWT containing user identity and role, then use it for subsequent requests.
- Role-based access:
  - Client-side: Routes enforce allowed roles per path prefix; unauthenticated or unauthorized users are redirected.
  - Server-side: Protected routers require valid bearer tokens and validate claims against stored user records.
- Role mapping: Backend roles are mapped to frontend roles for routing decisions.

Operational guidance:
- Use the provisioning endpoint only from trusted systems or scripts that can supply the provisioning key securely.
- Ensure JWT secret and algorithm are configured before enabling login flows.
- Verify role mappings align with organizational policies.

```mermaid
sequenceDiagram
participant Admin as "Admin"
participant FE as "Frontend"
participant BE as "Backend"
participant Sec as "Security"
participant Repo as "Repository"
Admin->>FE : POST /accounts (provisioning key)
FE->>BE : POST /api/v1/accounts (header : x-provisioning-key)
BE->>Repo : create_account(payload)
Repo-->>BE : AccountRead
BE-->>FE : 201 Created
Admin->>FE : POST /auth/login
FE->>BE : POST /api/v1/auth/login
BE->>Sec : create_access_token(...)
Sec-->>BE : token, expires_in
BE-->>FE : LoginResponse
```

**Diagram sources**
- [API routes:49-95](file://backend/app/api/routes.py#L49-L95)
- [API dependencies:67-83](file://backend/app/api/dependencies.py#L67-L83)
- [security module:46-67](file://backend/app/core/security.py#L46-L67)

**Section sources**
- [API routes:49-95](file://backend/app/api/routes.py#L49-L95)
- [API dependencies:36-83](file://backend/app/api/dependencies.py#L36-L83)
- [security module:39-84](file://backend/app/core/security.py#L39-L84)
- [auth utilities:53-74](file://frontend/src/lib/auth.ts#L53-L74)
- [protected route component:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)

### Queue Configuration and Priority Algorithms
- Parameters exposed in the UI:
  - ESI_WEIGHT: Weight applied to ESI level in priority calculation
  - WAIT_DIVISOR: Factor used to convert wait time into priority points
  - WAIT_THRESHOLD_MINUTES: Threshold at which waiting triggers warnings
- Current formula shown in UI: Priority = (6 - ESI) * ESI_WEIGHT + (WaitTime / WAIT_DIVISOR)
- Wait-time evaluation uses ESI-specific target minutes to determine statuses: immediate, on_track, at_risk, breached

Operational guidance:
- Adjust ESI_WEIGHT to emphasize clinical urgency vs. wait time fairness.
- Tune WAIT_DIVISOR to balance long waits without overly penalizing short waits.
- Set WAIT_THRESHOLD_MINUTES to trigger escalations aligned with departmental SLAs.
- Validate changes by observing queue reordering and alert behavior.

```mermaid
flowchart TD
Start(["Adjust Queue Parameters"]) --> ReadParams["Read current ESI_WEIGHT, WAIT_DIVISOR, WAIT_THRESHOLD_MINUTES"]
ReadParams --> Update{"Update values?"}
Update --> |Yes| Save["Save configuration"]
Update --> |No| End(["Exit"])
Save --> Recalc["Recalculate priority scores"]
Recalc --> Evaluate["Evaluate wait status per ESI targets"]
Evaluate --> Alert{"Exceeds threshold?"}
Alert --> |Yes| Notify["Trigger alerts/notifications"]
Alert --> |No| Monitor["Monitor queue metrics"]
Notify --> End
Monitor --> End
```

**Diagram sources**
- [queue config page:9-87](file://frontend/src/app/admin/queue-config/page.tsx#L9-L87)
- [queue targets:11-78](file://frontend/src/lib/queue-targets.ts#L11-L78)

**Section sources**
- [queue config page:9-87](file://frontend/src/app/admin/queue-config/page.tsx#L9-L87)
- [queue targets:11-78](file://frontend/src/lib/queue-targets.ts#L11-L78)

### System Monitoring and Audit Logs
- Health checks:
  - Application health probe returns status ok
  - Database health probe verifies connectivity, schema, and Postgres version
- Audit logging:
  - Schema includes audit_logs table capturing user actions, entity types, payloads, and timestamps
  - Indexes support efficient querying by user and time
- Notifications:
  - Schema supports notifications with channels and read/delivered timestamps
  - API provides endpoints to create notifications for alerts and events

Operational guidance:
- Integrate external monitoring to poll /health and /health/database periodically
- Review audit_logs regularly for compliance and incident investigation
- Configure notification channels (in-app, websocket, email, sms) based on alert severity and team preferences

```mermaid
graph LR
H["Health Probe<br/>/health"] --> S["Status: ok"]
HD["Database Probe<br/>/health/database"] --> D["DB OK<br/>schema/version"]
A["Audit Logs<br/>audit_logs"] --> R["Reports & Compliance"]
N["Notifications<br/>notifications"] --> C["Channels: websocket/in_app/email/sms"]
```

**Diagram sources**
- [health endpoints:15-46](file://backend/app/api/health.py#L15-L46)
- [database schema:151-173](file://database/migrations/db.sql#L151-L173)

**Section sources**
- [health endpoints:15-46](file://backend/app/api/health.py#L15-L46)
- [database schema:151-173](file://database/migrations/db.sql#L151-L173)

### Notification Systems and External Integrations
- Notification creation:
  - API endpoint accepts notification payloads including type, title, message, and channel
  - Supports multiple channels: websocket, in_app, email, sms
- Integration points:
  - WebSockets mentioned in architecture for real-time updates
  - Notifications can be tied to visits or alerts for context
- Operational guidance:
  - Define notification types aligned with critical events (e.g., critical patient alerts, queue wait exceeded, bed capacity warning)
  - Route notifications to appropriate teams based on role or group targeting
  - Ensure delivery tracking via delivered_at and read_at fields

**Section sources**
- [API routes:321-330](file://backend/app/api/routes.py#L321-L330)
- [database schema:151-160](file://database/migrations/db.sql#L151-L160)

### Backup and Recovery Procedures
- Database schema includes tables for core entities and audit logs suitable for backup strategies
- Recommended practices:
  - Schedule regular logical backups of PostgreSQL (e.g., pg_dump) covering all schemas
  - Retain backups according to compliance requirements
  - Test restore procedures to ensure recoverability
  - Back up environment configuration files containing secrets separately and securely
- Note: Backup and restore are operational tasks typically performed outside the application codebase

[No sources needed since this section provides general guidance]

### Security Configurations and Compliance Settings
- JWT security:
  - Secret key and algorithm must be configured for token issuance and validation
  - Tokens include required claims (sub, exp, iat, username, role)
- Access control:
  - Protected routes enforce bearer tokens and validate user existence and role consistency
  - Client-side routing restricts navigation based on roles
- Compliance:
  - Audit logs capture sensitive operations for accountability
  - Notifications and alerts support escalation and documentation

Operational guidance:
- Rotate JWT secrets periodically and store them securely
- Enforce least privilege roles and review access frequently
- Enable comprehensive audit logging and retain logs per policy
- Validate schema and database connections via health probes during deployments

**Section sources**
- [security module:39-84](file://backend/app/core/security.py#L39-L84)
- [API dependencies:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [database schema:162-173](file://database/migrations/db.sql#L162-L173)

### Maintenance Tasks for Administrators
- Periodic tasks:
  - Review and rotate secrets (JWT secret, provisioning key)
  - Monitor health endpoints and database connectivity
  - Analyze queue metrics and adjust parameters to meet SLAs
  - Purge or archive old audit logs and notifications per retention policy
  - Validate role assignments and deactivate inactive accounts
- Change management:
  - Document parameter changes and their rationale
  - Test queue configuration changes in non-production environments first

[No sources needed since this section provides general guidance]

## Dependency Analysis
Key dependencies between components:
- Frontend admin pages depend on backend REST APIs for data and actions
- Backend routes depend on security module for JWT handling and repository layer for data access
- Database schema defines relationships among roles, users, queue entries, notifications, and audit logs
- Health endpoints depend on database connectivity and schema correctness

```mermaid
graph TB
FE_Admin["Admin UI"] --> API_Routes["REST API Routes"]
API_Routes --> Security["Security Module"]
API_Routes --> Repo["Repository Layer"]
Repo --> DB["PostgreSQL"]
Health["Health Endpoints"] --> DB
```

**Diagram sources**
- [API routes:45-333](file://backend/app/api/routes.py#L45-L333)
- [security module:39-84](file://backend/app/core/security.py#L39-L84)
- [health endpoints:15-46](file://backend/app/api/health.py#L15-L46)
- [database schema:6-173](file://database/migrations/db.sql#L6-L173)

**Section sources**
- [API routes:45-333](file://backend/app/api/routes.py#L45-L333)
- [security module:39-84](file://backend/app/core/security.py#L39-L84)
- [health endpoints:15-46](file://backend/app/api/health.py#L15-L46)
- [database schema:6-173](file://database/migrations/db.sql#L6-L173)

## Performance Considerations
- Queue priority recalculation:
  - Adjusting ESI_WEIGHT and WAIT_DIVISOR impacts scoring frequency and magnitude; consider batch recalculations during off-peak hours if volume is high
- Database queries:
  - Health probes execute lightweight queries; ensure connection pooling and indexes are optimized
- Real-time updates:
  - WebSockets enable low-latency notifications; monitor server resources and scaling needs
- Audit logs:
  - High write volumes may require partitioning or archival strategies to maintain query performance

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures:
  - Invalid or expired tokens result in 401 responses; re-authenticate and ensure JWT configuration is correct
  - Service unavailable (503) indicates missing JWT configuration; set secret_key and algorithm
- Provisioning errors:
  - Missing or invalid provisioning key results in 403; ensure header matches configured secret
- Database connectivity:
  - Health probe returns 503 if connection fails or schema mismatch; verify credentials and schema name
- Queue misconfiguration:
  - If priority ordering seems incorrect, review ESI_WEIGHT, WAIT_DIVISOR, and WAIT_THRESHOLD_MINUTES; validate against SLA targets

**Section sources**
- [API dependencies:28-64](file://backend/app/api/dependencies.py#L28-L64)
- [security module:39-84](file://backend/app/core/security.py#L39-L84)
- [health endpoints:20-46](file://backend/app/api/health.py#L20-L46)

## Conclusion
Administrators have clear interfaces and APIs to manage users, configure triage queues, monitor system health, and maintain compliance. By leveraging RBAC, JWT security, queue parameter tuning, and robust audit/logging capabilities, the system supports safe and efficient emergency department operations. Regular maintenance, careful configuration changes, and proactive monitoring are essential to sustain performance and reliability.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Appendix A: Admin Dashboard Capabilities
- Staff directory and role filtering
- Active patient list with ESI and wait time indicators
- Bed map and assignment panel

**Section sources**
- [admin page:32-191](file://frontend/src/app/admin/page.tsx#L32-L191)

### Appendix B: Queue Parameter Reference
- ESI_WEIGHT: Emphasizes clinical urgency in priority scoring
- WAIT_DIVISOR: Converts wait time into additional priority points
- WAIT_THRESHOLD_MINUTES: Triggers warnings when wait exceeds threshold

**Section sources**
- [queue config page:9-87](file://frontend/src/app/admin/queue-config/page.tsx#L9-L87)

### Appendix C: RBAC and Routing
- Client-side route protection based on roles
- Backend protected routes requiring valid bearer tokens
- Role mapping between backend and frontend

**Section sources**
- [auth utilities:53-74](file://frontend/src/lib/auth.ts#L53-L74)
- [protected route component:9-24](file://frontend/src/components/auth/ProtectedRoute.tsx#L9-L24)
- [API dependencies:36-64](file://backend/app/api/dependencies.py#L36-L64)