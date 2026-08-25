# Frontend – Next.js + TypeScript + Tailwind + shadcn/ui

## Stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS v4
- shadcn/ui (base-nova)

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
```
