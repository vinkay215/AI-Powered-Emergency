# Coding Standards

**Project:** AI-Powered Emergency / TriageFlow ED  
**Document:** 12 — Coding Standards  
**Audience:** All project contributors  
**Language:** English  
**Status:** Project standard; update this document when the stack or agreed workflow changes.

> The section numbers below follow the requested document outline (11.1–11.6). The document itself is deliverable 12.

## 11.1 Introduction and Scope

### Purpose

These standards make the codebase consistent, reviewable, secure, and maintainable across backend, frontend, web, database, and delivery work. They apply to production code, tests, scripts, migrations, configuration, and documentation committed to this repository.

### Project stack and source of truth

- **Backend:** Python 3.13, FastAPI, Pydantic 2, SQLAlchemy 2, Alembic, and pytest. SQLite is used by default for local development; PostgreSQL is also supported.
- **Frontend:** TypeScript with strict type checking, Next.js 16, React 19, ESLint 9, and Tailwind CSS 4.
- **Runtime versions:** Follow `.python-version`, `.nvmrc`, and the package manager/lockfile declared in `frontend/package.json`.
- Follow the current implementation and active configuration first. Some older documents describe earlier schemas or workflows; verify them against the code before applying them.

### Team ownership

The team-members slide assigns the following responsibilities. Ownership identifies the primary contact; it does not remove the team's shared review responsibility.

| Member | Project role | Coding-standard responsibility |
|---|---|---|
| Le Tien Danh | Backend & Frontend Developer | Implement and review assigned backend/frontend changes; follow shared standards. |
| Nguyen Van Hieu | Backend & Frontend Developer | Implement and review assigned backend/frontend changes; follow shared standards. |
| Le Hai Dang | Team Leader / Scrum Master | Coordinate the sprint and reviews, track standard adoption, and resolve workflow questions. |
| Nguyen Quoc Vinh | Backend & Frontend Developer | Implement and review assigned backend/frontend changes; follow shared standards. |
| Nguyen Huy Tai | Backend & Frontend Developer | Implement and review assigned backend/frontend changes; follow shared standards. |

All members are responsible for secure handling of patient and staff information, clear code, and reporting uncertainty in clinical workflows. AI-generated triage output must never be presented as a confirmed clinical decision; preserve the human review and override flow.

## 11.2 Backend Coding Standards

### Naming

| Element | Convention | Example |
|---|---|---|
| Python files and packages | `snake_case` | `account_security.py`, `triage/` |
| Variables and functions | `snake_case`; use verbs for actions | `visit_id`, `load_patient()` |
| Classes and Pydantic/SQLAlchemy models | `PascalCase` | `PatientCreate`, `TriageService` |
| Constants | `UPPER_SNAKE_CASE` | `DEFAULT_PAGE_SIZE` |
| Private implementation detail | Leading underscore where appropriate | `_validate_input()` |
| Database tables and columns | `snake_case` | `emergency_visits`, `created_at` |

Use descriptive names that reflect the domain. Do not abbreviate clinical terms unless the abbreviation is established in the project (for example, ESI).

### Organization and formatting

- Keep HTTP routing and protocol concerns in API endpoints; put reusable business rules in services; keep persistence access in repositories or the established data-access layer; define request/response validation in schemas.
- Keep modules cohesive. Avoid circular imports, broad wildcard imports, and one-letter names outside short comprehensions or mathematical code.
- Use type annotations on public functions and service boundaries. Prefer explicit return types for reusable functions.
- The repository's Ruff configuration sets a 120-character line limit and enables `E4`, `E7`, `E9`, and `F`. Do not assume unconfigured style rules are enforced automatically.
- Keep secrets, environment-specific settings, and patient data out of source code, logs, fixtures, and commits.

### Validation, errors, and security

- Validate external input at the API boundary with Pydantic schemas and explicit constraints. Validate business invariants in the service layer as well; never rely on frontend validation alone.
- Return deliberate HTTP status codes and safe, consistent error responses. Do not expose stack traces, SQL, credentials, tokens, or internal exception details to clients.
- Catch exceptions only when the code can add context, translate the error, recover safely, or roll back. Log unexpected failures with a request/correlation identifier and without sensitive payloads.
- Use SQLAlchemy bound parameters and ORM operations; never interpolate untrusted input into SQL. Use transactions for multi-step operations and make rollback behavior clear.
- Enforce authentication and authorization on the backend for every protected operation. Hash passwords with the project's approved password-hashing implementation; never store plaintext credentials.
- Protect secrets with environment configuration. Do not commit `.env`, private keys, access tokens, or real patient data.
- For clinical workflow changes, preserve auditability and distinguish model suggestions from human-confirmed decisions.

