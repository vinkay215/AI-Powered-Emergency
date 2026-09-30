# Hướng dẫn xem dữ liệu PostgreSQL

Tài liệu này hướng dẫn mở và xem dữ liệu trong database của project **AI-Powered-Emergency**.

## Thông tin kết nối

| Mục | Giá trị |
|-----|---------|
| Host | `localhost` |
| Port | `5432` |
| User | `ai_admin` |
| Password | lấy từ `.env` → `POSTGRES_PASSWORD` (mặc định: `ai_emergency_dev`) |
| Database | `ai_emergency` |
| Schema | `ai_emergency_research` |

> Mật khẩu và cấu hình nằm trong file `.env` ở thư mục gốc project. Không commit mật khẩu production.

---

## 1. Đảm bảo Postgres đang chạy

```bash
pg_isready -h localhost -p 5432
```

Nếu báo `accepting connections` thì OK.

Nếu chưa chạy (Homebrew PostgreSQL 16):

```bash
brew services start postgresql@16
# hoặc dùng script project:
./scripts/setup_postgres.sh
```

---

## 2. Mở `psql` (interactive)

Từ thư mục gốc project:

```bash
cd "/Users/mac/Desktop/github push/AI-Powered-Emergency"

export PGPASSWORD=$(grep '^POSTGRES_PASSWORD=' .env | cut -d= -f2-)

psql -h localhost -p 5432 -U ai_admin -d ai_emergency
```

Nếu lệnh `psql` không tìm thấy:

```bash
/opt/homebrew/opt/postgresql@16/bin/psql -h localhost -p 5432 -U ai_admin -d ai_emergency
```

Prompt khi vào thành công:

```text
ai_emergency=>
```

---

## 3. Lệnh hữu ích trong `psql`

```sql
-- Liệt kê schema
\dn

-- Liệt kê bảng trong schema dự án
\dt ai_emergency_research.*

-- Xem cấu trúc một bảng
\d ai_emergency_research.accounts
\d ai_emergency_research.emergency_beds

-- Đếm số dòng (ước lượng)
SELECT relname AS table, n_live_tup AS rows
FROM pg_stat_user_tables
WHERE schemaname = 'ai_emergency_research'
ORDER BY n_live_tup DESC;

-- Roles
SELECT role_id, code, name FROM ai_emergency_research.roles ORDER BY role_id;

-- Users + role
SELECT u.display_name, r.code AS role, u.status, u.created_at
FROM ai_emergency_research.users u
JOIN ai_emergency_research.roles r ON r.role_id = u.role_id
ORDER BY u.display_name;

-- Accounts (không in password_hash)
SELECT a.username, u.display_name, r.code AS role, a.status, a.last_login_at
FROM ai_emergency_research.accounts a
JOIN ai_emergency_research.users u ON u.user_id = a.user_id
JOIN ai_emergency_research.roles r ON r.role_id = u.role_id
ORDER BY a.username;

-- Giường cấp cứu
SELECT bed_number, area, status, is_active
FROM ai_emergency_research.emergency_beds
ORDER BY bed_number;

-- Audit log
SELECT audit_event_id, occurred_at, action, entity_type, entity_id
FROM ai_emergency_research.audit_events
ORDER BY audit_event_id;

-- Thoát
\q
```

---

## 4. Chạy nhanh một câu SQL (không vào interactive)

```bash
cd "/Users/mac/Desktop/github push/AI-Powered-Emergency"
export PGPASSWORD=$(grep '^POSTGRES_PASSWORD=' .env | cut -d= -f2-)

psql -h localhost -p 5432 -U ai_admin -d ai_emergency \
  -c "SELECT username, status, last_login_at FROM ai_emergency_research.accounts;"
```

---

## 5. Bảng chính trong schema

| Bảng | Ý nghĩa |
|------|---------|
| `roles` | Vai trò (admin, nurse, doctor, manager) |
| `users` | Hồ sơ người dùng |
| `accounts` | Tài khoản đăng nhập (username + password hash) |
| `emergency_beds` | Giường cấp cứu |
| `patients` | Bệnh nhân |
| `ed_visits` | Lượt khám cấp cứu |
| `bed_assignments` | Gán giường |
| `triage_assessments` | Đánh giá triage |
| `vital_signs` | Sinh hiệu |
| `queue_entries` | Hàng đợi |
| `audit_events` | Nhật ký thao tác |
| `alerts` / `notifications` | Cảnh báo / thông báo |
| `ai_predictions` / `model_versions` | AI / phiên bản model |

---

## 6. Tài khoản demo (seed)

| Username | Role |
|----------|------|
| `admin@hospital.local` | admin |
| `nurse@hospital.local` | nurse |
| `doctor@hospital.local` | doctor |
| `manager@hospital.local` | manager |

Mật khẩu demo: `admin1234`, `nurse1234`, `doctor1234`, `manager1234` (xem script seed nếu đổi).

Seed lại tài khoản (nếu cần):

```bash
# theo script có sẵn trong repo, ví dụ:
python scripts/seed_demo_accounts.py
```
