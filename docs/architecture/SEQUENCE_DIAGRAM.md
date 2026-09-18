# Sơ đồ Tuần tự (Sequence Diagram) — Hệ thống TriageFlow Cấp cứu

Tài liệu này mô tả sơ đồ tuần tự chi tiết biểu diễn sự tương tác giữa **Frontend (Client UI)**, **Backend API (FastAPI)**, **AI Service (FastAPI/PyTorch)**, **Database (PostgreSQL)**, **Cache/Queue (Redis)**, và **WebSocket Gateway** theo 6 giai đoạn vận hành của hệ thống TriageFlow.

---

## 📌 1. Sơ đồ Tuần tự Tổng thể (Overall System Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor Nurse as 🩺 Điều dưỡng (Nurse)
    actor Doctor as 👨‍⚕️ Bác sĩ (Doctor)
    participant FE as 🖥️ Frontend (Next.js UI)
    participant BE as ⚙️ Backend API (FastAPI)
    participant AI as 🤖 AI Inference Service
    participant DB as 🗄️ Database (PostgreSQL)
    participant WS as 🔄 WebSocket / Redis PubSub
    participant Log as 📜 Audit Logger

    %% GIAI ĐOẠN 1: TIẾP NHẬN
    rect rgb(240, 248, 255)
    note over Nurse, FE: 🔹 GIAI ĐOẠN 1: Tiếp nhận bệnh nhân & Nhập dữ liệu
    Nurse->>FE: 1.1 Đăng nhập (RBAC: Role=Nurse)
    FE->>BE: POST /api/v1/auth/login
    BE-->>FE: Trả về JWT Token (Role: Nurse)
    Nurse->>FE: 1.2 Nhập thông tin BN (Họ tên, sinh hiệu, tiền sử, triệu chứng)
    FE->>FE: 1.3 Client Validation (bắt buộc: HR, BP, SpO2, Temp, RR)
    end

    %% GIAI ĐOẠN 2: AI & SONG SONG XẾP GIƯỜNG
    rect rgb(255, 245, 238)
    note over FE, AI: 🔹 GIAI ĐOẠN 2: AI đánh giá ESI & Xếp giường (Song song)
    par Nhánh 1: Gọi AI Predict ESI
        FE->>BE: POST /api/v1/triage/assess (vitals, symptoms)
        BE->>AI: POST /predict (vitals + text NLP)
        alt AI Response thành công (< 50ms)
            AI-->>BE: ESI Score (1-5), Confidence (%), SHAP values
        else Fallback khi AI Timeout / Lỗi (Timeout > 100ms)
            BE->>Log: Ghi nhận cảnh báo AI Timeout/Error
            BE-->>FE: Fallback Mode (ESI=Manual, Flag AI_FAILED)
            Nurse->>FE: Phân loại ESI thủ công trên UI
        end
    and Nhánh 2: Xếp giường tạm / Hàng chờ giường
        Nurse->>FE: Chọn giường trống (ví dụ: G-05) hoặc gán danh sách chờ
        FE->>BE: POST /api/v1/beds/assign (patient_id, bed_id)
        BE->>DB: UPDATE bed status = OCCUPIED
    end
    end

    %% GIAI ĐOẠN 3: HÀNG ĐỢI ƯU TIÊN & WEBSOCKET
    rect rgb(240, 255, 240)
    note over BE, WS: 🔹 GIAI ĐOẠN 3: Hàng đợi ưu tiên & Phát cảnh báo tức thời
    BE->>BE: 3.1 Tính Priority Score = f(ESI, Waiting_Time)
    BE->>DB: 3.2 Lưu hồ sơ ca bệnh (status = AWAITING_DOCTOR)
    BE->>WS: 3.3 Broadcast Event `PATIENT_TRIAGED` (patient_id, ESI, score)
    WS-->>FE: Đồng bộ Dashboard Bác sĩ & Quản lý realtime
    opt Nếu ESI là 1 hoặc 2 (Critical / Emergent)
        BE->>WS: 3.4 Broadcast Event `CRITICAL_ALERT` (ESI 1-2)
        WS-->>FE: Kích hoạt Âm thanh Cảnh báo + Nháy đỏ Màn hình Bác sĩ (< 1s)
    end
    end

    %% GIAI ĐOẠN 4: BÁC SĨ XÁC NHẬN / OVERRIDE
    rect rgb(255, 250, 205)
    note over Doctor, Log: 🔹 GIAI ĐOẠN 4: Bác sĩ xem, xác nhận hoặc ghi đè ESI
    Doctor->>FE: 4.1 Xem hàng đợi (sắp xếp theo priority_score) & chọn ca
    FE->>BE: GET /api/v1/triage/details/{patient_id}
    BE-->>FE: Trả thông tin sinh hiệu, gợi ý ESI AI & SHAP features
    Doctor->>FE: 4.2 Xác nhận ESI AI hoặc Ghi đè (Override)
    alt Trường hợp Ghi đè (Override ESI)
        Doctor->>FE: Chọn ESI mới + Nhập lý do bắt buộc (Reason text)
        FE->>BE: POST /api/v1/triage/override (patient_id, new_esi, reason)
    else Xác nhận theo AI
        FE->>BE: POST /api/v1/triage/confirm (patient_id, confirmed_esi)
    end
    BE->>DB: Update confirmed_esi, status = IN_TREATMENT
    BE->>Log: 4.3 Ghi Audit Log (actor_id, action, prev_esi, new_esi, reason)
    BE->>WS: Broadcast `PATIENT_STATUS_UPDATED` (IN_TREATMENT)
    WS-->>FE: Cập nhật danh sách trên mọi màn hình
    end

    %% GIAI ĐOẠN 5: ĐIỀU TRỊ & THEO DÕI
    rect rgb(248, 248, 255)
    note over Nurse, BE: 🔹 GIAI ĐOẠN 5: Điều trị & Theo dõi diễn tiến
    loop Định kỳ đo lại sinh hiệu & Theo dõi
        Nurse->>FE: Nhập sinh hiệu mới (Lần 2, Lần 3...)
        FE->>BE: POST /api/v1/vitals/re-assess
        alt Bệnh nhân chuyển biến xấu
            BE->>BE: Re-calculate Priority Score & Kích hoạt Re-triage
            BE->>WS: Broadcast `RE_TRIAGE_ALERT` (Tăng độ ưu tiên trong Queue)
        end
    end
    end

    %% GIAI ĐOẠN 6: KẾT THÚC CA BỆNH
    rect rgb(255, 240, 245)
    note over Doctor, DB: 🔹 GIAI ĐOẠN 6: Kết thúc ca bệnh & Giải phóng giường
    Doctor->>FE: 6.1 Quyết định Kết thúc (Xuất viện / Nhập viện / Chuyển viện / Tử vong)
    FE->>BE: POST /api/v1/cases/disposition (disposition_type, notes)
    BE->>DB: 6.2 Update patient status = COMPLETED / EXIT_ED
    BE->>DB: 6.3 Update bed status: OCCUPIED -> PENDING_CLEANING -> AVAILABLE
    BE->>Log: 6.4 Ghi Audit Log kết thúc ca bệnh & giải phóng giường
    BE->>WS: 6.5 Broadcast `BED_RELEASED` & `QUEUE_REMOVED`
    WS-->>FE: Giải phóng giường trên Bed Map & Xóa ca bệnh khỏi Emergency Queue
    end