### Example: validated endpoint and service boundary

```python
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

router = APIRouter()


class VitalSignsInput(BaseModel):
    heart_rate: int = Field(gt=0, le=300)
    spo2: int = Field(ge=0, le=100)


@router.post("/visits/{visit_id}/vital-signs", status_code=status.HTTP_201_CREATED)
def record_vital_signs(
    visit_id: UUID,
    payload: VitalSignsInput,
    db: Session = Depends(get_db),
):
    visit = get_visit(db, visit_id)
    if visit is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visit not found")

    return vital_signs_service.record(db, visit=visit, payload=payload)
```

Keep the example aligned with actual project dependency names when adapting it; it illustrates the separation of validation, HTTP handling, and business logic.

## 11.3 Frontend Coding Standards

### Naming and structure

| Element | Convention | Example |
|---|---|---|
| React components and component types | `PascalCase` | `PatientSummary`, `PatientSummaryProps` |
| Functions, variables, hooks | `camelCase`; hooks start with `use` | `formatVisitDate`, `useEdRealtime` |
| Constants | `UPPER_SNAKE_CASE` for module-wide fixed values | `MAX_QUEUE_SIZE` |
| Types and interfaces | `PascalCase`; prefer domain-specific names | `VisitSummary`, `ApiError` |
| Route directories and URL segments | lowercase, hyphenated when multiple words | `forgot-password/` |
| Component files | Follow the containing feature's existing pattern consistently | `patient-summary.tsx` |

- Keep route entry points thin. Put reusable interface elements in `components/`, domain-specific functionality in `features/`, shared API helpers in `lib/` or `services/`, and shared types in `types/` as appropriate to the existing structure.
- Prefer small components with clear props. Avoid duplicating business rules across pages.
- Use the `@/*` alias for imports rooted at `frontend/src` where it improves readability; avoid long chains of relative `../../` imports.

### Type safety, state, and forms

- Keep TypeScript strict. Avoid `any`; use `unknown` and narrow it when the shape is not known.
- Validate server-bound form data with the project's schema-based validation pattern. Display field-level errors and preserve accessible labels and descriptions.
- Treat API responses as untrusted input. Handle loading, empty, success, and error states explicitly.
- Keep secrets and backend-only URLs out of client components and `NEXT_PUBLIC_*` variables. Route sensitive backend calls through server-side code and preserve the project's httpOnly session model.
- Do not use browser storage for access tokens. Follow the existing authentication/session approach.

### Example: typed component with explicit states

```tsx
type PatientSummaryProps = {
  patientName: string;
  visitCode: string;
};

export function PatientSummary({ patientName, visitCode }: PatientSummaryProps) {
  return (
    <section aria-label="Patient summary">
      <h2>{patientName}</h2>
      <p>Visit: {visitCode}</p>
    </section>
  );
}
```

## 11.4 Web Development Standards

- Use semantic HTML elements and a logical heading hierarchy. Every interactive control must have an accessible name and visible keyboard focus.
- Support keyboard navigation, readable contrast, responsive layouts, and meaningful labels for form errors. Do not communicate status by color alone.
- Render user-provided text as text. Avoid unsafe HTML injection; if rich HTML is essential, sanitize it with an approved library.
- Keep browser-visible configuration non-secret. Enforce authorization and input validation on the server even when the UI hides unavailable actions.
- Avoid logging patient identifiers or clinical details in browser consoles, analytics, URLs, or error notifications.
- Preserve safe defaults and confirmation steps for consequential actions. Make AI predictions visually distinct from clinician-confirmed assessments.
- Use the established design tokens and shared components instead of introducing one-off styles for common controls.

## 11.5 Database, Git Workflow and CI/CD Standards

### Database and migrations

- Use `snake_case` for database identifiers. Use explicit primary keys, foreign keys, uniqueness and check constraints for enforceable invariants.
- Define schema changes through reviewed migrations; do not change a shared database manually and leave the repository schema behind.
- Prefer additive, backward-compatible migrations. For a breaking change, use a staged migration (add, backfill, switch application, remove obsolete structure later).
- Use transactions for related writes. Add indexes to support demonstrated query patterns and verify that migrations work against the supported database engines.
- Never put real patient data in seed files or tests. Use synthetic fixtures and isolated test databases.

