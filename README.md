# TriageFlow ED — bản dựng lại

Triển khai tại `C:\Users\Null\Desktop\AI-Powered-Emergency-QuocVinh\AI-Powered-Emergency-Main`.

**Model chỉ dùng cho nghiên cứu/demo, không thay thế quyết định lâm sàng.** Không kết nối AI bên ngoài. Model có kết quả đánh giá hồi cứu và chưa kiểm định trên dữ liệu tiếng Việt.

Phạm vi đích đã xác nhận: **Khoa Cấp cứu vận hành độc lập**. Đã bổ sung profile production và các chốt an toàn; **chưa nghiệm thu bệnh viện/chưa đủ bằng chứng cho go-live**. Xem [đánh giá khoảng thiếu](docs/HOSPITAL_READINESS.md) và [runbook production](docs/deployment/HOSPITAL_OPERATIONS.md). Không hiểu “build thành công” là đạt chuẩn hoặc chấp thuận lâm sàng.

## Chức năng

- Đăng nhập/đăng xuất; JWT + Argon2; phiên trình duyệt httpOnly; phân quyền backend và workspace.
- Admin tạo nhân sự sẽ cấp tài khoản email và mật khẩu tạm thời ngẫu nhiên qua SMTP; lần đăng nhập đầu bắt buộc đổi mật khẩu. Quên mật khẩu dùng OTP email 6 số/5 phút; Admin có thể cấp lại mật khẩu với audit và thu hồi phiên cũ.
- Tiếp nhận mới hoặc tạo lượt tái khám cho bệnh nhân đã có; thông tin liên hệ khẩn cấp.
- Lịch sử assessment/sinh hiệu, bệnh sử, AVPU; dữ liệu thiếu vẫn lưu nhưng không được gọi AI.
- Prediction ESI 1–5 từ model local; probabilities, SHAP thật, snapshot, phiên bản/hash; một prediction mỗi assessment.
- Admin quản lý model nghiên cứu tại `/admin/mo-hinh-ai`: chọn giữa các artifact local đã đăng ký, kiểm tra hash/contract trước khi kích hoạt; lựa chọn lưu trong database và ghi audit. Chỉ ảnh hưởng prediction mới, vẫn bị tắt ở profile production.
- Doctor xác nhận, override hoặc ghi ESI thủ công; lý do bắt buộc. Admin chỉ có quyền lâm sàng trong development/test, không có quyền đó trong production.
- Queue theo ESI **đã được xác nhận** rồi thời điểm đến; không dùng AI provisional để ưu tiên chăm sóc. Null hiển thị chưa phân loại, không giả ESI-5.
- Giường G01–G20: Resus/Acute/Observation; gán/giải phóng, lịch sử, vệ sinh/dự phòng.
- Disposition tự đóng queue và giải phóng giường trong một transaction.
- Dashboard KPI, phân bố ESI, cảnh báo, nhân sự và audit.
- Quản lý nhân sự theo hồ sơ đầy đủ: nghề nghiệp/chuyên môn động, khoa phòng, ảnh đại diện riêng tư, trạng thái công tác và quyền truy cập hệ thống độc lập. Trang thêm/chỉnh sửa là trang riêng; danh sách hỗ trợ tìm kiếm, lọc, sắp xếp và phân trang phía server. Xem [hướng dẫn quản lý nhân sự](docs/ui/STAFF_MANAGEMENT.md).
- SQLite mặc định, PostgreSQL qua DATABASE_URL; Alembic migration có chủ đích.

## Cài đặt và chạy local (PowerShell)

Yêu cầu: Python 3.13, Node 22+, pnpm. Có thể dùng Python/Node đang cài trên máy.

```powershell
cd C:\Users\Null\Desktop\AI-Powered-Emergency-QuocVinh\AI-Powered-Emergency-Main
Copy-Item .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(48))"
# Điền chuỗi vừa tạo vào SECRET_KEY trong .env.

python -m venv backend\.venv
.\backend\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
cd backend
python -m alembic upgrade head
python -m app.cli seed
python -m uvicorn app.main:app --reload --port 8000
```

Mở một terminal thứ hai:

```powershell
cd C:\Users\Null\Desktop\AI-Powered-Emergency-QuocVinh\AI-Powered-Emergency-Main\frontend
Copy-Item .env.example .env.local
pnpm install --frozen-lockfile
pnpm dev
```

Frontend: http://localhost:3000 · API: http://localhost:8000/docs · Health: http://localhost:8000/health.

Chạy build tối ưu tại local: sau `pnpm build`, chạy `pnpm start`. Đây không đồng nghĩa `ENVIRONMENT=production` hoặc đủ điều kiện go-live bệnh viện. Launcher dùng standalone server và chuẩn bị static assets từ chính build hiện tại.

Database mới mặc định: `data/triageflow-v1.db`. Hai database thử nghiệm trước đó được giữ nguyên; không import dữ liệu hoặc source của dự án cũ.

