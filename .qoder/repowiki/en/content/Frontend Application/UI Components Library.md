# UI Components Library

<cite>
**Referenced Files in This Document**
- [button.tsx](file://frontend/src/components/ui/button.tsx)
- [input.tsx](file://frontend/src/components/ui/input.tsx)
- [textarea.tsx](file://frontend/src/components/ui/textarea.tsx)
- [label.tsx](file://frontend/src/components/ui/label.tsx)
- [card.tsx](file://frontend/src/components/ui/card.tsx)
- [table.tsx](file://frontend/src/components/ui/table.tsx)
- [esi-badge.tsx](file://frontend/src/components/esi-badge.tsx)
- [bed-badge.tsx](file://frontend/src/components/bed-badge.tsx)
- [wait-time-badge.tsx](file://frontend/src/components/wait-time-badge.tsx)
- [status-indicators.tsx](file://frontend/src/components/status-indicators.tsx)
- [queue-targets.ts](file://frontend/src/lib/queue-targets.ts)
- [utils.ts](file://frontend/src/lib/utils.ts)
- [index.ts](file://frontend/src/types/index.ts)
- [globals.css](file://frontend/src/app/globals.css)
- [app-shell.tsx](file://frontend/src/components/layouts/app-shell.tsx)
- [package.json](file://frontend/package.json)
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
This document describes the custom UI component library built with Tailwind CSS and React for an Emergency Department (ED) application. It covers base components (buttons, inputs, cards, tables, form elements), healthcare-specific components (ESI badges, bed indicators, wait time displays, status indicators), design system principles (colors, typography, spacing), composition patterns, prop interfaces, accessibility, responsive behavior, cross-browser considerations, usage examples, styling guidelines, and best practices for extending the library consistently.

## Project Structure
The UI library lives under frontend/src/components with a clear separation:
- Base primitives in components/ui (Button, Input, Textarea, Label, Card, Table).
- Healthcare domain components in components (esi-badge, bed-badge, wait-time-badge, status-indicators).
- Shared utilities and types in lib and types.
- Global theme and tokens in app/globals.css.
- Application shell in components/layouts for consistent page structure.

```mermaid
graph TB
subgraph "Base UI"
B["Button"]
I["Input"]
T["Textarea"]
L["Label"]
C["Card"]
TB["Table"]
end
subgraph "Healthcare Components"
ESI["EsiBadge"]
BED["BedBadge"]
WT["WaitTimeBadge"]
SI["Status Indicators"]
end
subgraph "Shared"
U["utils.ts (cn)"]
Q["queue-targets.ts"]
TY["types/index.ts"]
G["globals.css (tokens)"]
end
subgraph "Layout"
AS["AppShell"]
end
B --> U
I --> U
T --> U
L --> U
C --> U
TB --> U
ESI --> TY
ESI --> G
BED --> U
WT --> Q
WT --> TY
SI --> U
AS --> B
AS --> C
```

**Diagram sources**
- [button.tsx:1-59](file://frontend/src/components/ui/button.tsx#L1-L59)
- [input.tsx:1-21](file://frontend/src/components/ui/input.tsx#L1-L21)
- [textarea.tsx:1-19](file://frontend/src/components/ui/textarea.tsx#L1-L19)
- [label.tsx:1-21](file://frontend/src/components/ui/label.tsx#L1-L21)
- [card.tsx:1-104](file://frontend/src/components/ui/card.tsx#L1-L104)
- [table.tsx:1-117](file://frontend/src/components/ui/table.tsx#L1-L117)
- [esi-badge.tsx:1-41](file://frontend/src/components/esi-badge.tsx#L1-L41)
- [bed-badge.tsx:1-37](file://frontend/src/components/bed-badge.tsx#L1-L37)
- [wait-time-badge.tsx:1-60](file://frontend/src/components/wait-time-badge.tsx#L1-L60)
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)
- [utils.ts:1-7](file://frontend/src/lib/utils.ts#L1-L7)
- [index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)
- [globals.css:1-175](file://frontend/src/app/globals.css#L1-L175)
- [app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)

**Section sources**
- [globals.css:1-175](file://frontend/src/app/globals.css#L1-L175)
- [package.json:1-57](file://frontend/package.json#L1-L57)

## Core Components
The base layer provides accessible, composable primitives styled with Tailwind and class-variance-authority variants where applicable.

- Button
  - Variants: default, outline, secondary, ghost, destructive, link.
  - Sizes: default, xs, sm, lg, icon, icon-xs, icon-sm, icon-lg.
  - Focus, disabled, and invalid states are handled via Tailwind classes and ARIA attributes.
  - Uses a utility to merge classes safely.

- Input
  - Full-width input with focus ring, placeholder styling, disabled state, and invalid state support.
  - Integrates with Base UI primitives for robust behavior.

- Textarea
  - Resizable textarea with consistent focus and invalid states; aligns with Input styling.

- Label
  - Accessible label with alignment and disabled state handling; pairs well with Input/Textarea.

- Card
  - Composed of Card, CardHeader, CardTitle, CardDescription, CardAction, CardContent, CardFooter.
  - Supports size variants and internal spacing via CSS variables.
  - Provides semantic grouping for content blocks.

- Table
  - Containerized table with header/body/footer, row hover/selection states, and caption support.
  - Responsive horizontal scrolling container.

Accessibility highlights:
- Focus rings and visible outlines on interactive elements.
- ARIA-invalid support for form validation feedback.
- Semantic HTML structure for screen readers.

Responsive behavior:
- Fluid widths and adaptive sizing.
- Mobile-friendly touch targets and text sizes.

Cross-browser notes:
- Uses standard CSS features and Tailwind utilities; includes safe-area padding in layout.

**Section sources**
- [button.tsx:1-59](file://frontend/src/components/ui/button.tsx#L1-L59)
- [input.tsx:1-21](file://frontend/src/components/ui/input.tsx#L1-L21)
- [textarea.tsx:1-19](file://frontend/src/components/ui/textarea.tsx#L1-L19)
- [label.tsx:1-21](file://frontend/src/components/ui/label.tsx#L1-L21)
- [card.tsx:1-104](file://frontend/src/components/ui/card.tsx#L1-L104)
- [table.tsx:1-117](file://frontend/src/components/ui/table.tsx#L1-L117)
- [utils.ts:1-7](file://frontend/src/lib/utils.ts#L1-L7)

## Architecture Overview
The component architecture separates concerns into:
- Base UI primitives that are generic and reusable.
- Domain-specific components that compose primitives and apply clinical semantics.
- Shared utilities and types for consistency across the app.
- Global theme tokens for colors, typography, and radii.

```mermaid
graph LR
G["globals.css<br/>Theme tokens"] --> P["Primitives<br/>(Button, Input, Card, Table)"]
P --> D["Domain Components<br/>(EsiBadge, BedBadge, WaitTimeBadge, Status Indicators)"]
T["types/index.ts"] --> D
Q["queue-targets.ts"] --> D
U["utils.ts (cn)"] --> P
U --> D
L["AppShell"] --> P
L --> D
```

**Diagram sources**
- [globals.css:1-175](file://frontend/src/app/globals.css#L1-L175)
- [button.tsx:1-59](file://frontend/src/components/ui/button.tsx#L1-L59)
- [input.tsx:1-21](file://frontend/src/components/ui/input.tsx#L1-L21)
- [card.tsx:1-104](file://frontend/src/components/ui/card.tsx#L1-L104)
- [table.tsx:1-117](file://frontend/src/components/ui/table.tsx#L1-L117)
- [esi-badge.tsx:1-41](file://frontend/src/components/esi-badge.tsx#L1-L41)
- [bed-badge.tsx:1-37](file://frontend/src/components/bed-badge.tsx#L1-L37)
- [wait-time-badge.tsx:1-60](file://frontend/src/components/wait-time-badge.tsx#L1-L60)
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)
- [utils.ts:1-7](file://frontend/src/lib/utils.ts#L1-L7)
- [index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)
- [app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)

## Detailed Component Analysis

### Design System Principles
- Color palette: Clinical teal primary with muted mist surfaces; urgent red for critical states; ESI levels mapped to distinct chart colors.
- Typography: Sans-serif headings and body; monospace for code/data; consistent scale via Tailwind utilities.
- Spacing and radius: Centralized via CSS variables; card spacing uses a variable for consistent gaps.
- Tokens: All semantic colors and radii are defined as CSS variables and mapped into Tailwind theme.

Usage guidance:
- Use semantic tokens (primary, background, foreground, border, destructive) instead of hard-coded colors.
- Prefer component props for variant/size control rather than ad-hoc classes.

**Section sources**
- [globals.css:7-102](file://frontend/src/app/globals.css#L7-L102)

### Button
- Purpose: Primary action trigger with multiple visual variants and sizes.
- Props: variant, size, className, plus all native button attributes via Base UI.
- States: hover, focus-visible, active, disabled, aria-invalid.
- Composition: Wraps Base UI Button and merges styles with cn.

Best practices:
- Choose variant based on hierarchy (default for primary actions, outline/ghost for secondary).
- Use icon sizes for compact controls.

**Section sources**
- [button.tsx:1-59](file://frontend/src/components/ui/button.tsx#L1-L59)

### Input and Textarea
- Purpose: Data entry fields with consistent focus, disabled, and invalid states.
- Props: Standard HTML input/textarea props; type for Input; className for overrides.
- Accessibility: Proper labels via Label; invalid state communicates errors visually.

Best practices:
- Always pair with Label for accessibility.
- Use Textarea for multi-line notes; Input for single-line values.

**Section sources**
- [input.tsx:1-21](file://frontend/src/components/ui/input.tsx#L1-L21)
- [textarea.tsx:1-19](file://frontend/src/components/ui/textarea.tsx#L1-L19)
- [label.tsx:1-21](file://frontend/src/components/ui/label.tsx#L1-L21)

### Card
- Purpose: Content container with header, title, description, action area, content, and footer.
- Props: size ("default" | "sm"), className, and standard div props.
- Composition: Multiple subcomponents enable flexible layouts while maintaining consistent spacing and borders.

Best practices:
- Use CardHeader + CardTitle + CardDescription for structured content.
- Place actions in CardAction for aligned placement.

**Section sources**
- [card.tsx:1-104](file://frontend/src/components/ui/card.tsx#L1-L104)

### Table
- Purpose: Tabular data display with header/body/footer, rows, cells, and captions.
- Props: Standard table element props per subcomponent; className for customization.
- Behavior: Hover and selection states; responsive container with horizontal scroll.

Best practices:
- Use TableCaption for context.
- Keep columns narrow and avoid excessive wrapping by using appropriate cell content.

**Section sources**
- [table.tsx:1-117](file://frontend/src/components/ui/table.tsx#L1-L117)

### ESI Badge
- Purpose: Displays Emergency Severity Index level with color-coded styling and optional compact mode.
- Props: level (1–5), compact (boolean), className.
- Styling: Maps ESI level to CSS variables for background and text color.

Usage example:
- Show full label in lists; use compact mode in dense grids or badges.

**Section sources**
- [esi-badge.tsx:1-41](file://frontend/src/components/esi-badge.tsx#L1-L41)
- [index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)
- [globals.css:51-92](file://frontend/src/app/globals.css#L51-L92)

### Bed Badge
- Purpose: Indicates assigned bed or unassigned state with distinct visuals.
- Props: bedId (optional string), compact (boolean), className.
- Behavior: If no bedId, shows a dashed placeholder; otherwise shows bed identifier or formatted label.

Usage example:
- Compact mode for tight spaces; full label for detailed views.

**Section sources**
- [bed-badge.tsx:1-37](file://frontend/src/components/bed-badge.tsx#L1-L37)

### Wait Time Badge
- Purpose: Shows current wait time against ESI-based targets and indicates urgency.
- Props: esi (1–5), waitMinutes (number), showTarget (boolean), className.
- Logic: Evaluates wait status (immediate, on_track, at_risk, breached) and renders appropriate style and text.

Algorithm flow:

```mermaid
flowchart TD
Start(["Render WaitTimeBadge"]) --> Eval["Evaluate wait status<br/>using ESI and waitMinutes"]
Eval --> Immediate{"ESI == 1?"}
Immediate --> |Yes| RenderImmediate["Show 'Immediate' style"]
Immediate --> |No| CheckBreached{"waitMinutes >= target?"}
CheckBreached --> |Yes| RenderBreached["Show 'Breached' style<br/>with over-by minutes"]
CheckBreached --> |No| CheckRisk{"waitMinutes >= 80% of target?"}
CheckRisk --> |Yes| RenderAtRisk["Show 'At risk' style"]
CheckRisk --> |No| RenderOnTrack["Show 'On track' style"]
RenderImmediate --> End(["Done"])
RenderBreached --> End
RenderAtRisk --> End
RenderOnTrack --> End
```

**Diagram sources**
- [wait-time-badge.tsx:1-60](file://frontend/src/components/wait-time-badge.tsx#L1-L60)
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)

**Section sources**
- [wait-time-badge.tsx:1-60](file://frontend/src/components/wait-time-badge.tsx#L1-L60)
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)
- [index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)

### Status Indicators
- RealtimeStatusPill: Shows WebSocket connection status with dot indicator and tooltip.
- BackendStatusPill: Shows backend API health via polling with dot indicator and tooltip.
- Both use consistent pill styling and responsive text visibility.

Usage example:
- Place in header or dashboard to provide operational awareness.

**Section sources**
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)

### App Shell
- Purpose: Unified layout providing Header, Sidebar, and PageContainer for authenticated pages.
- Props: role, title, subtitle, children, actions.
- Layout: Uses global clinical surface and safe-area padding for mobile devices.

Best practices:
- Wrap all authenticated routes with AppShell for consistent UX.

**Section sources**
- [app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)

## Dependency Analysis
Key dependencies and relationships:
- Base UI primitives depend on shared utils (cn) for class merging.
- Healthcare components depend on types and queue-targets for domain logic.
- Theme tokens in globals.css drive consistent styling across components.
- App shell composes primitives and domain components for page-level layout.

```mermaid
graph TB
Utils["utils.ts"] --> Primitives["UI Primitives"]
Types["types/index.ts"] --> Domain["Domain Components"]
Queue["queue-targets.ts"] --> Domain
Theme["globals.css"] --> Primitives
Theme --> Domain
Shell["app-shell.tsx"] --> Primitives
Shell --> Domain
```

**Diagram sources**
- [utils.ts:1-7](file://frontend/src/lib/utils.ts#L1-L7)
- [index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)
- [queue-targets.ts:1-79](file://frontend/src/lib/queue-targets.ts#L1-L79)
- [globals.css:1-175](file://frontend/src/app/globals.css#L1-L175)
- [app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)

**Section sources**
- [package.json:20-38](file://frontend/package.json#L20-L38)

## Performance Considerations
- Prefer lightweight components and avoid unnecessary re-renders by memoizing derived values when needed.
- Use compact modes for dense data views to reduce layout shifts.
- Leverage Tailwind’s utility-first approach to minimize CSS bloat.
- For real-time updates, rely on existing WebSocket/polling patterns without adding heavy listeners.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid form state not reflected: Ensure aria-invalid is set and use destructive styles for error states.
- Inconsistent spacing: Use Card’s internal spacing variables and avoid overriding with arbitrary values.
- Wait badge incorrect status: Verify ESI value and waitMinutes; check evaluateWait logic thresholds.
- Realtime/API status misleading: Confirm WebSocket availability and backend health endpoint responses.

**Section sources**
- [input.tsx:1-21](file://frontend/src/components/ui/input.tsx#L1-L21)
- [textarea.tsx:1-19](file://frontend/src/components/ui/textarea.tsx#L1-L19)
- [wait-time-badge.tsx:1-60](file://frontend/src/components/wait-time-badge.tsx#L1-L60)
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)

## Conclusion
This component library provides a cohesive, accessible, and clinically themed UI foundation for the ED application. Base primitives ensure consistency and reusability, while healthcare-specific components encapsulate domain logic like ESI evaluation and wait-time monitoring. The design system centralizes tokens and patterns, enabling scalable extension and maintainable code. Follow the guidelines below to extend the library responsibly.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Prop Interfaces Summary
- Button: variant, size, className, plus native button props.
- Input: type, className, plus native input props.
- Textarea: className, plus native textarea props.
- Label: className, plus native label props.
- Card: size ("default" | "sm"), className, plus native div props.
- Table subcomponents: className, plus respective native table element props.
- EsiBadge: level (1–5), compact (boolean), className.
- BedBadge: bedId (string?), compact (boolean), className.
- WaitTimeBadge: esi (1–5), waitMinutes (number), showTarget (boolean), className.
- Status Indicators: no additional props beyond inherited; rely on hooks/services.

**Section sources**
- [button.tsx:1-59](file://frontend/src/components/ui/button.tsx#L1-L59)
- [input.tsx:1-21](file://frontend/src/components/ui/input.tsx#L1-L21)
- [textarea.tsx:1-19](file://frontend/src/components/ui/textarea.tsx#L1-L19)
- [label.tsx:1-21](file://frontend/src/components/ui/label.tsx#L1-L21)
- [card.tsx:1-104](file://frontend/src/components/ui/card.tsx#L1-L104)
- [table.tsx:1-117](file://frontend/src/components/ui/table.tsx#L1-L117)
- [esi-badge.tsx:1-41](file://frontend/src/components/esi-badge.tsx#L1-L41)
- [bed-badge.tsx:1-37](file://frontend/src/components/bed-badge.tsx#L1-L37)
- [wait-time-badge.tsx:1-60](file://frontend/src/components/wait-time-badge.tsx#L1-L60)
- [status-indicators.tsx:1-84](file://frontend/src/components/status-indicators.tsx#L1-L84)

### Usage Examples
- Button: Use default variant for primary actions; outline/ghost for secondary; destructive for danger actions.
- Form: Pair Input/Textarea with Label; handle validation via aria-invalid and destructive styles.
- Cards: Compose CardHeader, CardTitle, CardDescription, CardContent, CardAction, CardFooter for structured content.
- Tables: Use TableHeader/TableBody/TableFooter with TableRow/TableCell; add TableCaption for context.
- ESI Badge: Display full label in patient lists; compact in dense grids.
- Bed Badge: Show assigned bed ID or formatted label; fallback to unassigned placeholder.
- Wait Time Badge: Pass ESI and waitMinutes; toggle showTarget to include/exclude target minutes.
- Status Indicators: Place in header to show realtime and API status.

[No sources needed since this section provides general guidance]

### Accessibility Checklist
- Provide descriptive labels for all inputs.
- Maintain visible focus indicators.
- Communicate errors with aria-invalid and clear messages.
- Ensure sufficient color contrast for text and icons.
- Use semantic HTML elements for better screen reader support.

[No sources needed since this section provides general guidance]

### Responsive and Cross-Browser Notes
- Use fluid layouts and responsive utilities; AppShell applies safe-area padding for mobile.
- Touch targets sized appropriately for mobile interactions.
- Avoid non-standard CSS features; rely on Tailwind utilities and widely supported properties.

**Section sources**
- [app-shell.tsx:1-47](file://frontend/src/components/layouts/app-shell.tsx#L1-L47)

### Extending the Library
Guidelines for new components:
- Derive from base primitives when possible; avoid duplicating styles.
- Use cn for class merging; prefer props for variants/sizes.
- Align with design tokens in globals.css; do not hard-code colors or spacing.
- Add TypeScript props with clear types; reuse shared types from types/index.ts.
- Include accessibility attributes and keyboard interaction patterns.
- Test responsiveness and edge cases (disabled, invalid, empty states).

**Section sources**
- [globals.css:1-175](file://frontend/src/app/globals.css#L1-L175)
- [index.ts:1-77](file://frontend/src/types/index.ts#L1-L77)
- [utils.ts:1-7](file://frontend/src/lib/utils.ts#L1-L7)