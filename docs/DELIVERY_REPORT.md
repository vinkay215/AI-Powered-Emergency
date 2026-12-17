# Bàn giao TriageFlow ED

## Trạng thái mới: hướng vận hành Khoa Cấp cứu độc lập

Người dùng đã yêu cầu nâng từ local/demo lên ứng dụng phục vụ bệnh viện. **Không coi báo cáo MVP phía dưới là nghiệm thu bệnh viện.** Trạng thái và các thay đổi mới đọc tại `HOSPITAL_DELIVERY_REPORT.md`, khoảng thiếu tại `HOSPITAL_READINESS.md`, lệnh production tại `deployment/HOSPITAL_OPERATIONS.md`.

Các phần kiểm tra/MVP phía dưới là kết quả lịch sử trước đợt nâng cấp này; không dùng số test, revision hoặc mô tả login limiter cũ làm trạng thái hiện hành.

## Cập nhật giao diện header và sơ đồ giường

- Header dùng trực tiếp component layout/Header của frontend theme với cấu trúc Theme-Allsite: sidebar trigger, separator, breadcrumb, mode toggle và avatar/profile dropdown. Menu hiển thị tài khoản đăng nhập thật; đăng xuất được đưa vào menu.
- Sơ đồ giường tách thành features/ed/bed-map.tsx: tổng quan công suất, chú giải trạng thái, phân khu tiếng Việt, số giường trống, tile gọn và hỗ trợ dark/mobile.
- Giường có bệnh nhân mở trực tiếp hồ sơ lượt cấp cứu. Khi ca không nằm trong danh sách đang tải, UI resolve bằng API visit hiện hữu.
- File chỉnh: Header.tsx, ProfileDropdown.tsx, shell.tsx, workspace.tsx, bed-map.tsx, e2e/triage.spec.ts. Theme-Allsite nguyên bản giữ nguyên.
- Kiểm tra sau sửa: ESLint, TypeScript, production build đạt; browser E2E 3/3 đạt, gồm menu/logout, mở hồ sơ từ giường và mobile/dark mode.
- Preview: docs/ui/previews/bed-map.png, beds-header.png, beds-dark.png.

Ngày 13/10/2026 (Asia/Bangkok).

## Thư mục bàn giao

`C:\Users\Null\Desktop\AI-Powered-Emergency-QuocVinh\AI-Powered-Emergency-Main`.

Backend/frontend nghiệp vụ viết lại, chỉ sử dụng model/artifact AI local được cung cấp và theme frontend hiện hữu. Theme-Allsite và triageflow-rebuild không bị chỉnh sửa trong lượt hoàn thiện này.

## Hoàn thiện

Auth/RBAC, intake/patient/encounter, history assessment/vitals, real ESI/SHAP/persistence, doctor review/manual ESI, priority queue, bed assignments/release/cleaning/reserved, all dispositions, dashboard, alerts, staff administration/audit. HTTP-only session, Origin guard, logout revocation, response validation, bounded inference/deadline và error/degraded states.

Backend tách api/core/schemas/services/repositories/models. Alembic migration 001 dùng schema snapshot tĩnh, không import mapping runtime để tạo bảng trong revision; startup chỉ seed sau khi đã migrate. PostgreSQL driver/DDL hỗ trợ DATABASE_URL. SQLite FK/WAL bật, database mặc định riêng triageflow-v1.db.

## File chính

