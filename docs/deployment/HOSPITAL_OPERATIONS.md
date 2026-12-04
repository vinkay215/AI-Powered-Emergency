# Runbook triển khai và nghiệm thu Khoa Cấp cứu độc lập

Runbook cho profile kỹ thuật mới; **không xác nhận đủ điều kiện sử dụng lâm sàng**. Trước go-live cần hoàn tất `docs/HOSPITAL_READINESS.md`, SOP, đánh giá bảo vệ dữ liệu, kiểm thử PostgreSQL/hạ tầng thực, sao lưu/khôi phục và UAT do cơ sở ký duyệt. Tuyệt đối không dùng dữ liệu bệnh nhân thật trong test/browser screenshots/ZIP bàn giao.

## 1. Hai môi trường riêng

- Development/test: SQLite riêng hoặc PostgreSQL test, tài khoản demo, model nghiên cứu có thể bật. Dữ liệu giả, không phải hồ sơ thật.
- Production đích: PostgreSQL riêng, HTTPS, tài khoản cá nhân, không demo, không tự seed giường mẫu, AI nghiên cứu tắt. Không chuyển SQLite demo thành DB chăm sóc thực tế.

`.env.production.example` là mẫu tham khảo, không tự được nạp. Backend chỉ đọc `.env` hiện có ở root hoặc runtime environment. Không để nhiều file env tạo hiểu nhầm; không commit `.env`, mật khẩu, token hoặc backup.

## 2. Cấu hình bắt buộc

`ENVIRONMENT=production`, `SEED_DEMO=false`, `AI_ENABLED=false`, `SECRET_KEY` ngẫu nhiên >=32 ký tự; `DATABASE_URL` PostgreSQL qua psycopg; `CORS_ORIGINS` origin HTTPS chính xác không path; `ACCESS_TOKEN_EXPIRE_MINUTES=2880` (48 giờ, không quá 2880 phút).

Cấp tài khoản nhân sự và khôi phục OTP cần SMTP đã phê duyệt: đặt `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_USE_SSL` bằng secret manager/runtime environment. Dùng STARTTLS cho cổng 587 hoặc SSL cho cổng 465; kiểm tra gửi/nhận và chính sách lưu trữ email trước khi mở tính năng. Khi nâng cấp lên migration `007_account_security`, sao lưu DB trước, kiểm tra `SELECT lower(email), count(*) FROM users GROUP BY lower(email) HAVING count(*) > 1` để xử lý trùng không phân biệt hoa/thường trước khi tạo unique index. Không dùng `downgrade` trên dữ liệu vận hành; phục hồi từ backup đã thử nghiệm nếu migration lỗi.

Frontend: `APP_ORIGIN=https://<hostname-duoc-phe-duyet>`, `BACKEND_API_URL` địa chỉ backend nội bộ. TLS phải terminate ở reverse proxy được đơn vị quản lý, chuyển tiếp đúng Host/protocol. Cookie Secure dựa trên APP_ORIGIN; kiểm tra trên HTTPS thực, không tắt Secure để chữa sai proxy. Đặt no-store/nosniff/referrer-policy và chống clickjacking tại gateway; không cache hồ sơ/phiên. Không bật access log ghi query tìm bệnh nhân; application request ID không chứa nội dung bệnh án.

Chỉ frontend/gateway tiếp xúc người dùng. Không công khai PostgreSQL/backend/docs. Tài khoản DB tối thiểu quyền nghiệp vụ và migration account riêng là yêu cầu cần triển khai trên hạ tầng thật; Compose mẫu hiện chưa tách hai account. Chọn image/version đã quét CVE, khóa digest; base images hiện có chưa được tuyên bố an toàn/chứng nhận.

## 3. Bootstrap có chủ đích (PowerShell, không Docker)

Chỉ chạy với database dành riêng cho TriageFlow. Sau khi cài dependencies và cấu hình PostgreSQL:

