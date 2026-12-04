# Database

`migrations/001_initial_ed_schema.sql` là PostgreSQL schema tham chiếu theo docs cho khoa Cấp cứu. Runtime local dùng cùng domain model qua SQLAlchemy và SQLite mặc định để có thể khởi động không cần hạ tầng ngoài; `DATABASE_URL` chuyển sang PostgreSQL khi triển khai thật.

Phạm vi chỉ là ED: patient → emergency visit → triage/vitals → AI prediction → clinical decision → queue/bed → disposition. Không quản lý ICU, nội trú hoặc thanh toán.
