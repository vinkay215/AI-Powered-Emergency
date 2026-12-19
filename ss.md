db https://up.zip/9jtwu7dd9bsu9jrh
Tôi có project AI-Powered-Emergency cần triển khai lên VPS.

Hãy làm các bước sau:

1. Giải nén file database-vps.zip vào thư mục gốc của project, cùng cấp với:
   - backend/
   - frontend/
   - compose.production.yaml

2. Tạo file .env từ .env.production.example và cấu hình:
   - POSTGRES_IMAGE=postgres:16.10-alpine
   - POSTGRES_PASSWORD=<mật khẩu PostgreSQL mạnh>
   - SECRET_KEY=<chuỗi bí mật tối thiểu 32 ký tự>
   - DATABASE_URL=postgresql+psycopg://triageflow:<mật khẩu>@postgres:5432/triageflow
   - APP_ORIGIN=https://<domain>
   - NEXT_PUBLIC_REALTIME_URL=wss://<domain>

3. Khởi động hệ thống bằng:
   docker compose -f compose.production.yaml up -d --build

4. Chạy migration database:
   docker compose -f compose.production.yaml exec backend python -m alembic upgrade head

5. Kiểm tra trạng thái:
   docker compose -f compose.production.yaml ps

6. Kiểm tra backend:
   curl http://localhost:8000/health/database

Không import các file SQLite trong thư mục data. Production phải để SEED_DEMO=false. Nếu có lỗi, hãy kiểm tra logs bằng:
docker compose -f compose.production.yaml logs -f backend
docker compose -f compose.production.yaml logs -f postgres
