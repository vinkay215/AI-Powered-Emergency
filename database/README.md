# Database

Thư mục quản lý schema và dữ liệu mẫu cho PostgreSQL.

## Cấu trúc

| Thư mục        | Mục đích                                      |
|----------------|-----------------------------------------------|
| `migrations/`  | Migration schema (Alembic / SQL)              |
| `seed/`        | Dữ liệu seed (users, beds, sample patients)   |
| `scripts/`     | Script tiện ích (backup, reset, check)        |

## Kết nối

Biến môi trường xem `.env.example`:

```env
DATABASE_URL=postgresql+psycopg2://emergency:emergency@localhost:5432/emergency_ai
```

## Gợi ý Sprint 0

1. Chạy PostgreSQL qua `docker compose up -d db`
2. Thiết kế ERD → `docs/database/ERD.md`
3. Viết schema → `docs/database/DATABASE_SCHEMA.md`
4. Thêm migration đầu tiên vào `migrations/`
