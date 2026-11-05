---
name: docker-devops
description: "Containerize applications and manage Dockerfiles, Compose, networking, volumes, health checks, and deployment readiness."
---

# Docker & DevOps

## Inspect before changing
Check existing Dockerfile(s), Compose files, .dockerignore, runtime versions, entrypoints, ports, health checks, volumes, and deployment environment. Preserve existing workflows unless asked to replace them.

## Dockerfile
- Prefer supported, pinned base-image versions and multi-stage builds where they reduce image size or isolate build tooling.
- Use a non-root runtime user when feasible.
- Copy dependency manifests first to improve build caching; copy only required files.
- Add a `.dockerignore` that excludes `.git`, local dependencies, build outputs, `.env` files, credentials, and unrelated artifacts.
- Never bake secrets into image layers or build arguments. Use runtime secrets/environment configuration.
- Ensure the process handles termination signals and exits with meaningful status codes.

## Docker Compose
- Define clear service boundaries, internal networking, persistent volumes, and health checks.
- Use service DNS names inside Compose; `localhost` inside a container refers to that container.
- Use `depends_on` with health conditions when supported, but still implement application-level connection retries.
- Persist database data with a named volume and document backup/restore.
- Do not publish database ports publicly unless explicitly required.
- Separate development overrides from production configuration where appropriate.

## Troubleshooting
Check container status, logs, exit codes, environment variable presence (not secret values), DNS, port bindings, health checks, filesystem permissions, and network reachability. Rebuild only when needed and explain what is being reset.

## Verification
Run build and Compose config validation. Smoke-test service health, application startup, database connectivity, migrations, and shutdown. Never claim deployment succeeded without evidence.