## Tài khoản demo

| Email | Mật khẩu | Workspace |
|---|---|---|
| nurse@triageflow.local | Nurse123!demo | /nurse |
| doctor@triageflow.local | Doctor123!demo | /doctor |
| manager@triageflow.local | Manager123!demo | /manager |
| admin@triageflow.local | Admin123!demo | /admin |

Seed idempotent: không đổi mật khẩu tài khoản đã tồn tại. `SEED_DEMO=true` chỉ phù hợp local/demo. Production không tự tạo demo users hay 20 giường; phải nhập inventory thật có chủ đích. Không tạo bệnh nhân hoặc prediction giả.

## Luồng sử dụng

1. Đăng nhập điều dưỡng → Tiếp nhận → lưu bệnh nhân/lượt.
2. Nhập sinh hiệu thực tế → lưu assessment. Nút AI chỉ bật nếu đủ sáu sinh hiệu hợp lệ.
3. Yêu cầu gợi ý ESI → xem probabilities/SHAP; refresh vẫn đọc bản ghi đã lưu.
4. Bác sĩ mở ca → xác nhận/override ESI và ghi lý do.
5. Gán giường → theo dõi → chọn disposition → hoàn tất và giải phóng giường.
6. Manager theo dõi queue/bed/KPI; admin quản lý tài khoản/audit/model AI và chuyển workspace.

Các URL chính: `/dang-nhap`, `/{role}/bang-dieu-khien`, `/{role}/benh-nhan`, `/{role}/hang-doi`, `/{role}/giuong`, `/{role}/ho-tro-ai`, `/{role}/luot-cap-cuu/{visit_code}`; intake thuộc nurse/admin. Admin/manager có màn hình nhân sự và audit; chỉ admin được sửa tài khoản. Quản trị nhân sự dùng `/admin/nguoi-dung`, `/admin/nguoi-dung/them-moi` và `/admin/nguoi-dung/ho-so/{uuid}`.

## Cấu hình

Backend đọc `.env` ở root:

| Biến | Ý nghĩa |
|---|---|
| ENVIRONMENT | development/production |
| SECRET_KEY | JWT secret; production yêu cầu >=32 ký tự |
| DATABASE_URL | Mặc định SQLite riêng; PostgreSQL URL hỗ trợ psycopg |
| AI_MODEL_PATH | ai/models/esi_model_full.joblib |
| AI_ENABLED | true ở development/test; production phải false vì model chưa kiểm định |
| SEED_DEMO | Bật demo users; phải false ở production |
| CORS_ORIGINS | localhost:3000 mặc định; frontend dùng proxy cùng origin |
| ACCESS_TOKEN_EXPIRE_MINUTES | 480 local; production tối đa 2880 phút (48 giờ), mẫu cấu hình dùng 2880 |
| SMTP_HOST, SMTP_PORT, SMTP_FROM | Bắt buộc cấu hình để gửi tài khoản/OTP; tạo nhân sự và cấp lại mật khẩu sẽ báo lỗi và rollback nếu gửi thất bại. |
| SMTP_USERNAME, SMTP_PASSWORD, SMTP_USE_SSL | Thông tin SMTP chỉ ở backend. Cổng 587 dùng STARTTLS; cổng 465 dùng SMTP_USE_SSL=true. |
| INFERENCE_TIMEOUT_SECONDS | 15; deadline inference, tối đa 2 worker |

Frontend `frontend/.env.local`: `BACKEND_API_URL=http://localhost:8000`, `APP_ORIGIN=http://localhost:3000`, `NEXT_PUBLIC_APP_URL=http://localhost:3000`. BACKEND_API_URL chỉ dùng phía server. APP_ORIGIN phải khớp URL người dùng truy cập, dùng để chống CSRF.

Nếu không đặt SECRET_KEY ở development, backend tạo secret ngẫu nhiên: restart làm các session hiện tại hết hiệu lực. Không lưu JWT trong localStorage; session được ghi trong database, logout thu hồi riêng session hiện tại. Đổi quyền/disable tăng token_version và thu hồi mọi token của tài khoản. Cookie TTL khớp TTL backend.

Khi backend mất kết nối, logout vẫn xóa cookie tại trình duyệt và trả server_revoked=false; token đã cấp hết hạn theo cấu hình nếu backend chưa thể thu hồi.

## PostgreSQL

Tạo database riêng, không dùng database của dự án cũ:

```dotenv
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@localhost:5432/triageflow
```

Trong `backend`, chạy `python -m alembic upgrade head`, seed rồi khởi động như SQLite. Backend không tự chạy create_all khi startup. Migration đầu tiên tạo schema mới; các thay đổi sau phải bổ sung revision. Không chạy SQL lịch sử ở docs/database hoặc database cũ.

Test PostgreSQL độc lập trên Windows:

