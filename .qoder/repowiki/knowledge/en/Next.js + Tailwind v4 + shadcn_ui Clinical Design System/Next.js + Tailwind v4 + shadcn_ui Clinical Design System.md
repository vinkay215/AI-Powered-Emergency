---
kind: frontend_style
name: Next.js + Tailwind v4 + shadcn/ui Clinical Design System
category: frontend_style
scope:
    - '**'
source_files:
    - frontend/package.json
    - frontend/postcss.config.mjs
    - frontend/components.json
    - frontend/src/app/globals.css
    - frontend/src/app/layout.tsx
    - frontend/src/components/ui/button.tsx
    - frontend/src/components/ui/card.tsx
    - frontend/src/components/layouts/Sidebar.tsx
    - frontend/src/app/login/Login.module.css
---

## What system/approach is used

The frontend (`frontend/`) is a Next.js App Router application styled with **Tailwind CSS v4** (via `@tailwindcss/postcss`), the **shadcn/ui** component library configured in `base-nova` style, and **Base UI** primitives. Visual identity is implemented as CSS custom properties (design tokens) in `src/app/globals.css`, defining a clinical emergency palette centered on teal (`--teal: #0f6b6d`) with ESI severity colors (`--esi-1` through `--esi-5`). Animations come from the `tw-animate-css` package and are exposed via utility classes like `.animate-rise`, `.animate-fade`. Icons are provided by `lucide-react`. The project uses `class-variance-authority` + `clsx` + `tailwind-merge` to compose variant-driven components.

## Key files and packages

- `frontend/package.json` — declares dependencies: `next`, `react`, `tailwindcss ^4`, `@tailwindcss/postcss ^4`, `shadcn ^4`, `@base-ui/react`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `tw-animate-css`, plus `vitest` for tests.
- `frontend/postcss.config.mjs` — registers only `@tailwindcss/postcss` as the PostCSS plugin.
- `frontend/components.json` — shadcn/ui configuration: `style: base-nova`, `rsc: true`, `tsx: true`, `baseColor: neutral`, `cssVariables: true`, `iconLibrary: lucide`, aliases mapping `@/components/ui`, `@/lib/utils`, etc.
- `frontend/src/app/globals.css` — single source of truth for design tokens: imports Tailwind, `tw-animate-css`, and `shadcn/tailwind.css`; defines an `@theme inline` block mapping semantic tokens (`--color-primary`, `--color-card`, chart series, sidebar tokens, radius scale); defines `:root` variables implementing a clinical palette; sets base layer typography and body styles; adds custom utilities (`.clinical-surface`, `.hero-grid`) and keyframe animations.
- `frontend/src/app/layout.tsx` — root layout that applies `font-sans`, `antialiased`, wraps providers (`QueryProvider`, `AuthProvider`, `BedProvider`, `RealtimeAlerts`), and sets viewport metadata including `themeColor: #eef5f5`.
- `frontend/src/components/ui/*` — shadcn-generated primitive wrappers (`button.tsx`, `card.tsx`, `input.tsx`, `label.tsx`, `table.tsx`, `textarea.tsx`, `ErrorState.tsx`, `LoadingState.tsx`) built on Base UI primitives and styled via CVA variants.
- `frontend/src/components/layouts/Sidebar.tsx` — role-based navigation shell using glassmorphism (`backdrop-blur-md`, `bg-[color-mix(...)]`) and CSS variable tokens for borders and text color.
- `frontend/src/app/login/Login.module.css` — one page-level CSS module alongside Tailwind usage elsewhere, showing mixed styling approaches.

## Architecture and conventions

1. **Token-first theme**: All colors, fonts, radii, and spacing are declared as CSS custom properties under `:root` and re-exported into Tailwind's theme via `@theme inline`. Components reference semantic tokens (`bg-primary`, `text-muted-foreground`, `border-border`, `ring-ring`) rather than hard-coded hex values. This centralizes the clinical brand (teal primary, urgent red destructive, ESI chart colors) in one file.
2. **shadcn/ui primitives**: Reusable UI atoms live in `src/components/ui/` and are generated/configured via shadcn. They wrap `@base-ui/react` primitives and expose typed variants through `class-variance-authority`. Pages compose these primitives instead of writing ad-hoc markup.
3. **Utility composition pattern**: Component classes are composed with `cn()` (from `@/lib/utils`, which merges `clsx` and `tailwind-merge`) so that callers can override or extend default class strings without duplication.
4. **Role-based visual shells**: Layouts such as `Sidebar.tsx` use CSS variables and Tailwind utilities to implement collapsible, glassmorphic side panels. Navigation links are data-driven from a `ROLE_NAV` map keyed by `UserRole`, keeping visual structure consistent across nurse/doctor/manager/admin roles.
5. **Scoped CSS modules where needed**: A few pages (e.g., `login/Login.module.css`, `admin/page.module.css`) still use CSS modules alongside Tailwind, indicating a transitional or exception-based approach rather than a strict rule.
6. **Animations as named utilities**: Custom keyframes (`rise`, `fade`) are defined at the bottom of `globals.css` and consumed via `.animate-rise`, `.animate-rise-delay`, `.animate-fade` utility classes, keeping animation logic declarative and reusable.
7. **Responsive strategy**: Tailwind's responsive prefixes are used throughout (e.g., `hidden md:flex` in Sidebar). No separate media-query stylesheet exists; responsiveness is handled entirely through Tailwind utilities.

## Conventions and constraints

- **Styling stack is fixed**: Tailwind v4 via `@tailwindcss/postcss` is the only PostCSS plugin; no Sass/Less/Stylus is configured. Any new styles must go through Tailwind utilities or CSS custom properties in `globals.css`.
- **Design tokens live in one place**: New colors, fonts, radii, or semantic tokens should be added as CSS variables under `:root` and mapped into the `@theme inline` block so they are available as Tailwind utilities.
- **Components derive from shadcn/ui**: New interactive primitives should be added via shadcn (as seen in `components/ui/`) and wrapped with CVA variants, not duplicated inline.
- **Iconography via Lucide**: All icons are imported from `lucide-react` and sized with Tailwind utilities (`size-4`, `size-5`); no SVG sprites or icon font files are used.
- **Dark mode via class strategy**: A `dark` custom variant is declared (`@custom-variant dark (&:is(.dark *));`) in `globals.css`, implying dark mode is toggled by adding a `.dark` class on the root element.
- **Page-level CSS modules are exceptions**: Only two page-scoped CSS modules exist (`Login.module.css`, `admin/page.module.css`); the convention is to prefer Tailwind utilities and shadcn components over per-page CSS modules.