| Nhóm | File |
|---|---|
| Backend HTTP | backend/app/main.py, api/routes.py |
| Config/database/auth | backend/app/core/config.py, database.py, security.py |
| Domain persistence | backend/app/models/entities.py, repositories/emergency.py |
| AI/triage/seed | backend/app/services/ai_service.py, triage.py, seed.py |
| Contracts | backend/app/schemas/contracts.py, responses.py |
| Migration/CLI | backend/alembic.ini, migrations/env.py, migrations/versions/001_initial.py, app/cli.py |
| Tests | backend/tests/conftest.py, test_smoke.py, test_model_boundary.py, test_contracts.py, test_postgres.py |
| Theme-based UI | frontend/src/features/ed/{shell,login,workspace,intake,patient-detail,staff,ui,types} |
| Session/API | frontend/src/lib/api.ts, session.ts; app/api/auth/*; app/api/backend/[...path]/route.ts |
| Routes | app/(pages)/[role]/[[...section]]/page.tsx; explicit nurse/doctor/manager/admin entries; dang-nhap; loading/error |
| Frontend verification | frontend/playwright.config.ts, e2e/triage.spec.ts, package.json/pnpm-lock.yaml |
| Production launcher/CI | frontend/scripts/start-production.mjs; .github/workflows/ci.yml |
| Deployment | compose.yaml, compose.postgres.yaml, backend/Dockerfile, frontend/Dockerfile, dockerignore/env examples |
| Documentation | README.md, docs/REBUILD_DESIGN.md, docs/README.md; README backend/frontend |
| PostgreSQL verification | scripts/verify-postgres.ps1 |
| Verification/package | scripts/verify.ps1, scripts/package-handoff.ps1 |

## Model

`ai/models/esi_model_full.joblib`, `training_report_full.json`.
SHA256 `a450eafac338de8b2c03ec95c0525c7f60e71b8ffa9a7777a13fb6ab048455f2`.

Model sklearn pipeline TF-IDF + clinical features + LogisticRegression; SHAP LinearExplainer từ artifact. Không train lại, tải model mới hay gọi AI ngoài. Input đúng 8 features; triệu chứng tiếng Việt chưa được kiểm định. Không thay thế quyết định lâm sàng.

## Kết quả xác minh

- Backend pytest: **24 passed, 1 skipped**. Bao gồm login 4 roles, invalid password, RBAC, patient/repeat encounter, real prediction + probabilities + SHAP + persistence, incomplete/invalid vitals, degraded/manual review, queue priority, bed lifecycle/conflicts/completion, audit, logout/account disable và deadline/model contract.
- Ruff lint: passed; Ruff format check: passed.
- Alembic upgrade: passed. `python -m alembic check`: no new upgrade operations.
- PostgreSQL DDL compile: passed. Integration thật: chưa chạy được do initdb.exe thoát **0xC000007B** ngay cả --version; test integration skip khi không đặt dedicated PostgreSQL DATABASE_URL.
- Frontend ESLint: passed, không lỗi.
- TypeScript: passed.
- Next production build: passed (41 routes bao gồm theme sample routes giữ lại; dynamic workspace xử lý các route nghiệp vụ).
- Browser E2E: 3 passed trên Chrome; auth/guards/httpOnly/CSRF, intake→real AI→reload→doctor→bed→disposition, admin staff/audit/mobile. Có kiểm tra pageerror và horizontal overflow 390px.
- Compose YAML parse: passed. Docker runtime/build: chưa chạy, môi trường không có docker executable.

Các warnings còn lại của pytest đến từ Starlette/httpx deprecation và joblib/NumPy shape deprecation; không bị che hoặc biến thành kết quả test giả.

## Lệnh bàn giao

Cài/chạy: xem README root với lệnh PowerShell đầy đủ. Backend cần `python -m alembic upgrade head` trước `uvicorn app.main:app`; frontend `pnpm install --frozen-lockfile` rồi `pnpm dev`.

Kiểm tra backend: `python -m pytest -q`, `python -m ruff check app tests migrations`, `python -m ruff format --check app tests migrations`, `python -m alembic check`.
Frontend: `pnpm lint`, `pnpm check-types`, `pnpm build`, `pnpm test:e2e`.

Demo users/passwords được liệt kê trong README. Seed idempotent, không seed kết quả AI giả. E2E chạy database thử riêng; screenshots trong frontend/test-results. Các data thử nghiệm được giữ để đối chiếu, không đưa vào Git.

## Phục hồi file dự án cũ

Lượt trước có thao tác đường dẫn nhầm làm ảnh hưởng README.md, .env.example, backend/requirements.txt, backend/app/main.py, backend/app/api/routes.py, frontend/src/app/page.tsx. Đã khôi phục từ ZIP gốc trên máy và đối chiếu nội dung từng file với ZIP: tất cả khớp (chuẩn hóa newline khi so sánh). Các file mới vô tình tạo ở dự án cũ đã được loại bỏ trong lượt trước. Không sử dụng source phục hồi đó trong code runtime mới.

## Giới hạn còn lại

Phần ứng dụng local/demo đã triển khai. Những xác minh môi trường còn thiếu: PostgreSQL thật và Docker. Cần sửa bản cài PostgreSQL/Docker để chạy các kiểm tra đã cung cấp; không coi DDL compile/YAML parse là kiểm thử runtime.

Phạm vi ngoài MVP: HIS/EMR, nội trú, thanh toán/bảo hiểm, thiết bị đo, reset password/email, địa chỉ hành chính structured từ dataset cũ, WebSocket/multi-department. Danh sách clinical/query có giới hạn/pagination; queue giới hạn 200. Login rate limiter chỉ trong một process. Trước vận hành thật cần thẩm định lâm sàng và thiết lập môi trường production/HTTPS/backup riêng.
