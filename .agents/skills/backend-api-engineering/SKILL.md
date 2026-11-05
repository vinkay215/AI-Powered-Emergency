---
name: backend-api-engineering
description: "Design, implement, debug, and secure backend services and APIs including validation, authentication, authorization, errors, and observability."
---

# Backend API Engineering

## Repository-first approach
Identify runtime/framework, route registration, middleware, schemas, service/repository layers, auth provider, error format, logging, and tests before editing.

## API design
- Keep transport handlers thin; put reusable business rules in appropriate service/domain modules.
- Validate path, query, headers, and body at the trust boundary using the project's validation library.
- Define stable request/response schemas and appropriate HTTP status codes.
- Make errors predictable without leaking stack traces, internal SQL, secrets, or sensitive account existence.
- Use pagination and bounded limits for potentially large result sets.
- Consider timeouts, retries, rate limits, idempotency, and request size limits for the endpoint's risk profile.
- Use transactions and idempotent handling where retries could duplicate side effects.

## Security
- Authenticate requests and separately authorize the specific action/resource.
- Apply least privilege and deny by default for protected operations.
- Never trust user IDs, roles, prices, ownership, or permissions supplied by the client without server-side verification.
- Store passwords with a modern password-hashing algorithm and suitable parameters; never store plaintext.
- Use secure cookie settings for cookie sessions; protect cookie-authenticated mutations against CSRF as appropriate.
- Do not hardcode secrets or commit `.env` files. Validate required environment variables at startup.
- Use parameterized SQL/ORM APIs; avoid shell injection, path traversal, SSRF, and unsafe deserialization.
- Redact credentials, authorization headers, cookies, and personal data from logs.

## Debugging and verification
Reproduce the failure, inspect logs and request/response details, trace middleware and dependencies, identify the root cause, add a regression test, then rerun relevant checks. Never mask a real error with a fake success response.
