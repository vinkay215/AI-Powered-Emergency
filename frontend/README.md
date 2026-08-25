# Frontend – Next.js + TypeScript + Tailwind + shadcn/ui

Thư mục này sẵn sàng để khởi tạo Next.js App Router.

## Cấu trúc dự kiến

```text
frontend/
├── public/
├── src/
│   ├── app/           # App Router (pages & layouts)
│   ├── components/    # UI components (incl. shadcn/ui)
│   ├── features/      # Feature modules (triage, queue, beds)
│   ├── layouts/       # Shared layouts
│   ├── hooks/
│   ├── services/      # API clients
│   ├── types/
│   ├── utils/
│   └── assets/
├── tests/
├── package.json
└── Dockerfile
```

## Khởi tạo (Sprint 0)

```bash
# Từ thư mục gốc repo — nếu frontend chưa có package.json:
npx create-next-app@latest frontend --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm

cd frontend
npx shadcn@latest init
npx shadcn@latest add button card input form table
npm run dev
```

> Nếu thư mục `frontend/` đã tồn tại, `create-next-app` có thể hỏi ghi đè — giữ cấu trúc `src/` hiện có và chỉ thêm file Next.js cần thiết.

## Env

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```
