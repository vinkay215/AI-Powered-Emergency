# Administrator Interface

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [routes.py](file://backend/app/api/routes.py)
- [dependencies.py](file://backend/app/api/dependencies.py)
- [config.py](file://backend/app/core/config.py)
- [security.py](file://backend/app/core/security.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [entities.py](file://backend/app/models/entities.py)
- [001_initial_ed_schema.sql](file://database/migrations/001_initial_ed_schema.sql)
- [page.tsx (Admin Dashboard)](file://frontend/src/app/admin/page.tsx)
- [page.tsx (Queue Config)](file://frontend/src/app/admin/queue-config/page.tsx)
- [auth.ts](file://frontend/src/lib/auth.ts)
- [proxy.ts](file://frontend/src/proxy.ts)
- [Sidebar.tsx](file://frontend/src/components/layouts/Sidebar.tsx)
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
This document provides comprehensive administrator-focused documentation for system configuration and user management in the Emergency Department triage system. It covers:
- User administration tools for creating accounts, managing roles, setting permissions, and access control
- Queue configuration interface for triage rules, priority algorithms, workflow parameters, and business logic settings
- System settings management for service configurations, notification templates, integration endpoints, and preferences
- Audit logging tools for compliance monitoring, activity tracking, and security auditing
- Backup and recovery procedures, system health monitoring, maintenance tasks, and performance tuning options
- Examples of configuration workflows, administration procedures, and troubleshooting tools

The goal is to enable administrators to operate the system safely, efficiently, and in compliance with audit and security requirements.

## Project Structure
The administrator interface spans both frontend and backend layers:
- Frontend admin pages provide role-based navigation and configuration UIs
- Backend FastAPI exposes secure endpoints for authentication, account provisioning, queue operations, bed assignments, alerts, and notifications
- Data models and migrations define the schema for users, roles, queue policies, audits, and operational entities
- Security middleware enforces JWT-based authentication and authorization

```mermaid
graph TB
subgraph "Frontend"
A["Admin Dashboard<br/>/admin"]
B["Queue Config UI<br/>/admin/queue-config"]
C["RBAC & Proxy<br/>auth.ts / proxy.ts"]
end
subgraph "Backend API"
D["FastAPI App<br/>main.py"]
E["Routes<br/>/api/v1/*"]
F["Auth & Deps<br/>dependencies.py"]
G["Security<br/>security.py"]
H["Config<br/>config.py"]
end
subgraph "Data Layer"
I["Models<br/>entities.py"]
J["Repository<br/>emergency.py"]
K["Schema Migrations<br/>001_initial_ed_schema.sql"]
end
A --> C
B --> C
C --> D
D --> E
E --> F
E --> G
E --> H
E --> J
J --> I
I --> K
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [dependencies.py:24-64](file://backend/app/api/dependencies.py#L24-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [entities.py:35-274](file://backend/app/models/entities.py#L35-L274)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [dependencies.py:24-64](file://backend/app/api/dependencies.py#L24-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [entities.py:35-274](file://backend/app/models/entities.py#L35-L274)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)

## Core Components
- Admin dashboard: Role-based overview of staff, active patients, beds, and ED workspace links
- Queue configuration UI: Adjusts priority score parameters for triage prioritization
- Authentication and authorization: JWT-based login, token decoding, route protection, and RBAC policy enforcement
- Account provisioning: Secure endpoint to create accounts with role assignment and password hashing
- Queue operations: Create/update queue entries using queue policies; compute priority scores based on ESI and waiting time
- Bed management: Assign and transition bed assignments with state constraints and audit logging
- Alerts and notifications: Create alerts and notifications tied to visits and users
- Configuration: Centralized settings for app environment, database, JWT algorithm, and token expiry

**Section sources**
- [page.tsx (Admin Dashboard):32-191](file://frontend/src/app/admin/page.tsx#L32-L191)
- [page.tsx (Queue Config):9-89](file://frontend/src/app/admin/queue-config/page.tsx#L9-L89)
- [routes.py:49-95](file://backend/app/api/routes.py#L49-L95)
- [routes.py:254-281](file://backend/app/api/routes.py#L254-L281)
- [routes.py:284-330](file://backend/app/api/routes.py#L284-L330)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)

## Architecture Overview
The administrator interface integrates a Next.js frontend with a FastAPI backend. The frontend enforces client-side routing restrictions and displays administrative dashboards and configuration forms. The backend secures endpoints with JWT, validates requests, persists data via SQLAlchemy models, and logs critical actions.

```mermaid
sequenceDiagram
participant AdminUI as "Admin UI"
participant Proxy as "Next.js Proxy"
participant API as "FastAPI Routes"
participant Auth as "Auth Dependencies"
participant Sec as "Security"
participant Repo as "EmergencyRepository"
participant DB as "PostgreSQL"
AdminUI->>Proxy : Request protected route
Proxy->>Proxy : Check token & role (auth.ts)
Proxy-->>AdminUI : Redirect if unauthorized
AdminUI->>API : POST /api/v1/accounts (provisioning key)
API->>Auth : get_repository()
API->>Repo : create_account(payload)
Repo->>DB : Insert User + Account (hashed password)
Repo-->>API : Account created
API-->>AdminUI : 201 Created
AdminUI->>API : GET /api/v1/queue (protected)
API->>Auth : get_current_user()
Auth->>Sec : decode_access_token()
Sec-->>Auth : Claims {sub, username, role}
Auth->>Repo : get_authenticated_user(sub)
Repo-->>Auth : User object
Auth-->>API : CurrentUser
API->>Repo : list_queue(limit)
Repo->>DB : Query queue entries
DB-->>Repo : List
Repo-->>API : Queue list
API-->>AdminUI : 200 OK
```

**Diagram sources**
- [proxy.ts:11-34](file://frontend/src/proxy.ts#L11-L34)
- [auth.ts:64-87](file://frontend/src/lib/auth.ts#L64-L87)
- [routes.py:49-95](file://backend/app/api/routes.py#L49-L95)
- [routes.py:267-272](file://backend/app/api/routes.py#L267-L272)
- [dependencies.py:36-64](file://backend/app/api/dependencies.py#L36-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [emergency.py:107-130](file://backend/app/repositories/emergency.py#L107-L130)
- [emergency.py:375-429](file://backend/app/repositories/emergency.py#L375-L429)

## Detailed Component Analysis

### User Administration Tools
- Create accounts: Endpoint requires a provisioning key header for secure account creation; hashes passwords before storage; associates user with a role; records audit events
- Authenticate users: Login endpoint verifies credentials, issues JWT tokens with claims including role; handles configuration errors when JWT is not configured
- Access control: Protected routes enforce current user via bearer token; repository resolves user by subject claim and validates role consistency
- Roles and permissions: Role codes map to UI roles; RBAC policy restricts admin routes to admin role; sidebar navigation exposes admin-specific links

```mermaid
flowchart TD
Start(["Create Account"]) --> ValidateKey["Validate Provisioning Key Header"]
ValidateKey --> |Valid| LookupRole["Lookup Role by Code"]
LookupRole --> |Found| CreateUser["Create User Record"]
CreateUser --> HashPassword["Hash Password"]
HashPassword --> CreateAccount["Create Account Record"]
CreateAccount --> AuditLog["Audit ACCOUNT_CREATED"]
AuditLog --> Commit["Commit Transaction"]
Commit --> End(["Return Account"])
LookupRole --> |Not Found| ErrorRole["Resource Not Found"]
ValidateKey --> |Invalid| ErrorKey["Forbidden or Service Unavailable"]
```

**Diagram sources**
- [dependencies.py:67-83](file://backend/app/api/dependencies.py#L67-L83)
- [emergency.py:107-130](file://backend/app/repositories/emergency.py#L107-L130)
- [security.py:26-36](file://backend/app/core/security.py#L26-L36)

**Section sources**
- [routes.py:49-95](file://backend/app/api/routes.py#L49-L95)
- [dependencies.py:36-83](file://backend/app/api/dependencies.py#L36-L83)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [Sidebar.tsx:41-43](file://frontend/src/components/layouts/Sidebar.tsx#L41-L43)

### Queue Configuration Interface
- Priority score parameters: ESI weight, wait divisor, and wait threshold are adjustable in the admin UI
- Policy-driven scoring: Backend computes priority scores using queue policies that include ESI weight and waiting time weight; default formula combines ESI impact and waiting time contribution
- Workflow parameters: Queue entries track effective ESI, waiting seconds, reassessment due times, and status transitions

```mermaid
flowchart TD
Input(["Queue Entry Creation"]) --> LoadPolicy["Load Active Queue Policy"]
LoadPolicy --> ComputeScore{"Priority Score Provided?"}
ComputeScore --> |No| Formula["Score = (6 - ESI) * esi_weight + (waiting_seconds/60) * waiting_time_weight"]
ComputeScore --> |Yes| UseProvided["Use Provided Score"]
Formula --> Persist["Persist QueueEntry"]
UseProvided --> Persist
Persist --> UpdateVisit["Set Visit Status 'queued'"]
UpdateVisit --> Audit["Audit QUEUE_ENTRY_CREATED"]
Audit --> Done(["Return QueueEntry"])
```

**Diagram sources**
- [emergency.py:375-419](file://backend/app/repositories/emergency.py#L375-L419)
- [entities.py:180-204](file://backend/app/models/entities.py#L180-L204)

**Section sources**
- [page.tsx (Queue Config):9-89](file://frontend/src/app/admin/queue-config/page.tsx#L9-L89)
- [emergency.py:375-429](file://backend/app/repositories/emergency.py#L375-L429)
- [entities.py:180-204](file://backend/app/models/entities.py#L180-L204)

### System Settings Management
- Application configuration: Environment-based settings for app name, debug mode, JWT algorithm, token expiry, and PostgreSQL connection details
- Database URL construction: Safe URL building without interpolating secrets
- CORS and health endpoints: Middleware allows frontend origin; health router exposed for monitoring

```mermaid
classDiagram
class Settings {
+string app_name
+bool debug
+SecretStr secret_key
+int access_token_expire_minutes
+string jwt_algorithm
+string postgres_host
+int postgres_port
+string postgres_db
+string postgres_user
+SecretStr postgres_password
+string ai_model_path
+sqlalchemy.URL sqlalchemy_database_url()
}
```

**Diagram sources**
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)

**Section sources**
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [main.py:17-26](file://backend/app/main.py#L17-L26)

### Audit Logging Tools
- Audit event recording: Repository method adds AuditEvent records with actor, action, entity type, entity ID, visit context, and before/after states
- Critical actions audited: Account creation/login, patient contacts, assessments, AI predictions, clinical reviews, queue updates, bed assignments, alerts, notifications
- Schema support: Audit table includes JSONB fields for state snapshots and timestamps for compliance queries

```mermaid
flowchart TD
Action["Repository Action"] --> BuildEvent["Build AuditEvent"]
BuildEvent --> AddToSession["db.add(AuditEvent)"]
AddToSession --> Flush["db.flush()"]
Flush --> Commit["db.commit()"]
Commit --> Return["Return Result"]
```

**Diagram sources**
- [emergency.py:84-105](file://backend/app/repositories/emergency.py#L84-L105)
- [entities.py:263-274](file://backend/app/models/entities.py#L263-L274)
- [001_initial_ed_schema.sql:162-173](file://database/migrations/001_initial_ed_schema.sql#L162-L173)

**Section sources**
- [emergency.py:84-105](file://backend/app/repositories/emergency.py#L84-L105)
- [emergency.py:107-130](file://backend/app/repositories/emergency.py#L107-L130)
- [emergency.py:169-177](file://backend/app/repositories/emergency.py#L169-L177)
- [emergency.py:222-232](file://backend/app/repositories/emergency.py#L222-L232)
- [emergency.py:275-285](file://backend/app/repositories/emergency.py#L275-L285)
- [emergency.py:327-337](file://backend/app/repositories/emergency.py#L327-L337)
- [emergency.py:363-372](file://backend/app/repositories/emergency.py#L363-L372)
- [emergency.py:410-418](file://backend/app/repositories/emergency.py#L410-L418)
- [emergency.py:443-452](file://backend/app/repositories/emergency.py#L443-L452)
- [emergency.py:497-506](file://backend/app/repositories/emergency.py#L497-L506)
- [emergency.py:548-557](file://backend/app/repositories/emergency.py#L548-L557)
- [emergency.py:566-574](file://backend/app/repositories/emergency.py#L566-L574)
- [emergency.py:581-588](file://backend/app/repositories/emergency.py#L581-L588)

### Backup and Recovery Procedures
- Database schema: Migration defines core tables including roles, users, accounts, visits, queue entries, beds, assignments, alerts, notifications, and audit logs
- Integrity constraints: Unique indexes and foreign keys ensure referential integrity across entities
- Recovery considerations: Maintain migration history; back up PostgreSQL databases regularly; restore schema and seed data as needed

```mermaid
erDiagram
ROLES ||--o{ USERS : "role_id"
USERS ||--o{ ACCOUNTS : "user_id"
PATIENTS ||--o{ EMERGENCY_VISITS : "patient_id"
EMERGENCY_VISITS ||--o{ TRIAGE_ASSESSMENTS : "visit_id"
TRIAGE_ASSESSMENTS ||--o{ VITAL_SIGNS : "assessment_id"
EMERGENCY_VISITS ||--o{ QUEUE_ENTRIES : "visit_id"
BEDS ||--o{ BED_ASSIGNMENTS : "bed_id"
EMERGENCY_VISITS ||--o{ BED_ASSIGNMENTS : "visit_id"
EMERGENCY_VISITS ||--o{ ALERTS : "visit_id"
USERS ||--o{ NOTIFICATIONS : "user_id"
USERS ||--o{ AUDIT_EVENTS : "actor_id"
```

**Diagram sources**
- [001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)
- [entities.py:35-274](file://backend/app/models/entities.py#L35-L274)

**Section sources**
- [001_initial_ed_schema.sql:6-173](file://database/migrations/001_initial_ed_schema.sql#L6-L173)
- [entities.py:35-274](file://backend/app/models/entities.py#L35-L274)

### System Health Monitoring
- Health endpoint: Exposed under health router for service checks
- Root endpoint: Returns API metadata and docs link
- Exception handlers: Map domain errors to HTTP status codes; database errors return service unavailable responses

**Section sources**
- [main.py:25-58](file://backend/app/main.py#L25-L58)

### Maintenance Tasks and Performance Tuning
- Queue listing optimization: Limits and ordering by priority score and entry time
- Bed assignment concurrency: Uses row-level locking to prevent race conditions during assignment and transitions
- Indexes: Database indexes on frequently queried columns improve performance for queue and visit lookups

**Section sources**
- [routes.py:267-272](file://backend/app/api/routes.py#L267-L272)
- [emergency.py:464-507](file://backend/app/repositories/emergency.py#L464-L507)
- [emergency.py:509-559](file://backend/app/repositories/emergency.py#L509-L559)
- [001_initial_ed_schema.sql:112-149](file://database/migrations/001_initial_ed_schema.sql#L112-L149)

## Dependency Analysis
- Frontend dependencies:
  - Route protection uses auth utilities to determine required roles and redirect accordingly
  - Sidebar renders admin-specific navigation items
- Backend dependencies:
  - Routes depend on dependencies for repository injection and current user resolution
  - Security module provides password hashing and JWT token handling
  - Configuration module centralizes environment-based settings
  - Repository layer encapsulates data access and audit logging

```mermaid
graph LR
Front["Frontend Pages"] --> AuthLib["auth.ts"]
Front --> Sidebar["Sidebar.tsx"]
AuthLib --> Proxy["proxy.ts"]
Proxy --> API["FastAPI Routes"]
API --> Deps["dependencies.py"]
API --> Sec["security.py"]
API --> Conf["config.py"]
API --> Repo["emergency.py"]
Repo --> Models["entities.py"]
Models --> DB["PostgreSQL"]
```

**Diagram sources**
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [proxy.ts:11-34](file://frontend/src/proxy.ts#L11-L34)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [dependencies.py:24-64](file://backend/app/api/dependencies.py#L24-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [entities.py:35-274](file://backend/app/models/entities.py#L35-L274)

**Section sources**
- [auth.ts:53-87](file://frontend/src/lib/auth.ts#L53-L87)
- [proxy.ts:11-34](file://frontend/src/proxy.ts#L11-L34)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [dependencies.py:24-64](file://backend/app/api/dependencies.py#L24-L64)
- [security.py:46-84](file://backend/app/core/security.py#L46-L84)
- [config.py:15-57](file://backend/app/core/config.py#L15-L57)
- [emergency.py:66-591](file://backend/app/repositories/emergency.py#L66-L591)
- [entities.py:35-274](file://backend/app/models/entities.py#L35-L274)

## Performance Considerations
- Limit and offset pagination for patient and queue listings to avoid large result sets
- Ordering by priority score ensures efficient sorting for queue display
- Row-level locks on bed assignments prevent concurrent modifications and maintain consistency
- Database indexes on status and priority columns optimize query performance

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Authentication failures:
  - Missing or invalid bearer token results in unauthorized responses
  - Expired or malformed tokens raise authentication token errors
  - JWT configuration errors return service unavailable responses
- Provisioning errors:
  - Invalid or missing provisioning key returns forbidden or service unavailable
  - Role code not found raises resource not found
- Queue operations:
  - No matching queue policy results in resource not found
  - Invalid state transitions for bed assignments raise invalid state errors
- Database errors:
  - SQLAlchemy exceptions mapped to service unavailable responses

**Section sources**
- [dependencies.py:28-64](file://backend/app/api/dependencies.py#L28-L64)
- [security.py:39-84](file://backend/app/core/security.py#L39-L84)
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [emergency.py:375-429](file://backend/app/repositories/emergency.py#L375-L429)
- [emergency.py:509-559](file://backend/app/repositories/emergency.py#L509-L559)
- [main.py:29-58](file://backend/app/main.py#L29-L58)

## Conclusion
The administrator interface provides robust tools for user management, queue configuration, system settings, and audit logging. Administrators can securely provision accounts, adjust triage priorities, monitor system health, and maintain compliance through detailed audit trails. Proper use of RBAC, JWT authentication, and repository-layer validations ensures safe and consistent operations. For optimal performance, leverage pagination, indexing, and concurrency controls provided by the backend and database layers.

[No sources needed since this section summarizes without analyzing specific files]