### Git workflow

- Create a focused branch for each contribution. The team handoff guide uses `contribution/<name>` branches (for example, `contribution/vinh`, `contribution/danh`, `contribution/tai`) and an integration branch `integration/team-update`; follow the active sprint's agreed branch plan.
- Do not commit directly to shared integration or target branches. Submit changes through a pull request to the agreed target branch (`Developer` in the current team handoff guide).
- Use imperative, specific commit subjects. Where a change is part of the five-member handoff batches, preserve the format in `COMMIT_GUIDE_5_MEMBERS.md` (for example, `chore: update project files Vinh 1/5`). Otherwise use a concise type prefix such as `feat:`, `fix:`, `docs:`, `refactor:`, or `test:`.
- Keep commits focused. Review `git diff --check` and the staged diff before committing; never stage unrelated files, `.env`, build outputs, or local databases.
- Pull/rebase or merge from the agreed integration branch before requesting final review, and resolve conflicts without discarding another member's work.

### Review and merge gates

Before opening a pull request:

1. Confirm the change matches the issue, design, and API/data contracts.
2. Run the checks relevant to changed code and record any check that could not run.
3. Inspect the complete diff for secrets, generated files, unrelated edits, accessibility issues, and patient-data exposure.
4. Describe user-visible behavior, schema/configuration impact, and manual follow-up in the pull request.

Before merge, require at least one review from a teammate other than the author, resolve all blocking comments, and ensure required CI checks pass. Changes to authentication, authorization, patient data, clinical workflow, or migrations should receive review from the relevant backend/database owner and the Team Leader/Scrum Master or designated reviewer.

### CI checks and current repository configuration

- **Backend:** run the configured Ruff checks (when Ruff is installed), backend tests, and application import/startup checks.
- **Frontend:** run `npm run lint` and a production build; run TypeScript checking where the project script/configuration supports it.
- **Database:** validate migrations against an isolated database and run relevant integration tests when a schema or persistence path changes.
- **Pull request:** run all required CI jobs on the proposed merge target before merge.

The current `.github/workflows/ci.yml` is older than the runtime declarations: it selects Python 3.12 and Node 20, while `.python-version`/`.nvmrc` and the frontend package engines describe newer runtimes. It also runs a limited backend test selection. The frontend package currently defines `lint` but no `check-types` script. Align the workflow with the declared runtime and required merge checks as a separate CI maintenance change; do not claim a check passed unless it actually ran.

### Example: safe database session handling

```python
def create_visit(db: Session, payload: VisitCreate) -> Visit:
    visit = Visit(**payload.model_dump())
    try:
        db.add(visit)
        db.commit()
        db.refresh(visit)
    except IntegrityError:
        db.rollback()
        raise
    return visit
```

Translate known constraint failures into a safe domain/API error at the appropriate boundary; do not return raw database messages to the client.

## 11.6 Coding-Standard References

Project references:

- [Project overview and developer commands](../README.md)
- [Backend setup and API conventions](../backend/README.md)
- [Frontend setup](../frontend/README.md)
- [Five-member Git handoff guide](../COMMIT_GUIDE_5_MEMBERS.md)
- [Database schema documentation](database/DATABASE_SCHEMA.md)
- [API documentation](api/API_DOCUMENTATION.md)
- [CI workflow](../.github/workflows/ci.yml)
- [Backend Ruff and pytest configuration](../backend/pyproject.toml)
- [Frontend package scripts and runtime requirements](../frontend/package.json)
- Team member roles and ownership from the “Team Members & Defense Ownership” slide supplied with the request.

External references:

- [PEP 8 — Style Guide for Python Code](https://peps.python.org/pep-0008/)
- [FastAPI documentation](https://fastapi.tiangolo.com/)
- [Pydantic documentation](https://docs.pydantic.dev/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/)
- [React documentation](https://react.dev/learn)
- [Next.js documentation](https://nextjs.org/docs)
- [OWASP Application Security Verification Standard](https://owasp.org/www-project-application-security-verification-standard/)
- [Conventional Commits](https://www.conventionalcommits.org/)

