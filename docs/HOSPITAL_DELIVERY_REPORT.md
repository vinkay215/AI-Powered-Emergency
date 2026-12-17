# Báo cáo nâng cấp nền tảng vận hành bệnh viện

Ngày: 13/10/2026. Thư mục: `C:\Users\Null\Desktop\AI-Powered-Emergency-QuocVinh\AI-Powered-Emergency-Main`.

**Trạng thái: hoàn thành đợt củng cố nền tảng kỹ thuật; chưa hoàn thành toàn bộ sản phẩm bệnh viện và chưa đủ điều kiện go-live.** Không đổi nhãn demo để giả thành sản phẩm đã nghiệm thu. Người dùng xác nhận vận hành độc lập; quy trình phân loại được phê duyệt, thẩm quyền chức danh, hạ tầng/tải và RPO/RTO còn chưa xác định.

## Phân tích và quyết định

Áp dụng skill pack `.agents/skills/`: fullstack-engineer, backend-api-engineering, sql-database-engineering, frontend-engineering, nextjs-app-router, testing-code-review, docker-devops. Đối chiếu docs kiến trúc/dữ liệu/API với source runtime mới, kiểm tra UI → Next BFF → FastAPI → database và artifact local. Tài liệu prototype không được dùng để sao chép logic hay phục hồi rules engine. Không sửa dự án cũ, `triageflow-rebuild` hoặc Theme-Allsite nguyên bản trong đợt này.

Nguyên nhân: profile trước chỉ phù hợp local, AI nghiên cứu ảnh hưởng queue/KPI, tự chọn ESI/AVPU, seeding có thể tạo inventory mẫu, JWT không có phiên độc lập, throttle RAM theo IP và thiếu một số read audit. Kế hoạch/requirements và các nguồn chính thức được ghi ở `HOSPITAL_READINESS.md`.

## File đã tạo

- `backend/app/services/authentication.py`: throttle nguyên tử theo tài khoản, HMAC key không chứa username thô, lưu DB và không mất khi request 401 rollback.
- `backend/app/services/readiness.py`: startup production chặn demo active/thiếu inventory/thiếu admin.
- `backend/migrations/versions/002_auth_sessions.py`, `003_login_throttle.py`: thêm hai bảng bảo mật độc lập có mục đích, không xóa hồ sơ.
- `backend/tests/test_hospital_safety.py`, `test_migration_safety.py`: regression an toàn, phiên, inventory, dữ liệu khi nâng cấp, concurrent counter.
- `.env.production.example`, `compose.production.yaml`: mẫu profile tách development, không credentials thực, không publish DB/backend.
- `docs/HOSPITAL_READINESS.md`, `docs/deployment/HOSPITAL_OPERATIONS.md`, `docs/deployment/bed-manifest.example.json`, báo cáo này.

## File đã sửa

- Backend: `core/config.py`, `core/security.py`, `models/entities.py`, `schemas/contracts.py`, `schemas/responses.py`, `api/routes.py`, `repositories/emergency.py`, `services/seed.py`, `services/ai_service.py`, `services/triage.py`, `main.py`, `cli.py`; `tests/test_contracts.py`, `test_postgres.py`.
- Frontend: `next.config.ts`; `src/lib/session.ts`; BFF `src/app/api/auth/login/route.ts`, `src/app/api/backend/[...path]/route.ts`; `src/app/page.tsx`; `src/features/ed/login.tsx`, `patient-detail.tsx`, `workspace.tsx`, `types.ts`; `e2e/triage.spec.ts`.
- Vận hành/bàn giao: `.env.example`, `.gitignore`, `.dockerignore`, `.github/workflows/ci.yml`, `scripts/verify-postgres.ps1`, `scripts/package-handoff.ps1`, README, `docs/REBUILD_DESIGN.md`, `docs/DELIVERY_REPORT.md`.

Frontend tiếp tục dùng component/tokens/font/layout của theme hiện có, không tạo UI thay thế tối giản. Header và sơ đồ giường của đợt trước được giữ nguyên.

## Thay đổi hành vi cần biết

- Queue/phân bố ESI chỉ lấy quyết định lâm sàng đã xác nhận, không fallback sang AI. UI không tự chọn sẵn ESI/AVPU; API không suy luận tỉnh khi thiếu quan sát.
- Production phải PostgreSQL + HTTPS origin + secret đủ dài + TTL <=48 giờ + không demo + AI tắt. Không tự tạo giường mẫu; import manifest thật và named admin có chủ đích.
- JWT có sid lưu database. Logout chỉ thu hồi phiên đó; disable/đổi quyền vẫn thu hồi toàn bộ. Token cũ sau migration không có sid cần đăng nhập lại.
- Throttle nay chia sẻ trong DB thay vì RAM/IP; tránh khóa cả khoa do chung BFF IP. Vẫn cần rate limit ở gateway để chống request phân tán.
- Production admin/manager không chốt ESI, ghi triage hay kết thúc lượt; ma trận nhân viên lâm sàng cần cơ sở duyệt.
- Validation response không echo input nhạy cảm; read audit được bổ sung; no-store/nosniff/request ID backend, chống nhúng iframe ở frontend.
- Production Swagger/OpenAPI public bị tắt; migration không chạy tự động trong command của Compose production.

