# Kiến trúc hệ thống hiện tại

TriageFlow là monorepo gồm Next.js, FastAPI và PostgreSQL. Mã runtime là nguồn chuẩn.

## Frontend

- Next.js 16 App Router, React 19, TypeScript và Tailwind CSS 4.
- Route theo vai trò nằm trong `frontend/src/app/{admin,nurse,doctor,manager}`.
- `AppShell` cung cấp sidebar, header cố định, ngôn ngữ và menu tài khoản; `theme-color-provider.tsx` đồng bộ chính sách theme hệ thống và tùy chọn người dùng.
- `proxy.ts`, `auth-provider.tsx` và các route `/api/auth/*` thực hiện bảo vệ phiên đăng nhập.
- `services/api.ts` gọi backend qua proxy `/api/backend/*`; đường dẫn API tập trung tại `lib/api-routes.ts`.

## Backend

- Entrypoint: `backend/app/main.py`.
- `app/api/routes.py` là router nghiệp vụ duy nhất dưới prefix `/api/v1`.
- `app/api/dependencies.py` xử lý xác thực và RBAC.
- `app/repositories/emergency.py` chứa truy cập dữ liệu và transaction nghiệp vụ.
- `app/schemas/` chứa hợp đồng Pydantic; `app/models/entities.py` ánh xạ 20 bảng.
- `app/services/ai_service.py` dùng bộ luật tất định; `nlp_service.py` ánh xạ từ khóa bằng biểu thức chính quy.

## Dữ liệu

- PostgreSQL database `ai_emergency`, schema `ai_emergency_research`.
- Backend chỉ ánh xạ schema hiện có và không gọi `create_all()` khi khởi động.
- Migration đang dùng nằm trong `database/migrations/`; SQL prototype nằm riêng tại `database/archive/`.

## Luồng yêu cầu

Trình duyệt gọi Next.js. Các yêu cầu nghiệp vụ đi qua `/api/backend/*`, được proxy tới FastAPI. FastAPI kiểm tra JWT/RBAC, thực thi repository transaction và truy cập PostgreSQL. Bộ luật ESI chạy trong tiến trình backend; hiện không có microservice AI, Redis hoặc WebSocket gateway riêng.
