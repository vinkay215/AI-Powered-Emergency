# Tài liệu API

Hợp đồng API chuẩn được FastAPI sinh trực tiếp từ router đang chạy:

- Swagger UI: `http://localhost:8000/docs`
- OpenAPI JSON: `http://localhost:8000/openapi.json`
- Health ứng dụng: `GET /health`
- Health PostgreSQL: `GET /health/database`
- API nghiệp vụ: prefix `/api/v1`

Router được định nghĩa tại `backend/app/api/routes.py`; `backend/tests/test_api_contract.py` bảo vệ danh sách endpoint. Frontend giữ URL giao diện tiếng Việt nhưng gọi các endpoint kỹ thuật tiếng Anh qua proxy `/api/backend/*`.

Không chỉnh sửa tài liệu này bằng cách chép thủ công toàn bộ OpenAPI. Khi cần hợp đồng chi tiết, khởi động backend và dùng hai URL trên để tránh tài liệu lệch code.