## Model

Chỉ dùng `ai/models/esi_model_full.joblib` và `training_report_full.json` được cung cấp. SHA256 model sau thay đổi vẫn là `a450eafac338de8b2c03ec95c0525c7f60e71b8ffa9a7777a13fb6ab048455f2`.

Không tải/huấn luyện model mới hoặc gọi AI ngoài. **Model chỉ dùng nghiên cứu/demo, không thay thế quyết định lâm sàng.** Profile production tắt nó hoàn toàn; đây không phải bằng chứng model đã được kiểm định hay không còn rủi ro trong development/research.

## Lệnh kiểm tra và bằng chứng

Backend, thư mục `backend`:

```powershell
python -m ruff check app tests migrations
python -m ruff format --check app tests migrations
python -m pytest -q
```

Kết quả source cuối: Ruff đạt; format đạt; **48 passed, 1 skipped**. Bao gồm model thật/degraded, production settings, không dùng AI cho queue/KPI, manual classification khi AI tắt, phiên nhiều workstation/unknown/expired/revoked, read audit, không echo sensitive input, durable throttle và reset window/concurrent counter. Migration fixture upgrade từ 001 lên head với bản ghi cũ còn nguyên; Alembic check không drift. PostgreSQL DDL compile đạt, không thay thế integration thật.

Frontend, thư mục `frontend`:

```powershell
pnpm lint
pnpm check-types
pnpm build
pnpm test:e2e
```

Kết quả source cuối: **lint đạt, typecheck đạt, production build đạt (41 routes), browser E2E 3/3 đạt** trên Chrome trong 44.4s. Bao gồm header chống nhúng/nosniff, auth/RBAC/HttpOnly/CSRF, không tự chọn AVPU/ESI, tiếp nhận → model thật → reload → review → giường → disposition, quản lý nhân sự/audit/mobile. Lệnh frontend có kiểm tra exit code từng bước và kết thúc exit 0. Đây là kiểm thử development với dữ liệu giả và build tối ưu, không phải nghiệm thu môi trường production bệnh viện.

Các lỗi phát hiện đã sửa: SQLAlchemy synchronize evaluate so sánh datetime naive/aware trong dọn throttle, và lint khoảng trắng trong test browser. Không bỏ test hoặc thay kết quả AI để làm test xanh. Warnings còn lại: Starlette/httpx, joblib/NumPy deprecation và NO_COLOR/FORCE_COLOR trong Playwright.

## Chưa xác minh

- PostgreSQL thực: `C:\Program Files\PostgreSQL\16\bin\initdb.exe --version` vẫn thoát `-1073741701` (`0xC000007B`). Không sửa/khởi động lại dịch vụ hoặc DB cũ để thử. Test integration skip khi không có PostgreSQL test riêng.
- Docker: không có executable; chỉ parse cấu trúc YAML production, không chạy Compose config/build/runtime.
- Workflow CI đã bổ sung job PostgreSQL độc lập nhưng chưa push/chạy trên dịch vụ bên ngoài.
- Load/soak/penetration tests, backup/restore drill, TLS/hạ tầng thật, UAT chuyên môn và pháp lý chưa hoàn thành.

## Lệnh chạy và phần còn thiếu

Local/dev: README root. Production đích: `deployment/HOSPITAL_OPERATIONS.md` (migration, create-admin với `--full-name`, import inventory, backend/frontend và TLS/secret prerequisites). Đóng gói: `scripts/package-handoff.ps1`, dùng allowlist và kiểm tra entry; không đưa `.env` thực, file tạm/secret, database, dependency hoặc build cache vào ZIP.

Chi tiết công việc chưa hoàn tất ở `HOSPITAL_READINESS.md`: workflow chuyên môn, hồ sơ lâm sàng/định danh đầy đủ, sửa sai/versioning, decision-assessment binding, bàn giao/phân loại lại, idempotency/concurrency, scoped access/break-glass, MFA/password recovery, audit đầy đủ/tamper protection, quan trắc/backup và nghiệm thu. Các mục này **không được đánh dấu done** chỉ vì profile production hoặc smoke tests đã có.