```

---

## 📋 2. Bảng Tóm tắt Dữ liệu Vào/Ra (Input/Output Data Spec) Theo Giai đoạn

| Giai đoạn | Actor / System | Dữ liệu Đầu Vào (Input) | Dữ liệu Đầu Ra (Output) | Tác động Hệ thống |
|---|---|---|---|---|
| **1. Tiếp nhận** | Nurse / FE / BE | Mã/Tên BN cũ hoặc mới, Sinh hiệu, Tiền sử, Mô tả triệu chứng | Profile Bệnh nhân mới, Request Dữ liệu Chuẩn hóa | Validate client/server, lưu bản nháp ca bệnh |
| **2. AI & Xếp giường** | AI Service / Nurse | Tabular (HR, BP, SpO2, Temp, RR) + Text description | `esi_level` (1-5), `confidence` (%), `shap_explanation` (JSON) | Fallback thủ công nếu AI timeout > 100ms; Gán giường tạm |
| **3. Priority Queue** | Backend / Redis / WS | `esi_level`, `created_at` (thời gian chờ) | `priority_score`, Event `CRITICAL_ALERT`, Broadcast WS | Sắp xếp hàng đợi linh hoạt; Bật chuông/nháy đỏ nếu ESI 1-2 |
| **4. Xác nhận / Override** | Doctor / Log | `patient_id`, `confirmed_esi`, `override_reason` (nếu có) | State `IN_TREATMENT`, Bản ghi `audit_logs` đầy đủ | Khóa ESI chính thức, cập nhật Audit Log không thể sửa đổi |
| **5. Điều trị** | Nurse / Doctor | Sinh hiệu đo lặp lại, Diễn tiến lâm sàng, Thuốc/Y lệnh | Lịch sử sinh hiệu (Vitals Log), Re-triage Flag | Cập nhật lại Priority Score nếu sinh hiệu xấu đi |
| **6. Kết thúc ca** | Doctor / BE / DB | `disposition_type` (discharged/admitted/transferred/deceased) | Status `COMPLETED`, Trạng thái giường `PENDING_CLEANING` -> `AVAILABLE` | Giải phóng giường ED, đưa ca bệnh khỏi queue hoạt động |

---

## 🔒 3. Cross-Cutting Services (Các Dịch vụ Xuyên suốt)

1. **Audit Logging Service**:
   - Ghi lại tất cả thao tác làm thay đổi dữ liệu nhạy cảm: `action_type`, `performed_by` (user_id & role), `patient_id`, `old_value`, `new_value`, `reason`, `timestamp`.
2. **Alert Engine (Nền)**:
   - Quét liên tục thời gian chờ trong queue (nếu BN ESI 3-4 chờ quá 30-60 phút -> cảnh báo leo thang).
   - Kiểm tra ngưỡng giường trống (< 10% giường trống -> cảnh báo tải khoa).
3. **WebSocket Hub**:
   - Đảm bảo kênh truyền 2 chiều giữa Backend với Frontend của Điều dưỡng, Bác sĩ, Trưởng khoa.
   - Trực tiếp đẩy sự kiện cập nhật tức thời (< 100ms latency).