```powershell
cd C:\Users\Null\Desktop\AI-Powered-Emergency-QuocVinh\AI-Powered-Emergency-Main\backend
python -m alembic upgrade head
python -m alembic check
python -m app.cli create-admin --email <email-ca-nhan> --full-name "<Ho ten quan tri vien>"
python -m app.cli import-beds --file <duong-dan-inventory-duoc-duyet.json>
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

CLI hỏi password qua getpass; không đưa password vào tham số shell. Manifest JSON gồm `bed_code`, `zone`; xem `bed-manifest.example.json` để hiểu cấu trúc, **không nhập mẫu REPLACE vào vận hành**. CLI validate toàn bộ danh sách, không ghi đè occupancy hoặc đổi zone của giường đã tồn tại; transaction rollback toàn bộ nếu xung đột. Các zone `Resus/Acute/Observation` được UI dịch; zone khác hiển thị tên do đơn vị đặt.

Đăng nhập admin để tạo tài khoản điều dưỡng/bác sĩ/manager riêng. Production admin không thể chốt ESI hoặc kết thúc lượt. Ma trận này là mặc định kỹ thuật chờ cơ sở duyệt, không phải xác nhận quy định cấp phép hành nghề. Startup chặn tài khoản demo còn active, thiếu inventory/admin hoặc thiếu migration.

Frontend ở terminal riêng:

```powershell
cd C:\Users\Null\Desktop\AI-Powered-Emergency-QuocVinh\AI-Powered-Emergency-Main\frontend
pnpm install --frozen-lockfile
pnpm lint
pnpm check-types
pnpm build
pnpm start
```

Windows service/process supervisor và reverse proxy TLS phải được cấu hình/kiểm tra riêng; không dùng terminal chạy tay làm phương án vận hành 24/7.

## 4. Compose production riêng

Không ghép `compose.production.yaml` với Compose demo. Set `POSTGRES_IMAGE` là tag/digest PostgreSQL 16 do đơn vị đã review; `POSTGRES_PASSWORD`, `DATABASE_URL` khớp nhau (hostname `postgres`, DB/user `triageflow`; percent-encode ký tự đặc biệt trong URL); `SECRET_KEY`, `APP_ORIGIN` HTTPS.

```powershell
docker compose -f compose.production.yaml config --quiet
docker compose -f compose.production.yaml build
docker compose -f compose.production.yaml up -d postgres
docker compose -f compose.production.yaml run --rm --no-deps backend python -m alembic upgrade head
docker compose -f compose.production.yaml run --rm --no-deps backend python -m app.cli create-admin --email <email> --full-name "<Ho ten>"
# Bind mount manifest thật, read-only, chỉ cho lệnh bootstrap:
docker compose -f compose.production.yaml run --rm --no-deps --volume <duong-dan-tuyet-doi-manifest>:/bootstrap/beds.json:ro backend python -m app.cli import-beds --file /bootstrap/beds.json
docker compose -f compose.production.yaml up -d backend frontend
```

Backend production không tự migrate khi mỗi worker khởi động; migration là bước release có chủ đích. Hai app chạy non-root, read-only + tmpfs, drop capabilities; chỉ frontend publish loopback 3000 chờ TLS gateway. DB volume chứa dữ liệu nhạy cảm: không `down -v`, không `volume rm`. **Docker không có trong môi trường kiểm tra hiện tại: chưa chạy config/build/runtime của profile này.**

## 5. Upgrade/migration

- Revision mới `002_auth_sessions`, `003_login_throttle` chỉ thêm bảng, không xóa/ghi đè hồ sơ. JWT cũ thiếu sid sẽ bị từ chối: lập kế hoạch đăng nhập lại.
- Test migration chạy trên DB fixture có bản ghi cũ, kiểm tra còn nguyên dữ liệu và không drift; chưa thay thế rehearsal trên bản sao dữ liệu cơ sở/PostgreSQL.
- Chốt maintenance window, backup đã xác minh và phiên bản release trước migration; test trên staging riêng. Không downgrade hoặc restore ghi đè DB thật để thử.
- Rollback ứng dụng không mặc nhiên an toàn nếu schema/semantics đổi. Cần phương án tương thích, không drop bảng security trên dữ liệu thật.

## 6. Sao lưu/khôi phục — gate chưa hoàn thành

Đơn vị phải xác định RPO/RTO, retention, mã hóa, quyền truy cập và nơi bản sao tách máy. PostgreSQL dùng backup công cụ native (pg_dump dạng custom hoặc physical/WAL tùy RPO). Dùng secret manager/PGPASSFILE quyền hạn chế, không password trong shell/log hoặc connection string in ra màn hình.

Quy trình nghiệm thu bắt buộc: backup → ghi nhận checksum/release/schema → lưu bản mã hóa ngoài máy vận hành → restore vào **database cô lập mới** → kiểm tra FK/counts/hồ sơ/giường/ESI/audit → đo thời gian và tổn thất dữ liệu → ký biên bản. Backup DB không bao gồm SECRET_KEY, cấu hình TLS và tài liệu SOP; cần kế hoạch phục hồi các thành phần đó. Không copy file SQLite đang mở để coi là backup production; SQLite chỉ phục vụ local/test.

Chưa có scheduler backup, encrypted storage hoặc restore drill ở đợt này; không ghi kết quả phục hồi giả. Khi downtime, dùng SOP giấy đã duyệt, đối soát có người chịu trách nhiệm, không tự động đoán hồ sơ để nhập bù.

## 7. Nghiệm thu cần thực hiện

Chức năng/role theo SOP; ca chưa triage và phân loại lại; nhiều máy cập nhật đồng thời; mất AI/DB/network; expired/revoked sessions; CSRF/TLS/cookie; kiểm thử tải thực; vulnerability/penetration tests; audit đọc/sửa/xuất; phục hồi và chuyển chế độ downtime; UAT/đào tạo. Bác sĩ/hội đồng chuyên môn phải duyệt workflow; pháp chế/an toàn dữ liệu và lãnh đạo cơ sở ký go-live.

Không bật `AI_ENABLED=true` trong production cho artifact hiện tại. Hoàn thiện chức năng ED không thay thế việc kiểm định model và không làm model có hiệu lực lâm sàng.
