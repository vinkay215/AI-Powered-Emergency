# Database

Database vận hành hiện tại là PostgreSQL 16:

- Database: `ai_emergency`
- Schema: `ai_emergency_research`
- 18 bảng 3NF, từ `roles` đến `audit_events`

Các file trong `database/migrations/` và `database/seed/` thuộc prototype schema
cũ. **Không chạy chúng trên database vận hành**, vì tên bảng/cột không còn khớp
(`emergency_visits`, `triage_predictions`, `beds`, `audit_logs` là tên cũ).

Backend chỉ ánh xạ schema đã tồn tại qua SQLAlchemy; không dùng `create_all()` và
không tự chạy DDL. Dữ liệu MIMIC-IV-ED trong thư mục `ed` chỉ phục vụ huấn luyện
AI, không được import vào database vận hành.

Xem hướng dẫn kết nối và chạy API tại [`backend/README.md`](../backend/README.md).