```powershell
.\scripts\verify-postgres.ps1
```

Script tạo cluster/database thử riêng trên cổng 55439, dừng sau test và giữ data/log trong `data/pg-test-*` để kiểm tra. PostgreSQL trên máy hiện lỗi `initdb.exe` 0xC000007B; integration thật chưa chạy thành công. DDL PostgreSQL đã được compile kiểm tra trong pytest.

## Kiểm tra

Backend (venv đã activate):

```powershell
cd backend
python -m ruff check app tests
python -m ruff format --check app tests migrations
python -m pytest -q
```

Frontend:

```powershell
cd frontend
pnpm lint
pnpm check-types
pnpm build
pnpm exec playwright test
```

Playwright khởi động backend/database thử riêng và Next production server cổng 8011/3011; cần chạy build trước. Windows dùng Chrome đã cài. Linux/macOS chạy `pnpm exec playwright install chromium` trước test. Bật Python venv để tiến trình test backend có đủ dependency.

Ảnh kiểm tra UI nằm trong `frontend/test-results/`. Báo cáo chính: `docs/DELIVERY_REPORT.md`.

Có thể chạy toàn bộ bằng `./scripts/verify.ps1` (activate Python venv trước), hoặc thêm `-SkipBrowser`. Đóng gói source bằng `./scripts/package-handoff.ps1`; gói loại trừ dữ liệu, env riêng, dependency và build cache.

## Docker

```powershell
docker compose -f compose.yaml config
docker compose -f compose.yaml up --build
# PostgreSQL container: thêm POSTGRES_PASSWORD vào .env
docker compose -f compose.yaml -f compose.postgres.yaml up --build
```

Compose mặc định là local/demo: model mount read-only, volume giữ database. Profile đích production riêng: `compose.production.yaml`, xem `docs/deployment/HOSPITAL_OPERATIONS.md` để bootstrap có chủ đích. Các image chạy non-root, frontend standalone. Docker chưa có trong môi trường kiểm tra: chưa xác minh container build/runtime, không coi YAML parse là nghiệm thu.

## Model và degraded

Dùng đúng `esi_model_full.joblib` và `training_report_full.json`. SHA256:
`a450eafac338de8b2c03ec95c0525c7f60e71b8ffa9a7777a13fb6ab048455f2`.

Artifact chứa sklearn pipeline (numeric preprocessing + TF-IDF + Logistic Regression) và SHAP LinearExplainer. Hash được đối chiếu report trước khi joblib.load. Chỉ nạp artifact tin cậy do joblib có khả năng deserialize code; không có API upload model.

Khi thiếu/lỗi/hash mismatch: health có `ai.status=degraded`; prediction trả 503 và không lưu kết quả. Khi timeout: 504 AI_TIMEOUT, không lưu prediction; hai worker ngăn queue inference tăng vô hạn. Worker bị timeout có thể tiếp tục tính toán nhưng chỉ trả dữ liệu qua future, không ghi DB sau timeout. SHAP lỗi có trạng thái unavailable riêng, không thay bằng giá trị bịa.

## Kiến trúc và giới hạn

`app/api` → contracts/RBAC → `app/services` → `app/repositories` → SQLAlchemy/DB. Frontend dùng Sidebar/Card/Input/Table/Button, theme provider, tokens, font Geist và auth background từ Theme-Allsite. Runtime nghiệp vụ viết mới; theme gốc giữ nguyên làm nguồn tham khảo.

Xem `docs/REBUILD_DESIGN.md` cho bản đồ docs/chức năng, schema, RBAC và các khác biệt so với prototype. Tài liệu cũ có mô tả rule fallback/localStorage/tuổi-giới tính trong model; bản dựng này dùng artifact thật với đúng 8 feature, API/DB là nguồn dữ liệu chuẩn.

Giới hạn: chưa chứng nhận/nghiệm thu lâm sàng; không HIS/EMR, đơn thuốc, bảo hiểm, thanh toán hay nội trú. Địa chỉ là văn bản; chưa có xác minh sở hữu email trước khi Admin cấp tài khoản hoặc hỗ trợ đa khoa. Hàng đợi, cảnh báo và trạng thái giường đồng bộ qua WebSocket; frontend tự kết nối lại, tải snapshot mới và dùng polling dự phòng khi mất kết nối. Có thể cấu hình địa chỉ bằng `NEXT_PUBLIC_REALTIME_URL` (mặc định local: `ws://localhost:8000/api/v1/realtime`). Queue hiển thị tối đa 200 ca; danh sách có pagination. Login/OTP throttle lưu trong database; vẫn cần gateway rate limit và chính sách identity của cơ sở. Chưa có kết quả PostgreSQL thật hoặc Docker runtime. Xem `docs/HOSPITAL_READINESS.md` cho checklist còn thiếu, không dùng các giới hạn này làm lý do bỏ qua nghiệm thu bệnh viện.
