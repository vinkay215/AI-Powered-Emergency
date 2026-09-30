# Model Deployment and Monitoring

<cite>
**Referenced Files in This Document**
- [ci.yml](file://.github/workflows/ci.yml)
- [cd.yml](file://.github/workflows/cd.yml)
- [Dockerfile](file://backend/Dockerfile)
- [docker-compose.yml](file://docker-compose.yml)
- [main.py](file://backend/app/main.py)
- [routes.py](file://backend/app/api/routes.py)
- [emergency.py](file://backend/app/repositories/emergency.py)
- [emergency.py (schemas)](file://backend/app/schemas/emergency.py)
- [entities.py](file://backend/app/models/entities.py)
- [README.md (AI)](file://ai/README.md)
- [DEPLOYMENT.md](file://docs/deployment/DEPLOYMENT.md)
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
This document describes the production deployment pipeline for ML models in the AI-Powered Emergency project, focusing on containerization, API serving, model versioning, A/B testing strategies, rollback procedures, monitoring, CI/CD integration, registry management, environment consistency, security, privacy, and audit logging. It synthesizes the existing backend FastAPI service, Docker artifacts, GitHub Actions workflows, and data models to provide a practical blueprint for deploying and operating ML-enabled services safely at scale.

## Project Structure
The repository is organized into:
- Backend: FastAPI application with REST endpoints, repositories, schemas, and models
- Frontend: Next.js UI (not analyzed here)
- AI: ML training, evaluation, preprocessing, and artifact storage conventions
- Database: SQL migrations and seed data
- DevOps: Docker Compose for local orchestration, GitHub Actions for CI/CD
- Docs: Placeholder deployment and architecture docs

```mermaid
graph TB
subgraph "CI/CD"
CI[".github/workflows/ci.yml"]
CD[".github/workflows/cd.yml"]
end
subgraph "Container Runtime"
DC["docker-compose.yml"]
DF["backend/Dockerfile"]
end
subgraph "Backend Service"
App["backend/app/main.py"]
Routes["backend/app/api/routes.py"]
Repo["backend/app/repositories/emergency.py"]
Schemas["backend/app/schemas/emergency.py"]
Models["backend/app/models/entities.py"]
end
subgraph "ML Artifacts"
AIReadme["ai/README.md"]
end
CI --> DC
CD --> DC
DC --> DF
DC --> App
App --> Routes
Routes --> Repo
Repo --> Models
Repo --> Schemas
AIReadme -.-> Routes
```

**Diagram sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [routes.py:1-334](file://backend/app/api/routes.py#L1-L334)
- [emergency.py:1-591](file://backend/app/repositories/emergency.py#L1-L591)
- [emergency.py (schemas):1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [entities.py:136-148](file://backend/app/models/entities.py#L136-L148)
- [README.md (AI):1-23](file://ai/README.md#L1-L23)

**Section sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [main.py:1-64](file://backend/app/main.py#L1-L64)
- [routes.py:1-334](file://backend/app/api/routes.py#L1-L334)
- [emergency.py:1-591](file://backend/app/repositories/emergency.py#L1-L591)
- [emergency.py (schemas):1-403](file://backend/app/schemas/emergency.py#L1-L403)
- [entities.py:136-148](file://backend/app/models/entities.py#L136-L148)
- [README.md (AI):1-23](file://ai/README.md#L1-L23)

## Core Components
- API server: FastAPI app with CORS, health and v1 routers, global exception handling, and root endpoint.
- Endpoints: Authentication, patient/visit/assessment CRUD, queue management, bed assignments, alerts, notifications, and model-related operations.
- Repository layer: Transactional access, domain error types, audit logging helper, and business rules enforcement.
- Data models: SQLAlchemy entities including model versions and predictions; Pydantic schemas for request/response validation.
- Containerization: Python slim image, dependency install, uvicorn entrypoint.
- Orchestration: docker-compose for local dev with env-driven configuration and hot reload.
- CI/CD: GitHub Actions for backend import checks and tests; placeholder CD pipeline for releases.

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [routes.py:49-95](file://backend/app/api/routes.py#L49-L95)
- [routes.py:216-238](file://backend/app/api/routes.py#L216-L238)
- [emergency.py:66-105](file://backend/app/repositories/emergency.py#L66-L105)
- [emergency.py:297-339](file://backend/app/repositories/emergency.py#L297-L339)
- [emergency.py (schemas):235-284](file://backend/app/schemas/emergency.py#L235-L284)
- [entities.py:136-148](file://backend/app/models/entities.py#L136-L148)
- [Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [ci.yml:10-27](file://.github/workflows/ci.yml#L10-L27)
- [cd.yml:9-15](file://.github/workflows/cd.yml#L9-L15)

## Architecture Overview
The system exposes a REST API that orchestrates emergency department workflows and integrates ML predictions via explicit model versioning. Predictions are persisted with input snapshots, confidence, latency, and optional XAI explanations. The API enforces readiness constraints before allowing inference submissions.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "FastAPI Router"
participant Repo as "EmergencyRepository"
participant DB as "PostgreSQL"
Client->>API : POST /api/v1/triage-assessments/{id}/ai-predictions
API->>Repo : create_prediction(assessment_id, payload)
Repo->>DB : Validate assessment exists and ready_for_inference
Repo->>DB : Validate model_version_id exists
Repo->>DB : Insert AiPrediction with status succeeded
Repo-->>API : Prediction object
API-->>Client : 201 Created + prediction
```

**Diagram sources**
- [routes.py:228-238](file://backend/app/api/routes.py#L228-L238)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [emergency.py (schemas):252-284](file://backend/app/schemas/emergency.py#L252-L284)

## Detailed Component Analysis

### Model Versioning and Registry
- ModelVersion entity stores metadata about each model artifact: name, version, algorithm, training dataset, dataset version, artifact URI, SHA-256 checksum, lifecycle status, activation timestamp, and creation time.
- The API exposes an endpoint to register new model versions, which is audited and persisted.
- Status values include draft, validated, active, retired, failed to support lifecycle management.

```mermaid
classDiagram
class ModelVersion {
+UUID model_version_id
+string model_name
+string version
+string algorithm
+string training_dataset
+string dataset_version
+string artifact_uri
+string artifact_sha256
+string status
+datetime activated_at
+datetime created_at
}
```

**Diagram sources**
- [entities.py:136-148](file://backend/app/models/entities.py#L136-L148)
- [emergency.py (schemas):235-249](file://backend/app/schemas/emergency.py#L235-L249)
- [routes.py:216-225](file://backend/app/api/routes.py#L216-L225)
- [emergency.py:297-304](file://backend/app/repositories/emergency.py#L297-L304)

**Section sources**
- [entities.py:136-148](file://backend/app/models/entities.py#L136-L148)
- [emergency.py (schemas):235-249](file://backend/app/schemas/emergency.py#L235-L249)
- [routes.py:216-225](file://backend/app/api/routes.py#L216-L225)
- [emergency.py:297-304](file://backend/app/repositories/emergency.py#L297-L304)

### Inference Readiness and Prediction Storage
- Assessments must have complete, valid vital-sign snapshots to be considered ready for inference.
- When creating an AI prediction, the repository validates assessment readiness and existence of the referenced model version, then persists the prediction with status succeeded and timestamps.

```mermaid
flowchart TD
Start(["Create AI Prediction"]) --> CheckAssessment["Validate assessment exists"]
CheckAssessment --> Ready{"ready_for_inference?"}
Ready -- No --> ErrorReady["Reject: incomplete or invalid vitals"]
Ready -- Yes --> CheckModel["Validate model_version_id exists"]
CheckModel -- No --> ErrorModel["Reject: model not found"]
CheckModel -- Yes --> Persist["Insert prediction with status succeeded"]
Persist --> Return(["Return prediction"])
ErrorReady --> Return
ErrorModel --> Return
```

**Diagram sources**
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [emergency.py (schemas):252-284](file://backend/app/schemas/emergency.py#L252-L284)

**Section sources**
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [emergency.py (schemas):252-284](file://backend/app/schemas/emergency.py#L252-L284)

### API Serving and Containerization
- The FastAPI app registers CORS middleware, includes health and v1 routers, and defines global exception handlers for domain errors and database issues.
- The Dockerfile builds a minimal Python image, installs dependencies from requirements.txt, copies source code, exposes port 8000, and runs uvicorn bound to all interfaces.
- docker-compose configures environment variables for Postgres connectivity, enables development reload, and maps ports.

```mermaid
graph LR
Client["HTTP Client"] --> |REST| API["FastAPI App"]
API --> |Routes| Router["/api/v1/*"]
Router --> Repo["Repository Layer"]
Repo --> DB["PostgreSQL"]
API --> |Health| Health["/health"]
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)

### CI/CD Integration
- CI triggers on push/PR to main, Developer, and Stagging branches. It sets up Python 3.12, installs backend dependencies, performs an import check, and runs authentication and inference readiness tests.
- CD is currently a placeholder triggered by tags, intended for future release automation.

```mermaid
sequenceDiagram
participant GH as "GitHub"
participant CI as "Actions CI"
participant BE as "Backend Env"
GH->>CI : Push/PR event
CI->>BE : Install deps and run import check
CI->>BE : Run unit tests
CI-->>GH : Pass/Fail status
```

**Diagram sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

**Section sources**
- [ci.yml:1-47](file://.github/workflows/ci.yml#L1-L47)
- [cd.yml:1-16](file://.github/workflows/cd.yml#L1-L16)

### Scaling Strategies
- Horizontal scaling: Deploy multiple replicas of the FastAPI container behind a load balancer. Statelessness of the API allows easy replication.
- Vertical scaling: Increase CPU/memory limits per replica based on observed latency and throughput.
- Caching: Introduce read-through caches for frequent reads (e.g., beds list) to reduce DB load.
- Async I/O: Leverage FastAPI’s async capabilities for non-blocking operations where applicable.
- Connection pooling: Tune database connection pool size to match replica count and workload.

[No sources needed since this section provides general guidance]

### Model Versioning, A/B Testing, and Rollback Procedures
- Model registry: Use the ModelVersion table to track artifacts, checksums, and lifecycle states. Enforce immutability via artifact_uri and artifact_sha256.
- A/B testing: Route traffic to different model versions using a routing strategy keyed by model_version_id. For example, maintain two active versions and split requests by client header or feature flag. Record latency_ms and outcomes per prediction to compare performance.
- Rollback: Switch back to a previous validated version by updating routing logic to point to the prior model_version_id. Maintain audit logs for all changes.

```mermaid
flowchart TD
Start(["New Model Version"]) --> Register["Register version in registry"]
Register --> Validate["Run validation suite"]
Validate --> |Pass| Promote["Promote to active"]
Validate --> |Fail| Retire["Mark as failed"]
Promote --> AB["Enable A/B routing"]
AB --> Monitor["Monitor metrics"]
Monitor --> |Degradation| Rollback["Switch to previous active version"]
Rollback --> Audit["Audit change"]
```

**Diagram sources**
- [routes.py:216-225](file://backend/app/api/routes.py#L216-L225)
- [emergency.py:297-304](file://backend/app/repositories/emergency.py#L297-L304)
- [emergency.py (schemas):235-249](file://backend/app/schemas/emergency.py#L235-L249)

**Section sources**
- [routes.py:216-225](file://backend/app/api/routes.py#L216-L225)
- [emergency.py:297-304](file://backend/app/repositories/emergency.py#L297-L304)
- [emergency.py (schemas):235-249](file://backend/app/schemas/emergency.py#L235-L249)

### Monitoring Systems
- Latency tracking: Persist latency_ms in predictions to measure inference duration.
- Accuracy and degradation: Store clinical reviews to compare AI predictions against final decisions; compute drift over time by analyzing override rates and outcome distributions.
- Operational metrics: Expose health endpoints and integrate with external observability tools to capture request rates, error rates, and p95/p99 latencies.
- Alerts: Use the Alert entity to trigger operational or clinical alerts based on thresholds.

```mermaid
graph TB
Pred["AiPrediction"] --> Lat["latency_ms"]
Pred --> Review["ClinicalReview"]
Review --> Metrics["Accuracy & Drift Metrics"]
API["FastAPI"] --> Health["/health"]
API --> Obs["Observability Platform"]
```

**Diagram sources**
- [emergency.py (schemas):252-284](file://backend/app/schemas/emergency.py#L252-L284)
- [emergency.py (schemas):286-306](file://backend/app/schemas/emergency.py#L286-L306)
- [main.py:25-26](file://backend/app/main.py#L25-L26)

**Section sources**
- [emergency.py (schemas):252-284](file://backend/app/schemas/emergency.py#L252-L284)
- [emergency.py (schemas):286-306](file://backend/app/schemas/emergency.py#L286-L306)
- [main.py:25-26](file://backend/app/main.py#L25-L26)

### CI/CD for Automated Model Testing, Validation, and Deployment
- CI: Validates imports and runs backend tests related to authentication and inference readiness.
- CD: Placeholder workflow for tag-triggered deployments; extend to build images, run integration tests, and deploy to staging/production environments.

**Section sources**
- [ci.yml:10-27](file://.github/workflows/ci.yml#L10-L27)
- [cd.yml:9-15](file://.github/workflows/cd.yml#L9-L15)

### Model Registry Management, Dependency Tracking, and Environment Consistency
- Registry management: Use ModelVersion entries to track model lineage, dataset references, and artifact integrity via SHA-256.
- Dependency tracking: Pin Python dependencies in requirements.txt; ensure Docker image uses the same base image and Python version as CI.
- Environment consistency: docker-compose centralizes environment variables for Postgres and app settings; use .env files to manage secrets and configuration across dev/staging/prod.

**Section sources**
- [entities.py:136-148](file://backend/app/models/entities.py#L136-L148)
- [Dockerfile:1-16](file://backend/Dockerfile#L1-L16)
- [docker-compose.yml:1-52](file://docker-compose.yml#L1-L52)
- [ci.yml:17-23](file://.github/workflows/ci.yml#L17-L23)

### Security Considerations, Data Privacy Compliance, and Audit Logging
- Security:
  - JWT-based authentication flow with token issuance and protected routes.
  - Global exception handlers standardize error responses and avoid leaking internals.
  - CORS configured for frontend origin during development.
- Data privacy:
  - Patient records include deidentification flags; avoid committing sensitive datasets or production models containing PII.
  - Input snapshots stored with predictions should be sanitized according to policy.
- Audit logging:
  - Repository-level _audit helper records actor, action, entity type, IDs, visit context, and before/after state changes for key operations.
  - Ensure audit logs are retained and protected per regulatory requirements.

**Section sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [main.py:29-58](file://backend/app/main.py#L29-L58)
- [emergency.py:84-105](file://backend/app/repositories/emergency.py#L84-L105)
- [emergency.py:107-155](file://backend/app/repositories/emergency.py#L107-L155)
- [README.md (AI):22-23](file://ai/README.md#L22-L23)

## Dependency Analysis
The backend depends on:
- FastAPI for routing and middleware
- SQLAlchemy for ORM and transactions
- Pydantic for schema validation
- PostgreSQL for persistence
- Uvicorn for ASGI server runtime
- GitHub Actions for CI/CD

```mermaid
graph TB
FastAPI["FastAPI"] --> Router["API Router"]
Router --> Repo["Repository"]
Repo --> SQLAlchemy["SQLAlchemy"]
SQLAlchemy --> DB["PostgreSQL"]
FastAPI --> Uvicorn["Uvicorn"]
CI["GitHub Actions CI"] --> Tests["Unit Tests"]
```

**Diagram sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [emergency.py:1-31](file://backend/app/repositories/emergency.py#L1-L31)
- [ci.yml:10-27](file://.github/workflows/ci.yml#L10-L27)

**Section sources**
- [main.py:11-26](file://backend/app/main.py#L11-L26)
- [routes.py:45-46](file://backend/app/api/routes.py#L45-L46)
- [emergency.py:1-31](file://backend/app/repositories/emergency.py#L1-L31)
- [ci.yml:10-27](file://.github/workflows/ci.yml#L10-L27)

## Performance Considerations
- Keep inference payloads small and validate inputs early to reduce processing overhead.
- Use connection pooling and tune pool sizes relative to replica counts.
- Cache frequently accessed reference data (e.g., beds, policies).
- Monitor latency_ms and set SLOs; alert on p95/p99 breaches.
- Scale horizontally when CPU-bound inference tasks increase latency.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures: Verify JWT configuration and credentials; check 401 responses and headers.
- Inference rejected due to incomplete vitals: Ensure assessments have complete, valid vital-sign snapshots before submitting predictions.
- Model version not found: Confirm model_version_id exists and is active; verify registry entries.
- Database unavailability: Handle 503 responses from global handler; retry with backoff.

**Section sources**
- [routes.py:62-95](file://backend/app/api/routes.py#L62-L95)
- [emergency.py:306-339](file://backend/app/repositories/emergency.py#L306-L339)
- [main.py:53-58](file://backend/app/main.py#L53-L58)

## Conclusion
The project provides a solid foundation for deploying ML models in production through a well-structured FastAPI service, robust model versioning, and CI/CD scaffolding. By extending the CD pipeline, implementing A/B routing, and integrating comprehensive monitoring and auditing, teams can safely operate ML-enabled services with strong governance, traceability, and reliability.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Deployment Checklist
- Build and test containers locally with docker-compose
- Validate CI passes on feature branches
- Register model versions with artifact URIs and checksums
- Promote validated models to active and enable A/B routing
- Configure observability and alerting for latency and error rates
- Perform rollback drills and document procedures

[No sources needed since this section provides general guidance]