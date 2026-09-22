# Frontend – Next.js + TypeScript + Tailwind + shadcn/ui

## Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS v4
- shadcn/ui (base-nova)
- TanStack Query v5 (server state)
- socket.io-client (realtime) + sonner (toast)
- Vitest + React Testing Library (unit test)

## Chạy local

```bash
cd frontend
npm install
npm run dev
```

Mở http://localhost:3000

## Thêm component shadcn

```bash
npx shadcn@latest add dialog select badge
```

## Cấu trúc

```text
frontend/
├── src/
│   ├── app/              # App Router
│   ├── components/ui/    # shadcn components
│   ├── features/
│   ├── hooks/
│   ├── layouts/
│   ├── lib/utils.ts
│   ├── services/
│   └── types/
├── components.json
└── package.json
```

## Env

File `.env.local` (đã ignore bởi git):

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
# Tuỳ chọn — override URL WebSocket realtime (mặc định dùng NEXT_PUBLIC_API_URL)
NEXT_PUBLIC_WS_URL=http://localhost:8000
```

## Scripts

```bash
npm run dev           # dev server
npm run build         # production build
npm run lint          # eslint
npm run typecheck     # tsc --noEmit
npm run test          # vitest (chạy 1 lần)
npm run test:watch    # vitest watch
npm run generate:api  # sinh type từ OpenAPI backend (backend phải chạy ở :8000)
```

## Data layer & realtime

- **Server state**: `src/services/queries.ts` khai báo query keys + hook
  (`useApiQueue`, `useApiBeds`, `useApiHealth`, …) với polling làm cơ chế
  dự phòng khi chưa có WebSocket, và các mutation hook (`useCreatePatient`,
  `useSaveAiPrediction`, …) tự invalidate cache.
- **Realtime**: `src/lib/realtime/socket-client.ts` là socket.io **singleton**
  (ref-counting) dùng chung toàn app. `src/components/realtime-alerts.tsx`
  mount một lần ở root layout, quy mọi sự kiện (`alert:new`,
  `ai:prediction_ready`, `queue:updated`, `bed:updated`) về toast tập trung +
  invalidate cache. Header hiển thị trạng thái WS/API qua `status-indicators`.
  Backend chưa bật WS thì UI tự degrade sang polling, không crash.
- **Prototype state**: các trang vẫn chạy trên `src/lib/bed-store.tsx`
  (localStorage + mock data) để demo được mà không cần backend.

## XAI & hàng đợi

- `src/components/xai/shap-waterfall.tsx`: biểu đồ SHAP waterfall (thuần CSS)
  dùng ở các màn hình bác sĩ (`/doctor`, `/doctor/ed-stays/[stayId]`).
- `src/lib/queue-targets.ts` + `src/components/wait-time-badge.tsx`: mục tiêu
  thời gian chờ theo mức ESI (1:0, 2:15, 3:60, 4:120, 5:240 phút) với các
  trạng thái `immediate` / `on_track` / `at_risk` (≥80%) / `breached`.

## Test

Test nằm ở `frontend/tests/` (Vitest + jsdom). `tests/setup.ts` nạp
`@testing-library/jest-dom` và tự `cleanup` sau mỗi test (Vitest không bật
globals).
