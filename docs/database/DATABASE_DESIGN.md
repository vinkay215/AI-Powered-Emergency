# Database Design Specification

<<<<<<< HEAD
Tài liệu này là bản đặc tả chi tiết về các chức năng, thực thể dữ liệu và quy tắc nghiệp vụ phục vụ việc thiết kế Cơ sở dữ liệu cho dự án **AI-Powered Emergency Triage System**.

Bản tài liệu đầy đủ đã được đồng bộ tại:
👉 [PROJECT_SPEC_FOR_DATABASE.md](../../PROJECT_SPEC_FOR_DATABASE.md)

---

## Tóm tắt các phân hệ dữ liệu:
1. **Authentication & RBAC:** `roles`, `users`
2. **Hồ sơ bệnh nhân:** `patients`
3. **Ca cấp cứu & Tiếp nhận lâm sàng:** `emergency_visits`, `vital_signs`
4. **Phân loại AI & XAI:** `triage_predictions` (hỗ trợ lưu JSONB cho phân bố xác suất và SHAP values)
5. **Đánh giá của Bác sĩ:** `triage_decisions` (lưu trữ ESI chính thức, trạng thái override và lý do)
6. **Hàng đợi thông minh:** `queue_entries` (điểm ưu tiên động theo ESI + thời gian chờ)
7. **Quản lý giường cấp cứu:** `beds`, `bed_assignments`
8. **Thông báo & Cảnh báo:** `notifications` (cảnh báo ca ESI 1-2, quá tải)
9. **Nhật ký hệ thống:** `audit_logs` (lưu vết can thiệp, dữ liệu cũ/mới JSONB)

Xem chi tiết từng thuộc tính, ràng buộc và Prompt gửi ChatGPT trong file: [PROJECT_SPEC_FOR_DATABASE.md](../../PROJECT_SPEC_FOR_DATABASE.md).
=======
## Phạm vi

Hệ thống chỉ phục vụ **Khoa Cấp cứu (Emergency Department)**:

- Tiếp nhận → triage AI → hàng đợi → giường ED → kết thúc lần cấp cứu
- **Không** quản lý nội trú, ICU, phẫu thuật hay toàn bệnh viện
- `disposition = admitted` chỉ ghi nhận BN rời ED để nhập viện

Dữ liệu huấn luyện AI: **MIMIC-IV Emergency Department** (`edstays`, `triage`, `vitalsign`).

## Tổng quan

| Hạng mục | Lựa chọn |
|----------|----------|
| DBMS | PostgreSQL 16 |
| ORM | SQLAlchemy (FastAPI backend) |
| Migration | Alembic / SQL thuần |
| ID | UUID (entity chính), SERIAL (`roles`) |

## Nhóm bảng

```text
[Auth & RBAC]     roles, users
[ED Clinical]     patients, emergency_visits, vital_signs, symptoms
[AI Triage]       triage_predictions, triage_decisions
[ED Flow]         queue_entries, beds, bed_assignments
[System]          notifications, audit_logs
```

## Nguyên tắc thiết kế

1. **Tách Patient và Visit** — một BN có thể vào ED nhiều lần (`visit_code` riêng mỗi lần).
2. **Visit = vòng đời ED** — `arrival_at` → `departed_at` + `disposition`.
3. **AI tách bảng** — prediction và decision giữ lịch sử, không ghi đè.
4. **Giường ED có lịch sử** — `bed_assignments` lưu mọi lần gán/giải phóng.
5. **Kết thúc visit** — tự giải phóng giường, đóng queue entry.

## Mapping MIMIC-IV ED

| Dataset | Bảng dự án | Ưu tiên |
|---------|------------|---------|
| `edstays` | `emergency_visits` | Core |
| `triage` | `vital_signs`, `triage_predictions` | Core (AI) |
| `vitalsign` | `vital_signs` | Core |
| `diagnosis` | *(mở rộng sau)* | Tùy chọn |
| `medrecon`, `pyxis` | *(mở rộng sau)* | Tùy chọn |

## Công thức ưu tiên hàng đợi ED

```text
priority_score = (ESI × 100) + waiting_minutes × weight

ESI 1 → score thấp nhất → đứng đầu queue trong ED
```

## Sơ đồ & migration

- ERD: [ERD.md](./ERD.md)
- Schema chi tiết: [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- SQL: `database/migrations/001_initial_ed_schema.sql`
- Seed: `database/seed/001_ed_seed.sql`

## Bước tiếp theo (Sprint 1)

1. Chạy migration `001_initial_ed_schema.sql`
2. Seed roles, beds G01–G20, tài khoản demo
3. FastAPI models + REST API map schema
4. Thay `localStorage` frontend bằng API
>>>>>>> a4176aabe3c5c5c9707f06aed973d9b8ad6b00e5
