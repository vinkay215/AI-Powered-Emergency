# Database Schema

PostgreSQL 16 · naming: `snake_case` · PK: `UUID` (hoặc `SERIAL` cho `roles`).

**Phạm vi:** Khoa Cấp cứu (ED) — mỗi `emergency_visit` là một lần vào/rời ED.

---

## 1. `roles`

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | SERIAL | PK | |
| code | VARCHAR(20) | UNIQUE, NOT NULL | `admin`, `nurse`, `doctor`, `manager` |
| name | VARCHAR(50) | NOT NULL | Tên hiển thị |
| description | TEXT | | |

**Seed data**

```sql
INSERT INTO roles (code, name, description) VALUES
  ('admin', 'Admin', 'Quản trị hệ thống Khoa Cấp cứu'),
  ('nurse', 'Điều dưỡng', 'Tiếp nhận và triage tại ED'),
  ('doctor', 'Bác sĩ', 'Xác nhận ESI và quyết định lâm sàng'),
  ('manager', 'Quản lý khoa Cấp cứu', 'Giám sát queue và giường ED');
```

---

## 2. `users`

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | UUID | PK | `gen_random_uuid()` |
| role_id | INT | FK → roles.id | |
| email | VARCHAR(255) | UNIQUE, NOT NULL | |
| password_hash | VARCHAR(255) | NOT NULL | bcrypt/argon2 |
| full_name | VARCHAR(100) | NOT NULL | |
| is_active | BOOLEAN | DEFAULT true | |
| created_at | TIMESTAMPTZ | DEFAULT now() | |
| updated_at | TIMESTAMPTZ | DEFAULT now() | |

**Index:** `idx_users_role_id`, `idx_users_email`

---

## 3. `patients`

Danh mục bệnh nhân — có thể quay lại ED nhiều lần.

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | UUID | PK | |
| patient_code | VARCHAR(20) | UNIQUE, NOT NULL | VD: `P-2401` |
| full_name | VARCHAR(100) | NOT NULL | |
| age | SMALLINT | NOT NULL | |
| gender | CHAR(1) | CHECK (M/F) | |
| phone | VARCHAR(20) | | |
| created_at | TIMESTAMPTZ | DEFAULT now() | |

---

## 4. `emergency_visits`

**Core entity** — một lần vào Khoa Cấp cứu (tương đương `edstays` trong MIMIC-IV ED).

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | UUID | PK | |
| visit_code | VARCHAR(20) | UNIQUE, NOT NULL | VD: `ED-240828-001` |
| patient_id | UUID | FK → patients.id | |
| registered_by | UUID | FK → users.id | Điều dưỡng tiếp nhận |
| chief_complaint | TEXT | NOT NULL | Lý do đến khám |
| arrival_at | TIMESTAMPTZ | NOT NULL | `edstays.intime` |
| departed_at | TIMESTAMPTZ | | `edstays.outtime` — NULL khi đang trong ED |
| status | VARCHAR(30) | NOT NULL | `intake`, `awaiting_review`, `in_treatment`, `completed` |
| disposition | VARCHAR(30) | | Chỉ khi `status = completed` |
| transport_mode | VARCHAR(30) | | `walk-in`, `ambulance`, `transfer` |
| created_at | TIMESTAMPTZ | DEFAULT now() | |
| updated_at | TIMESTAMPTZ | DEFAULT now() | |

**`disposition` values** (rời ED):

| Giá trị | Mô tả |
|---------|--------|
| `discharged_home` | Xuất viện, về nhà |
| `admitted` | Nhập viện nội trú (kết thúc tại ED) |
| `transferred` | Chuyển viện |
| `left_ama` | Tự ý bỏ về |
| `deceased` | Tử vong tại ED |

**Check constraints (gợi ý):**

```sql
ALTER TABLE emergency_visits ADD CONSTRAINT chk_visit_status
  CHECK (status IN ('intake','awaiting_review','in_treatment','completed'));

ALTER TABLE emergency_visits ADD CONSTRAINT chk_disposition
  CHECK (disposition IS NULL OR disposition IN (
    'discharged_home','admitted','transferred','left_ama','deceased'
  ));

ALTER TABLE emergency_visits ADD CONSTRAINT chk_completed_has_disposition
  CHECK (status <> 'completed' OR disposition IS NOT NULL);
```

**Index:** `idx_visits_patient_id`, `idx_visits_status`, `idx_visits_arrival_at`

---

## 5. `vital_signs`

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | UUID | PK | |
| visit_id | UUID | FK → emergency_visits.id | |
| recorded_by | UUID | FK → users.id | |
| heart_rate | SMALLINT | | bpm |
| respiratory_rate | SMALLINT | | /phút |
| systolic_bp | SMALLINT | | mmHg |
| diastolic_bp | SMALLINT | | mmHg |
| spo2 | SMALLINT | | % |
| temperature | DECIMAL(4,1) | | °C |
| pain_score | SMALLINT | | 0–10 |
| recorded_at | TIMESTAMPTZ | DEFAULT now() | |

---

## 6. `symptoms`

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | UUID | PK | |
| visit_id | UUID | FK → emergency_visits.id | |
| symptom_text | TEXT | NOT NULL | |
| severity | VARCHAR(20) | | mild / moderate / severe |

---

