# Backend – FastAPI + PostgreSQL 16

Backend dùng FastAPI, SQLAlchemy 2.0 và psycopg 3 để kết nối database vận hành
`ai_emergency`, schema cố định `ai_emergency_research`. Ứng dụng không gọi
`create_all()`, không chạy migration khi khởi động và không tạo/xóa database.

## Cấu hình

Sao chép `.env.example` thành `.env` ở thư mục gốc và điền giá trị bí mật:

```env
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=ai_emergency
POSTGRES_USER=ai_admin
POSTGRES_PASSWORD=<mật khẩu từ môi trường Docker>
POSTGRES_SCHEMA=ai_emergency_research
SECRET_KEY=<khóa mạnh dùng cho account provisioning>
```

Không đặt password trong source code hoặc URL. `POSTGRES_SCHEMA` chỉ chấp nhận
`ai_emergency_research`. `.env` đã được Git ignore.

## Chạy local

Database hiện hữu phải được khởi động trước; không chạy các file SQL cũ trong
`database/migrations/`:

```bash
docker start ai-emergency-postgres

cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Nếu backend chạy trong Docker, PostgreSQL cần publish cổng `5432` lên host và
`BACKEND_POSTGRES_HOST=host.docker.internal` (giá trị mặc định trong Compose).

Xác nhận đúng container đang publish cổng bằng `docker port ai-emergency-postgres
5432`. Nếu không có output, cần sửa port/network của container PostgreSQL hiện hữu;
không tạo database khác và không chạy lại schema.

Kiểm tra:

```bash
curl http://localhost:8000/health
curl http://localhost:8000/health/database
```

Swagger UI: <http://localhost:8000/docs>

## API hiện có

| Method | Endpoint | Chức năng |
|---|---|---|
| GET | `/health` | Health của ứng dụng |
| GET | `/health/database` | Kiểm tra DB, schema và PostgreSQL version |
| POST | `/api/v1/accounts` | Tạo user/account với Argon2; yêu cầu `X-Provisioning-Key` |
| POST | `/api/v1/auth/login` | Xác thực account đã hash |
| GET/POST | `/api/v1/patients` | Danh sách/tạo bệnh nhân |
| GET | `/api/v1/patients/{patient_id}` | Chi tiết bệnh nhân |
| GET/POST | `/api/v1/patients/{patient_id}/emergency-contacts` | Liên hệ khẩn cấp |
| POST | `/api/v1/visits` | Tạo ED visit |
| GET | `/api/v1/visits/{visit_id}` | Chi tiết ED visit |
| POST | `/api/v1/visits/{visit_id}/triage-assessments` | Triage và vital signs trong một transaction |
| GET | `/api/v1/triage-assessments/{assessment_id}/vital-signs` | Các lần đo sinh hiệu |
| POST | `/api/v1/model-versions` | Đăng ký metadata model |
| POST | `/api/v1/triage-assessments/{assessment_id}/ai-predictions` | Lưu ESI, confidence và XAI JSON |
| POST | `/api/v1/ai-predictions/{prediction_id}/clinical-review` | Doctor confirm/override |
| GET | `/api/v1/queue` | Hàng đợi theo priority giảm dần |
| POST | `/api/v1/visits/{visit_id}/queue` | Đưa visit vào hàng đợi |
| PATCH | `/api/v1/queue/{queue_entry_id}` | Cập nhật trạng thái hàng đợi |
| GET | `/api/v1/beds` | Danh sách giường ED |
| POST | `/api/v1/beds/{bed_id}/assignments` | Reserve/occupy giường và ghi assignment |
| PATCH | `/api/v1/bed-assignments/{assignment_id}` | Occupy/release/cancel assignment |
| POST | `/api/v1/alerts` | Tạo cảnh báo |
| POST | `/api/v1/notifications` | Tạo thông báo |

Các thao tác quan trọng tạo bản ghi `audit_events`. Phân giường khóa hàng bằng
`SELECT ... FOR UPDATE` và luôn giữ lịch sử trong `bed_assignments`.

## Xử lý lỗi (Error Handling)

API sử dụng cấu trúc JSON thống nhất để trả về thông báo lỗi cho client:

```json
{
  "success": false,
  "error": {
    "code": "Mã lỗi (VD: VALIDATION_ERROR, CONFLICT, NOT_FOUND...)",
    "message": "Thông báo lỗi thân thiện cho người dùng",
    "details": [
      {
        "field": "Tên trường bị lỗi",
        "message": "Chi tiết lỗi"
      }
    ]
  }
}
```

Các mã HTTP Status Code tương ứng:
- **422 Unprocessable Entity (`VALIDATION_ERROR`)**: Lỗi kiểm tra dữ liệu đầu vào (Schema validation, vd: ngày sinh ở tương lai, có hơn 1 liên hệ khẩn cấp chính).
- **409 Conflict (`CONFLICT`)**: Dữ liệu bị trùng lặp (vd: CCCD, mã bệnh nhân, mã hồ sơ đã tồn tại).
- **400 Bad Request (`INVALID_DATA`)**: Trạng thái dữ liệu không hợp lệ theo logic nghiệp vụ.
- **404 Not Found (`NOT_FOUND`)**: Không tìm thấy tài nguyên.
- **500 Internal Server Error (`DATABASE_ERROR` / `INTERNAL_SERVER_ERROR`)**: Lỗi CSDL hoặc hệ thống ngoại lệ khác.

## Test

```bash
cd backend
python -m pytest -q
```

Test PostgreSQL thật là opt-in và luôn dùng outer transaction rollback:

```bash
RUN_DATABASE_INTEGRATION_TESTS=1 python -m pytest -q tests/test_postgres_integration.py
```

Biến môi trường PostgreSQL phải được cấu hình trước khi chạy test tích hợp.
