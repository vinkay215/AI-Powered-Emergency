# AI-Powered Emergency Triage System

Hệ thống phân loại bệnh nhân cấp cứu bằng AI theo ESI 1–5 và điều phối luồng
bệnh nhân trong Khoa Cấp cứu.

## Công nghệ

- Frontend: Next.js 16, React, TypeScript, Tailwind CSS.
- Backend: FastAPI, SQLAlchemy 2.0, psycopg 3, Pydantic.
- Database: PostgreSQL 16, database `ai_emergency`, schema
  `ai_emergency_research` với 18 bảng 3NF hiện hữu.
- Password: Argon2; không lưu plaintext.

## Cấu hình

```bash
cp .env.example .env
```

Điền `POSTGRES_PASSWORD` từ environment của PostgreSQL Docker và đặt
`SECRET_KEY` mạnh. Không commit `.env`.

```env
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=ai_emergency
POSTGRES_USER=ai_admin
POSTGRES_PASSWORD=<required>
POSTGRES_SCHEMA=ai_emergency_research
```

## Chạy dự án

Khởi động container database đã tồn tại. Không tạo database mới và không chạy
các file schema/migration prototype cũ:

```bash
docker start ai-emergency-postgres
```

Backend:

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Kiểm tra API:

```bash
curl http://localhost:8000/health
curl http://localhost:8000/health/database
```

- Swagger UI: <http://localhost:8000/docs>
- Frontend: <http://localhost:3000>
- Chi tiết backend và endpoint: [`backend/README.md`](backend/README.md)

## Docker Compose

`docker-compose.yml` chỉ chạy backend/frontend và kết nối tới PostgreSQL hiện
hữu qua `host.docker.internal`. Trước khi chạy:

```bash
docker compose up --build
```

PostgreSQL phải publish `localhost:5432`; có thể đổi host phía container bằng
`BACKEND_POSTGRES_HOST`.

Kiểm tra cổng của đúng container trước khi chạy backend local:

```bash
docker port ai-emergency-postgres 5432
```

Nếu lệnh không trả về mapping như `0.0.0.0:5432`, backend chạy trên host sẽ không
thể dùng `localhost:5432`; hãy publish cổng cho container hiện hữu hoặc chạy backend
trong cùng Docker network. Không chạy migration để xử lý lỗi kết nối này.

## Lưu ý dữ liệu

- Không chạy `database/migrations/001_initial_ed_schema.sql`; đó là prototype
  schema cũ và không khớp 18 bảng vận hành.
- Không gọi `Base.metadata.create_all()`.
- CSV MIMIC-IV-ED trong thư mục `ed` chỉ dùng huấn luyện AI, không import vào
  database vận hành.
- AI chỉ hỗ trợ quyết định, không thay thế đánh giá lâm sàng.