## 7. `triage_predictions`

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | UUID | PK | |
| visit_id | UUID | FK → emergency_visits.id | |
| predicted_esi | SMALLINT | CHECK (1–5) | |
| confidence_score | DECIMAL(5,4) | | 0.0000–1.0000 |
| model_version | VARCHAR(50) | | VD: `xgb_v1.2` |
| shap_features | JSONB | | `[{feature, impact}]` |
| predicted_at | TIMESTAMPTZ | DEFAULT now() | |

---

## 8. `triage_decisions`

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | UUID | PK | |
| visit_id | UUID | FK → emergency_visits.id | |
| prediction_id | UUID | FK → triage_predictions.id | Có thể NULL |
| decided_by | UUID | FK → users.id | Bác sĩ |
| ai_esi | SMALLINT | CHECK (1–5) | |
| final_esi | SMALLINT | CHECK (1–5) | |
| decision_type | VARCHAR(20) | | `confirm` \| `override` |
| reason | TEXT | | Lý do override |
| decided_at | TIMESTAMPTZ | DEFAULT now() | |

---

## 9. `queue_entries`

Hàng đợi **trong ED** — không phải toàn viện.

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | UUID | PK | |
| visit_id | UUID | FK → emergency_visits.id, UNIQUE | |
| priority_score | DECIMAL(10,4) | NOT NULL | ESI + thời gian chờ |
| queue_position | INT | | |
| status | VARCHAR(20) | | `waiting`, `called`, `completed` |
| enqueued_at | TIMESTAMPTZ | DEFAULT now() | |
| updated_at | TIMESTAMPTZ | DEFAULT now() | |

---

## 10. `beds`

Giường **trong Khoa Cấp cứu** (không phải giường toàn viện).

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | UUID | PK | |
| bed_code | VARCHAR(10) | UNIQUE, NOT NULL | `G01`–`G20` |
| zone | VARCHAR(20) | NOT NULL | `Resus`, `Acute`, `Observation` |
| status | VARCHAR(20) | NOT NULL | `available`, `occupied`, `cleaning`, `reserved` |

**Phân khu:**

| Mã giường | Khu | Số lượng |
|-----------|-----|----------|
| G01–G04 | Resus (Hồi sức) | 4 |
| G05–G14 | Acute (Cấp cứu) | 10 |
| G15–G20 | Observation (Theo dõi) | 6 |

---

## 11. `bed_assignments`

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | UUID | PK | |
| visit_id | UUID | FK → emergency_visits.id | |
| bed_id | UUID | FK → beds.id | |
| assigned_by | UUID | FK → users.id | |
| assigned_at | TIMESTAMPTZ | DEFAULT now() | |
| released_at | TIMESTAMPTZ | | NULL = đang nằm |
| is_active | BOOLEAN | DEFAULT true | |

---

## 12. `notifications`

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | UUID | PK | |
| user_id | UUID | FK → users.id | |
| visit_id | UUID | FK → emergency_visits.id | |
| type | VARCHAR(50) | | `esi_alert`, `bed_available` |
| title | VARCHAR(200) | | |
| message | TEXT | | |
| is_read | BOOLEAN | DEFAULT false | |
| created_at | TIMESTAMPTZ | DEFAULT now() | |

---

## 13. `audit_logs`

| Cột | Kiểu | Ràng buộc | Mô tả |
|-----|------|-----------|--------|
| id | UUID | PK | |
| user_id | UUID | FK → users.id | |
| action | VARCHAR(100) | NOT NULL | `LOGIN`, `ASSIGN_BED`, `COMPLETE_VISIT` |
| entity_type | VARCHAR(50) | | `visit`, `bed`, `user` |
| entity_id | UUID | | |
| payload | JSONB | | |
| created_at | TIMESTAMPTZ | DEFAULT now() | |

---

## View: `v_ed_dashboard`

Dashboard Nurse / Doctor / Manager — chỉ BN **đang trong ED** (`status <> 'completed'`).

```sql
CREATE VIEW v_ed_dashboard AS
SELECT
  ev.id AS visit_id,
  ev.visit_code,
  p.patient_code,
  p.full_name,
  ev.chief_complaint,
  ev.status,
  ev.arrival_at,
  ev.departed_at,
  ev.disposition,
  COALESCE(td.final_esi, tp.predicted_esi) AS current_esi,
  tp.predicted_esi AS ai_esi,
  tp.confidence_score,
  b.bed_code,
  b.zone AS bed_zone,
  q.queue_position,
  q.priority_score
FROM emergency_visits ev
JOIN patients p ON p.id = ev.patient_id
LEFT JOIN LATERAL (
  SELECT * FROM triage_predictions
  WHERE visit_id = ev.id
  ORDER BY predicted_at DESC LIMIT 1
) tp ON true
LEFT JOIN LATERAL (
  SELECT * FROM triage_decisions
  WHERE visit_id = ev.id
  ORDER BY decided_at DESC LIMIT 1
) td ON true
LEFT JOIN bed_assignments ba ON ba.visit_id = ev.id
  AND ba.is_active = true AND ba.released_at IS NULL
LEFT JOIN beds b ON b.id = ba.bed_id
LEFT JOIN queue_entries q ON q.visit_id = ev.id
  AND q.status = 'waiting'
WHERE ev.status <> 'completed';
```
