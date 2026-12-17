# Codex Full-Stack Skills Pack

A curated, repository-first skill pack for Codex covering Next.js, frontend, backend APIs, SQL databases, Docker/DevOps, and testing/code review.

## Install (Windows PowerShell)

1. Extract this ZIP.
2. Copy the `skills` folder into your project's `.agents` folder, so the result is `.agents/skills/<skill-name>/SKILL.md`.
3. Or install globally by copying each skill folder to `$HOME\.codex\skills\` (usually `C:\Users\<you>\.codex\skills\`).
4. Restart Codex or start a new task.

Example project structure:

```text
your-project/
  .agents/
    skills/
      fullstack-engineer/SKILL.md
      nextjs-app-router/SKILL.md
      frontend-engineering/SKILL.md
      backend-api-engineering/SKILL.md
      sql-database-engineering/SKILL.md
      docker-devops/SKILL.md
      testing-code-review/SKILL.md
```

## Use in Codex

Ask Codex to use a skill by name, for example:
- `$fullstack-engineer Inspect this repository and implement the requested feature end-to-end.`
- `$nextjs-app-router Fix this Next.js App Router issue.`
- `$sql-database-engineering Review the schema and optimize the slow query.`
- `$docker-devops Diagnose the Docker Compose startup failure.`

Codex can also select relevant skills based on their descriptions, depending on the client/version. Explicitly naming a skill makes the intent clear.

## Included skills

- `fullstack-engineer` — cross-layer coordination and repository workflow
- `nextjs-app-router` — Next.js App Router and server/client boundaries
- `frontend-engineering` — UI, accessibility, responsiveness, and performance
- `backend-api-engineering` — API design, validation, auth, security, debugging
- `sql-database-engineering` — relational schemas, SQL, migrations, indexes
- `docker-devops` — Dockerfile, Compose, networking, health checks
- `testing-code-review` — test strategy, regression checks, review

## Important

This is a curated set of original, portable `SKILL.md` instruction files inspired by common engineering workflows and relevant public skill catalogs. It is not an official SkillsLLM export and does not contain every skill listed on skillsllm.com. Review skills and source code before granting agents access to credentials, production systems, or destructive operations.
