---
name: nextjs-app-router
description: "Build and maintain production-quality Next.js applications using App Router, React, TypeScript, server/client boundaries, routing, caching, and server APIs."
---

# Next.js App Router

## First inspect
- Check the installed Next.js and React versions in package.json and the lockfile.
- Determine whether the repository uses App Router (`app/`) or Pages Router (`pages/`). Do not migrate routers unless requested.
- Inspect existing styling, data-fetching, auth, and error-handling conventions.

## Implementation
- Prefer Server Components by default. Add `'use client'` only when browser APIs, local interaction state, or client-only hooks are required.
- Keep database access, secrets, privileged SDKs, and server-only logic out of client bundles.
- Use Route Handlers for HTTP endpoints and Server Actions for suitable form/mutation workflows, following existing project conventions.
- Validate all untrusted input on the server. Authentication is not authorization: check resource-level permissions for every protected operation.
- Use `loading.tsx`, `error.tsx`, `not-found.tsx`, and Suspense boundaries where they improve user experience.
- Avoid unnecessary client-side fetching, waterfalls, duplicated requests, and broad client components.
- Configure caching and revalidation deliberately. Do not cache user-specific or permission-sensitive responses publicly.
- Use metadata APIs, semantic HTML, keyboard accessibility, responsive layouts, and optimized image/font loading.
- Keep route handlers' status codes and response shapes consistent with existing API contracts.

## Verification
- Run the project's lint, typecheck, tests, and production build when available.
- Test direct navigation, refresh/deep links, loading/error states, auth boundaries, and mobile layout.
- Verify the installed Next.js version's documentation before using version-specific APIs.
