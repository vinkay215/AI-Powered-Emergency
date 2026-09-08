# Entity Relationship Diagram (ERD)

Hệ thống **AI-Powered Emergency Triage** — PostgreSQL + SQLAlchemy.

**Phạm vi:** chỉ **Khoa Cấp cứu (Emergency Department)**. Mỗi `emergency_visit` = một lần vào/rời ED. Nhập viện nội trú chỉ ghi `disposition = admitted` — không quản lý ngoài khoa.

## Sơ đồ quan hệ (Mermaid)

```mermaid
erDiagram
    ROLES ||--o{ USERS : "has"
    USERS ||--o{ EMERGENCY_VISITS : "registers"
    USERS ||--o{ VITAL_SIGNS : "records"
    USERS ||--o{ TRIAGE_DECISIONS : "decides"
    USERS ||--o{ BED_ASSIGNMENTS : "assigns"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ AUDIT_LOGS : "performs"

    PATIENTS ||--o{ EMERGENCY_VISITS : "has"

    EMERGENCY_VISITS ||--o{ VITAL_SIGNS : "has"
    EMERGENCY_VISITS ||--o{ SYMPTOMS : "has"
    EMERGENCY_VISITS ||--o{ TRIAGE_PREDICTIONS : "has"
    EMERGENCY_VISITS ||--o{ TRIAGE_DECISIONS : "has"
    EMERGENCY_VISITS ||--o| QUEUE_ENTRIES : "queued_in"
    EMERGENCY_VISITS ||--o{ BED_ASSIGNMENTS : "assigned_to"

    TRIAGE_PREDICTIONS ||--o| TRIAGE_DECISIONS : "reviewed_in"

    BEDS ||--o{ BED_ASSIGNMENTS : "hosts"

    ROLES {
        int id PK
        varchar code UK "admin|nurse|doctor|manager"
        varchar name
        text description
    }

    USERS {
        uuid id PK
        int role_id FK
        varchar email UK
        varchar password_hash
        varchar full_name
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    PATIENTS {
        uuid id PK
        varchar patient_code UK "P-2401"
        varchar full_name
        smallint age
        char gender "M|F"
        varchar phone
        timestamptz created_at
    }

    EMERGENCY_VISITS {
        uuid id PK
        varchar visit_code UK "ED-240828-001"
        uuid patient_id FK
        uuid registered_by FK
        text chief_complaint
        timestamptz arrival_at
        timestamptz departed_at "NULL khi đang trong ED"
        varchar status "intake|awaiting_review|in_treatment|completed"
        varchar disposition "discharged_home|admitted|transferred|left_ama|deceased"
        varchar transport_mode "walk-in|ambulance|transfer"
        timestamptz created_at
        timestamptz updated_at
    }

    VITAL_SIGNS {
        uuid id PK
        uuid visit_id FK
        uuid recorded_by FK
        smallint heart_rate
        smallint respiratory_rate
        smallint systolic_bp
        smallint diastolic_bp
        smallint spo2
        decimal temperature
        smallint pain_score
        timestamptz recorded_at
    }

    SYMPTOMS {
        uuid id PK
        uuid visit_id FK
        text symptom_text
        varchar severity
    }

    TRIAGE_PREDICTIONS {
        uuid id PK
        uuid visit_id FK
        smallint predicted_esi "1-5"
        decimal confidence_score
        varchar model_version
        jsonb shap_features
        timestamptz predicted_at
    }

    TRIAGE_DECISIONS {
        uuid id PK
        uuid visit_id FK
        uuid prediction_id FK
        uuid decided_by FK
        smallint ai_esi
        smallint final_esi
        varchar decision_type "confirm|override"
        text reason
        timestamptz decided_at
    }

    QUEUE_ENTRIES {
        uuid id PK
        uuid visit_id FK UK
        decimal priority_score
        int queue_position
        varchar status "waiting|called|completed"
        timestamptz enqueued_at
        timestamptz updated_at
    }

    BEDS {
        uuid id PK
        varchar bed_code UK "G01-G20"
        varchar zone "Resus|Acute|Observation"
        varchar status "available|occupied|cleaning|reserved"
    }

    BED_ASSIGNMENTS {
        uuid id PK
        uuid visit_id FK
        uuid bed_id FK
        uuid assigned_by FK
        timestamptz assigned_at
        timestamptz released_at
        boolean is_active
    }

    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        uuid visit_id FK
        varchar type
        varchar title
        text message
        boolean is_read
        timestamptz created_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid user_id FK
        varchar action
        varchar entity_type
        uuid entity_id
        jsonb payload
        timestamptz created_at
    }
```

