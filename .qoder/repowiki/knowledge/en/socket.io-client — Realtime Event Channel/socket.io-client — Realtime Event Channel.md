---
kind: external_dependency
name: socket.io-client — Realtime Event Channel
slug: socket-io-client
category: external_dependency
category_hints:
    - framework_behavior
    - sdk_real_api
scope:
    - '**'
---

The frontend maintains a **single shared socket.io connection** with ref-counting (`lib/realtime/socket-client.ts`) and centralizes event handling in `components/realtime-alerts.tsx`, subscribed once at the root layout. It consumes events `alert:new`, `ai:prediction_ready`, `queue:updated`, `bed:updated` and invalidates TanStack Query cache accordingly; when the backend WS is unavailable the UI falls back to polling. The backend currently has no WebSocket endpoint implemented yet — the realtime layer is wired but waits for server-side support.

- Confirm exact event names and payload shapes against the eventual backend WebSocket spec before wiring production traffic.