# Database

Thư mục quản lý schema và dữ liệu mẫu cho PostgreSQL — **phạm vi Khoa Cấp cứu (ED)**.

## Cấu trúc

| Thư mục | Mục đích |
|---------|----------|
| `migrations/` | Migration schema SQL |
| `seed/` | Seed roles, giường ED G01–G20, tài khoản demo |
| `scripts/` | Script tiện ích (backup, reset, check) |

## Kết nối

```env
DATABASE_URL=postgresql+psycopg2://emergency:emergency@localhost:5432/emergency_ai
```

## Chạy migration (Sprint 1)

```bash
docker compose up -d db
psql "$DATABASE_URL" -f database/migrations/001_initial_ed_schema.sql
psql "$DATABASE_URL" -f database/seed/001_ed_seed.sql
```

## Tài liệu

- ERD & mapping MIMIC-IV ED: `docs/database/ERD.md`
- Schema chi tiết: `docs/database/DATABASE_SCHEMA.md`
- Thiết kế tổng quan: `docs/database/DATABASE_DESIGN.md`
