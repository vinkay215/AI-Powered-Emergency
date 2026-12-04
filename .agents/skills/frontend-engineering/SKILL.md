---
name: frontend-engineering
description: "Implement clean, accessible, responsive React and TypeScript interfaces with robust states and performance."
---

# Frontend Engineering

## Design principles
- Inspect current UI components, tokens, fonts, and screenshots before redesigning.
- Preserve the product's visual language. Prefer clear hierarchy, spacing, typography, and restrained color over decorative borders, gradients, or excessive cards.
- Reuse existing components and design tokens; avoid introducing duplicate component systems.
- Use semantic HTML, visible focus states, keyboard support, accessible labels, and adequate contrast.
- Support narrow screens and long localized text without clipping or overlap.

## Interaction states
For each async interaction, consider idle, loading, success, empty, and error states. Prevent duplicate submissions and show actionable errors.
- Keep forms controlled consistently and validate both client-side and server-side.
- Avoid layout shifts; reserve space for async content when practical.
- Use optimistic updates only when rollback/error handling is clear.

## Performance
- Find the cause before optimizing: measure render churn, bundle size, network waterfalls, and oversized assets.
- Avoid unnecessary state, effects, rerenders, and duplicated data fetching.
- Paginate or virtualize large collections when justified.
- Use framework image/font optimization and dynamic imports for genuinely heavy client-only features.
- Do not sacrifice accessibility or correctness for micro-optimizations.

## Review
Check overflow, overlapping text/icons, inconsistent spacing, dead controls, console errors, responsive behavior, loading states, and regressions to existing flows.
