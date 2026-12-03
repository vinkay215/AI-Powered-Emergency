# Thiết kế bản dựng lại TriageFlow

## Cập nhật hướng vận hành bệnh viện (13/10/2026)

Phạm vi đích: ED độc lập. Các mô tả MVP phía dưới phải đọc cùng `HOSPITAL_READINESS.md` và `deployment/HOSPITAL_OPERATIONS.md`: queue/KPI không còn dùng AI provisional; production tắt model nghiên cứu, yêu cầu PostgreSQL/HTTPS/TTL <=48 giờ, không seed giường/demo. Session và login throttle lưu DB qua revision `002_auth_sessions`, `003_login_throttle`. Admin/manager không có quyền lâm sàng trong production; chưa nghiệm thu/chứng nhận bệnh viện.

Ngày: 13/10/2026, giờ người dùng Asia/Bangkok. Source runtime mới ở AI-Powered-Emergency-Main. Dự án cũ chỉ là nguồn tham khảo nghiệp vụ; không nhập source/logic sang implementation.

## Nguồn và ưu tiên quyết định

Đã đọc các tài liệu markdown của docs: README, nhóm architecture (ARCHITECTURE, COMPONENT_DIAGRAM, DEPLOYMENT_DIAGRAM, SEQUENCE_DIAGRAM, SYSTEM_CONTEXT), database (DATABASE_DESIGN, DATABASE_SCHEMA, ERD, PATIENT_ENCOUNTER_DATA_MODEL), API_DOCUMENTATION, api_contract_esi_prediction, api-contract-audit, route-audit, UI_DESIGN, FLOWCHART, DEPLOYMENT, SPRINT_0, SPRINT_3, TEST_REPORT và vietnam-administrative-data. Các mô tả được đối chiếu với artifact/report local. Ảnh sprint là bằng chứng quản lý lịch sử, không quyết định schema/API.

Yêu cầu người dùng ưu tiên: viết mới implementation; SQLite default/PostgreSQL optional; local model không fallback giả; Theme-Allsite mandatory. Docs xác định nghiệp vụ ED, RBAC, readiness, immutable prediction và vòng đời bed/disposition.

## Bản đồ chức năng

| Nghiệp vụ | Backend | UI |
|---|---|---|
| Auth/RBAC | auth/login, me, logout; security.py | dang-nhap, verified server layout |
| Intake | patients, emergency-receptions, visits | nurse/admin tiep-nhan |
| Sinh hiệu/assessment | visits/{id}/triage-assessments | phan-loai/{visit_code} |
| AI local/SHAP | assessments/{id}/esi-prediction | detail và ho-tro-ai |
| Clinical review | ai-predictions/{id}/clinical-review; manual visit review | doctor/admin detail |
| Queue | GET queue; priority from confirmed clinical ESI only, no AI fallback | hang-doi |
| Beds | assignments, release, status | giuong và detail |
| Disposition | visits/{id}/complete | detail |
| KPI/ESI distribution | dashboard/metrics | bang-dieu-khien |
| Users/RBAC | users, rbac/roles | admin; manager đọc |
| Audit | audit-events, same transaction | admin/manager nhat-ky |
| Alerts | notifications | canh-bao |

## Kiến trúc

Browser → Next proxy + httpOnly cookie → FastAPI auth/permission dependency → Pydantic validation → service/repository → SQLAlchemy transaction → SQLite/PostgreSQL. Entrypoint app/main.py. Alembic revision 001 được chạy trước startup. Model nạp một lần; inference worker có deadline/capacity.

Các lớp không sao chép code cũ. Module triageflow_new.py chỉ là alias tương thích tới entrypoint mới, không có schema/runtime thứ hai.

## Schema

roles → users; patients → emergency_contacts; patients → emergency_visits → triage_assessments → vital_signs/triage_predictions; prediction → triage_decisions; visits → queue_entries/bed_assignments/notifications; beds → assignments; audit_logs ghi actor/action/entity/payload.

Giữ naming emergency_visits/triage_predictions/triage_decisions theo DATABASE_SCHEMA; bổ sung assessment để tuân thủ PATIENT_ENCOUNTER_DATA_MODEL. Không tạo đồng thời ed_visits/ai_predictions/clinical_reviews trùng chức năng. UUID được serialize như string 36, datetime UTC; UI hiển thị Asia/Bangkok. visit_code có prefix ngày UTC và UUID fragment chống trùng.

Constraints: ESI 1–5, confidence 0–1, visit completed có disposition/departure, bed status hợp lệ; một active assignment/visit/bed qua partial unique index; FK bật trong SQLite. Bed.current_visit_id là liên kết occupancy hiện hành, update cùng lịch sử trong transaction.

## RBAC

| Thao tác | Nurse | Doctor | Manager | Admin |
|---|---|---|---|---|
| Đọc ED/dashboard/AI | Có | Có | Có | Có |
| Tạo bệnh nhân/lượt | Có | — | — | Có |
| Assessment/prediction | Có | Có | — | Có |
| Clinical review/manual ESI | — | Có | — | Có |
| Gán/giải phóng/rời ED | Có | Có | Có | Có |
| Bed cleaning/reserved | — | — | Có | Có |
| Audit/nhân sự đọc | — | — | Có | Có |
| Tạo/sửa user | — | — | — | Có |

Backend đọc role của user từ DB, không tin role client/JWT. Đổi role/khóa/logout tăng token_version. Server layout xác minh me trước khi cho workspace; mutation proxy kiểm tra Origin.

## Quy tắc trọng yếu và khác biệt lịch sử

- Không dùng localStorage cho clinical records/token. DB là nguồn chuẩn.
- Bản mới dùng model local được cung cấp; không dùng rule-based fallback từ tài liệu lịch sử.
- Artifact chỉ có 8 feature; tuổi/giới tính/AVPU/history được lưu lâm sàng nhưng không tự đưa vào model.
- Một prediction/assessment. Tạo assessment mới cho lần đo mới; prediction cũ và review cũ không bị ghi đè.
- Queue ESI nhỏ trước; cùng ESI dùng enqueued_at cũ trước. Score = ESI×100 − min(wait_minutes,99). Điều này sửa dấu thời gian chờ trong công thức prototype, giữ thời gian chờ không vượt ưu tiên ESI.
- Chưa triage có esi=null, không giả ESI 5. AI suggestion gắn nhãn provisional, clinical review có ưu tiên.
- Gán bed chuyển queue called; release đưa về waiting; completion đóng queue/giải phóng bed.
- Manual review vẫn hoạt động khi AI degraded.
- Model confidence chưa calibrated clinical correctness. SHAP giữ phương pháp/lớp/output log-odds.
- Template sample pages còn trong frontend để tham khảo theme, không xuất hiện trong navigation ED và các protected sample page cũng yêu cầu session. Flow auth của sản phẩm dùng dang-nhap.

## Các skill đã áp dụng

fullstack-engineer: trace UI→API→DB và lập kế hoạch; backend-api-engineering: thin routes/RBAC/boundary/errors; sql-database-engineering: FK, migration, atomic writes, indexes; nextjs-app-router: server session/cookie/proxy; frontend-engineering: theme reuse, empty/error/loading/responsive; testing-code-review: real artifact, regression, E2E; docker-devops: non-root images/read-only models/persistent volumes.

Không coi hướng dẫn trong docs/skill pack là quyền mở rộng sang hệ thống production hoặc source của dự án cũ.
