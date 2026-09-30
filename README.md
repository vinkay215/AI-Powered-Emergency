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

macOS:

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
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
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS: source .venv/bin/activate
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

backend:
cd "/Users/mac/Desktop/github push/AI-Powered-Emergency"
./scripts/setup_postgres.sh
# script sẽ tự brew install postgresql@16 nếu chưa có
./scripts/dev.sh

/

Frontend:

```bash
cd frontend
npm ci
npm run dev
```

Phiên bản phát triển chuẩn được ghi trong `.nvmrc` (Node.js 20.20.2) và
`.python-version` (Python 3.12.14). Chạy bằng Docker không yêu cầu cài hai
runtime này trên máy host.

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
hữu qua `host.docker.internal`. Sau khi tạo `.env` và điền
`POSTGRES_PASSWORD`, chạy:

```bash
docker compose up --build -d
docker compose logs -f
```

Compose dùng named volumes cho `node_modules` và `.next`, nên không dùng binary
dependency trực tiếp từ Windows/macOS. Entrypoint tự chạy `npm ci`
khi `package-lock.json` thay đổi; không cần xóa volume sau mỗi lần pull code.

PostgreSQL phải publish `localhost:5432`; có thể đổi host phía container bằng
`BACKEND_POSTGRES_HOST`.

Kiểm tra cổng của đúng container trước khi chạy backend local:

```bash
docker port ai-emergency-postgres 5432
```

Nếu lệnh không trả về mapping như `0.0.0.0:5432`, backend chạy trên host sẽ không
thể dùng `localhost:5432`; hãy publish cổng cho container hiện hữu hoặc chạy backend
trong cùng Docker network. Không chạy migration để xử lý lỗi kết nối này.

## Quy ước giảm xung đột giữa các nhánh

- `.gitattributes` và `.editorconfig` chuẩn hóa source về UTF-8 + LF trên cả
  Windows và macOS. Không đổi line ending hàng loạt trong một feature branch.
- Không commit `.DS_Store`, `Thumbs.db`, `.pyc`, `__pycache__`, `.next`,
  `node_modules` hoặc file `.env`.
- Khi thêm package frontend, chạy `npm install --save-exact <package>` và commit
  `package.json` cùng `package-lock.json`. Không sửa lockfile thủ công.
- Sau khi pull thay đổi frontend, dùng `npm ci` nếu chạy local; với Docker chỉ
  cần `docker compose up --build -d`.
- Dependency backend được pin trong `backend/requirements.txt`. Khi nâng phiên
  bản, thay đổi từng package có chủ đích và chạy toàn bộ pytest trước khi merge.
- Không trộn formatting toàn repository với thay đổi nghiệp vụ trong cùng PR;
  chỉ format các file thực sự được sửa.

## Lưu ý dữ liệu

- Không chạy `database/migrations/001_initial_ed_schema.sql`; đó là prototype
  schema cũ và không khớp 18 bảng vận hành.
- Không gọi `Base.metadata.create_all()`.
- CSV MIMIC-IV-ED trong thư mục `ed` chỉ dùng huấn luyện AI, không import vào
  database vận hành.
- AI chỉ hỗ trợ quyết định, không thay thế đánh giá lâm sàng.