## Luồng dữ liệu trong ED

```mermaid
flowchart LR
    subgraph Intake["Tiếp nhận ED"]
        P[Patient] --> V[Emergency Visit]
        V --> VS[Vital Signs]
        V --> SY[Symptoms]
    end

    subgraph AI["Triage AI"]
        V --> TP[Triage Prediction]
        TP --> TD[Triage Decision]
    end

    subgraph Flow["Điều phối trong khoa"]
        V --> Q[Queue Entry]
        V --> BA[Bed Assignment]
        BA --> B[Bed ED G01-G20]
    end

    subgraph Exit["Rời ED"]
        V --> D[Disposition]
        D --> H[discharged_home]
        D --> A[admitted]
        D --> T[transferred]
    end

    N[Nurse] --> V
    N --> VS
    Doc[Doctor] --> TD
    N --> BA
    M[Manager/Admin] --> Q
```

## Mapping MIMIC-IV ED → Schema

| MIMIC-IV ED | Bảng dự án | Ghi chú |
|-------------|------------|---------|
| `edstays` | `emergency_visits` | `stay_id` → `visit_code`, `intime` → `arrival_at`, `outtime` → `departed_at`, `disposition` → `disposition` |
| `triage` | `vital_signs` + `triage_predictions` | `acuity` ≈ ESI, `chiefcomplaint` → `chief_complaint` |
| `vitalsign` | `vital_signs` | Sinh hiệu theo thời gian trong ED |
| `diagnosis` | *(tùy chọn Sprint sau)* | Chẩn đoán ICD gắn visit — ngoài core triage |
| `medrecon` / `pyxis` | *(tùy chọn)* | Thuốc — ngoài phạm vi Sprint 0 |

**Không dùng:** `hadm_id` (nội trú), ICU, toàn bộ MIMIC core — nằm ngoài phạm vi ED.

## Quan hệ chính

| Quan hệ | Mô tả |
|---------|--------|
| `roles` → `users` | Mỗi user thuộc 1 role trong Khoa Cấp cứu |
| `patients` → `emergency_visits` | 1 bệnh nhân có nhiều lần vào ED |
| `emergency_visits` → `vital_signs` | Sinh hiệu ghi trong lần cấp cứu |
| `emergency_visits` → `triage_predictions` | AI dự đoán ESI + SHAP |
| `emergency_visits` → `triage_decisions` | Bác sĩ confirm/override ESI |
| `emergency_visits` → `queue_entries` | Hàng đợi trong ED |
| `emergency_visits` → `bed_assignments` | Giường ED (G01–G20) |
| `beds` → `bed_assignments` | 1 giường chỉ 1 assignment active |

## Ràng buộc nghiệp vụ (ED-only)

1. **ESI cuối cùng** lấy từ `triage_decisions.final_esi` (nếu có).
2. **Giường ED**: tối đa 1 giường active/visit và 1 visit/giường.
3. **Kết thúc visit**: `status = completed` + `disposition` + `departed_at` — giải phóng giường tự động.
4. **`admitted`** = BN rời ED để nhập viện — hệ thống **không** theo dõi sau đó.
5. **Queue priority**: `priority_score = f(ESI, waiting_time)` trong phạm vi ED.

## Mapping với Frontend (prototype)

| Frontend (mock) | Bảng DB |
|-----------------|---------|
| `AuthUser.role` | `users` + `roles` |
| `PatientRecord.id` | `patients.patient_code` |
| `PatientRecord.visitId` | `emergency_visits.visit_code` |
| `vitals` | `vital_signs` |
| `aiEsi`, `shap` | `triage_predictions` |
| `confirmedEsi` | `triage_decisions.final_esi` |
| `bedId` | `bed_assignments` + `beds.bed_code` |
| `status` | `emergency_visits.status` |
| `disposition` | `emergency_visits.disposition` |

## Tài liệu liên quan

- Chi tiết cột & index: [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- Thiết kế tổng quan: [DATABASE_DESIGN.md](./DATABASE_DESIGN.md)
- Migration SQL: `database/migrations/001_initial_ed_schema.sql`
