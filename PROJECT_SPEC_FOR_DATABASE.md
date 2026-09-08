# TÀI LIỆU ĐẶC TẢ YÊU CẦU NGHIỆP VỤ & THIẾT KẾ CƠ SỞ DỮ LIỆU
## DỰ ÁN: HỆ THỐNG PHÂN LOẠI CẤP CỨU VÀ ĐIỀU PHỐI LUỒNG BỆNH NHÂN BẰNG AI (AI-POWERED EMERGENCY TRIAGE SYSTEM)

> **Mục đích tài liệu:** Tài liệu này tổng hợp toàn bộ bài toán, luồng nghiệp vụ, các phân hệ chức năng, vai trò người dùng và yêu cầu dữ liệu chi tiết. Bạn có thể sử dụng nguyên văn nội dung tài liệu này làm **Prompt ngữ cảnh gửi ChatGPT** để thiết kế Cơ sở dữ liệu (ERD, Data Dictionary, Schema PostgreSQL 16, SQLAlchemy Models).

---

## PHẦN 1: PROMPT GỢI Ý GỬI CHATGPT

```text
Bạn là một Chuyên gia Kiến trúc Dữ liệu Cấp cao (Principal Database Architect & PostgreSQL DBA). 
Dưới đây là bản Đặc tả yêu cầu nghiệp vụ và các chức năng của dự án "AI-Powered Emergency Triage System" (Hệ thống phân loại bệnh nhân cấp cứu và điều phối luồng bệnh nhân bằng AI theo thang ESI 1-5).

Nhiệm vụ của bạn:
1. Đọc và phân tích toàn bộ yêu cầu nghiệp vụ, thực thể, ràng buộc và luồng hoạt động bên dưới.
2. Thiết kế Cơ sở dữ liệu quan hệ chuẩn hóa (3NF) tối ưu cho hệ quản trị PostgreSQL 16.
3. Cung cấp:
   - Sơ đồ ERD (sử dụng cú pháp Mermaid hoặc DBML).
   - Bảng Data Dictionary chi tiết từng bảng: Tên cột, Kiểu dữ liệu PostgreSQL, Khóa (PK/FK/UK), Nullable, Default, Mô tả ý nghĩa.
   - Các Enums và Check Constraints bảo đảm tính toàn vẹn dữ liệu y tế.
   - Các Index khuyến nghị nhằm tối ưu truy vấn (Dashboard realtime, Queue ưu tiên ESI, lọc bệnh nhân).
   - Chiến lược lưu trữ Audit Log và XAI (JSONB).
   - (Tùy chọn) Mã nguồn DDL SQL hoặc Python SQLAlchemy 2.0 Models hoàn chỉnh.

Hãy bắt đầu phân tích từ tài liệu đặc tả dưới đây:
```

---

## PHẦN 2: TỔNG QUAN HỆ THỐNG & BÀI TOÁN NGHIỆP VỤ

### 1.1. Tên đề tài
* **Tên tiếng Việt:** Hệ thống phân loại bệnh nhân cấp cứu và điều phối luồng bệnh nhân bằng AI dựa trên thang đo ESI (1–5).
* **Tên tiếng Anh:** AI-Based Emergency Patient Triage and Patient Flow Management System.
* **Loại dự án:** Capstone Project (Đồ án tốt nghiệp / Hệ thống phần mềm mẫu).

### 1.2. Vấn đề thực tế & Mục tiêu hệ thống
* **Thực trạng:** Tại khoa Cấp cứu (Emergency Department - ED), lượng bệnh nhân tiếp nhận thường xuyên quá tải, tình trạng bệnh nhân diễn tiến nhanh và khó lường. Việc phân loại thủ công phụ thuộc nhiều vào kinh nghiệm chủ quan của điều dưỡng, dễ dẫn đến đánh giá thiếu chuẩn xác (under-triage hoặc over-triage) hoặc gây ùn tắc cục bộ.
* **Mục tiêu:**
  1. Hỗ trợ điều dưỡng tiếp nhận thông tin bệnh nhân, đo và nhập các chỉ số sinh hiệu (vital signs) nhanh chóng.
  2. Ứng dụng mô hình AI (Machine Learning) dự đoán mức độ khẩn cấp ESI từ 1 (nguy kịch đe dọa tính mạng) đến 5 (không khẩn cấp) kèm độ tin cậy (Confidence Score).
  3. Ứng dụng XAI (Explainable AI qua SHAP values) để giải thích lý do mô hình đưa ra dự đoán (các chỉ số sinh hiệu nào đóng vai trò chính), giúp bác sĩ hiểu rõ căn cứ của AI.
  4. Hỗ trợ bác sĩ rà soát (Doctor Review): Xác nhận (Confirm) hoặc Ghi đè (Override) mức ESI của AI kèm lý do lâm sàng (Nguyên tắc an toàn y tế: AI chỉ mang tính chất Decision Support, bác sĩ chịu trách nhiệm chuyên môn cuối cùng).
  5. Xây dựng Hàng đợi thông minh (Dynamic Priority Queue): Sắp xếp thứ tự khám kết hợp giữa mức độ ESI và thời gian chờ (tránh tình trạng bệnh nhân nhẹ ESI 4-5 bị bỏ quên vô hạn).
  6. Quản lý giường cấp cứu (Bed Management): Theo dõi tình trạng giường trống, phân bổ giường cho bệnh nhân cần lưu theo dõi/cấp cứu, giải phóng giường khi xuất viện/chuyển khoa.
  7. Giám sát Dashboard & Cảnh báo thời gian thực: Hiển thị tổng quan khoa cấp cứu, cảnh báo ngay khi có ca nặng ESI 1-2.
  8. Lưu vết toàn diện (Audit Logging): Ghi nhận toàn bộ thao tác can thiệp dữ liệu, đặc biệt là các quyết định override AI của bác sĩ.

---

## PHẦN 3: VAI TRÒ NGƯỜI DÙNG & PHÂN QUYỀN (RBAC)

Hệ thống có 3 vai trò chính hoạt động trong ca trực:

| Vai trò | Tên tiếng Anh | Quyền hạn & Chức năng trong hệ thống |
| :--- | :--- | :--- |
| **Điều dưỡng tiếp nhận** | `Nurse` | - Đăng nhập/Đăng xuất.<br>- Tìm kiếm/Tạo mới hồ sơ bệnh nhân.<br>- Mở ca cấp cứu (Emergency Visit), nhập sinh hiệu (huyết áp, SpO2, nhịp tim...), triệu chứng ban đầu.<br>- Kích hoạt AI dự đoán ESI.<br>- Xem kết quả dự đoán ban đầu của AI.<br>- Đưa bệnh nhân vào hàng đợi hoặc chuyển bác sĩ khám.<br>- Theo dõi danh sách bệnh nhân chờ. |
| **Bác sĩ cấp cứu** | `Doctor` | - Đăng nhập/Đăng xuất.<br>- Xem danh sách hàng đợi bệnh nhân được ưu tiên.<br>- Xem chi tiết ca bệnh, lịch sử bệnh, sinh hiệu.<br>- Xem kết quả dự đoán ESI của AI và biểu đồ giải thích XAI (SHAP).<br>- Thực hiện **Confirm ESI** hoặc **Override ESI** (bắt buộc nhập lý do override).<br>- Cập nhật trạng thái khám/điều trị.<br>- Chỉ định xếp giường cấp cứu.<br>- Chỉ định kết thúc ca khám (Nhập viện nội trú, Chuyển viện, Cho về). |
| **Quản lý khoa** | `Manager` | - Đăng nhập/Đăng xuất.<br>- Xem Dashboard tổng quan: số ca tiếp nhận theo ca trực, phân bố ESI 1-5, tỷ lệ buồng/giường còn trống, thời gian chờ trung bình.<br>- Nhận cảnh báo ca bệnh nguy kịch (ESI 1-2).<br>- Quản lý danh mục giường cấp cứu (Thêm/Sửa/Bảo trì giường).<br>- Tra cứu và xem lịch sử Audit Log hệ thống.<br>- Quản lý tài khoản nhân viên (Bác sĩ, Điều dưỡng). |

---

## PHẦN 4: LUỒNG HOẠT ĐỘNG NGHIỆP VỤ (END-TO-END WORKFLOW)

```text
[Bệnh nhân đến] 
       │
       ▼
1. ĐIỀU DƯỠNG TIẾP NHẬN (Patient Intake)
   - Nhập/Tìm thông tin nhân khẩu học (Họ tên, Tuổi, Giới tính, CCCD/BHYT, Tiền sử...)
   - Đo và nhập sinh hiệu (HA, Mạch, Thở, SpO2, Nhiệt độ, Đau, Ý thức AVPU...)
   - Nhập lý do vào viện (Chief Complaint)
       │
       ▼
2. AI TRIAGE & GIẢI THÍCH (AI Engine & XAI)
   - Hệ thống chuyển dữ liệu sang AI Model
   - AI trả về: Predicted ESI (1-5), Confidence Score (%), Phân bố xác suất các lớp
   - SHAP Engine tính toán các đặc trưng ảnh hưởng (Top contributing features)
       │
       ▼
3. BÁC SĨ ĐÁNH GIÁ (Doctor Review & Decision)
   - Bác sĩ xem hồ sơ + AI prediction + XAI explanation
   - Quyết định: 
       + CONFIRM: Chấp thuận ESI do AI gợi ý
       + OVERRIDE: Thay đổi ESI khác (nhập lý do: sai lệch lâm sàng, bệnh nền phức tạp...)
   - Xác lập mức ESI cuối cùng (Final ESI)
       │
       ▼
4. HÀNG ĐỢI ĐIỀU PHỐI THÔNG MINH (Dynamic Priority Queue)
   - Bệnh nhân được xếp vào hàng đợi chờ xử trí
   - Điểm ưu tiên (Priority Score) = f(Final ESI, Thời gian chờ)
   - Ca ESI 1 xử trí khẩn cấp tức thì (vào thẳng buồng hồi sức)
   - Ca ESI 2 ưu tiên hàng đầu
   - Ca ESI 3-5 xếp theo thuật toán già hóa thời gian (Aging) để tránh bị chờ quá lâu
       │
       ▼
5. PHÂN BỔ GIƯỜNG (Bed Allocation)
   - Điều dưỡng/Bác sĩ chọn giường phù hợp theo phân khu (Khu Hồi sức, Cấp cứu lưu, Khám nhanh)
   - Cập nhật trạng thái giường: AVAILABLE -> OCCUPIED
       │
       ▼
6. KẾT THÚC CA CẤP CỨU (Disposition / Discharge)
   - Bác sĩ kết luận: Cho về (Discharge), Chuyển viện (Transfer), Nhập viện nội trú (Admit)
   - Giải phóng giường: OCCUPIED -> CLEANING -> AVAILABLE
   - Hoàn tất ca cấp cứu (Emergency Visit Status = COMPLETED)
       │
       ▼
7. XUYÊN SUỐT: AUDIT LOG & NOTIFICATION
   - Ghi nhật ký mọi thao tác (Audit Log)
   - Bắn thông báo realtime khi có ca ESI 1-2 hoặc giường quá tải
```

---

## PHẦN 5: CHI TIẾT CÁC PHÂN HỆ VÀ CÁC THỰC THỂ DỮ LIỆU CẦN THIẾT

### 5.1. Phân hệ Quản lý Người dùng & Phân quyền (Authentication & RBAC)
* **Ý nghĩa:** Quản lý nhân sự y tế đăng nhập và phân chia quyền hạn nghiêm ngặt.
* **Các thực thể dự kiến:**
  1. **`roles` (Vai trò):**
     - `id`: Mã định danh vai trò (PK).
     - `name`: Tên vai trò (`NURSE`, `DOCTOR`, `MANAGER`, `ADMIN`).
     - `description`: Mô tả trách nhiệm.
  2. **`users` (Người dùng / Nhân viên y tế):**
     - `id`: Khóa chính.
     - `role_id`: Khóa ngoại liên kết `roles.id`.
     - `username`: Tên đăng nhập duy nhất (Unique).
     - `hashed_password`: Mật khẩu mã hóa.
     - `full_name`: Họ và tên đầy đủ.
     - `email`: Địa chỉ email.
     - `phone_number`: Số điện thoại.
     - `badge_id` / `license_number`: Mã nhân viên y tế / Số chứng chỉ hành nghề.
     - `is_active`: Trạng thái hoạt động (Boolean).
     - `created_at`, `updated_at`: Thời gian tạo và cập nhật.

---

### 5.2. Phân hệ Hồ sơ Bệnh nhân (Patient Management)
* **Ý nghĩa:** Quản lý thông tin định danh y tế lâu dài của bệnh nhân (1 bệnh nhân có thể đến cấp cứu nhiều lần qua các năm).
* **Các thực thể dự kiến:**
  1. **`patients` (Hồ sơ bệnh nhân):**
     - `id`: Khóa chính (UUID hoặc BigInt).
     - `patient_code`: Mã định danh y tế duy nhất (VD: `PAT-2026-0001` hoặc mã BHYT/CCCD).
     - `national_id`: Số CCCD/Hộ chiếu (Unique, có thể null nếu bệnh nhân vô danh/chưa rõ lai lịch).
     - `full_name`: Họ tên bệnh nhân (Ví dụ: "Nguyễn Văn A" hoặc "Vô danh nam 01").
     - `date_of_birth`: Ngày tháng năm sinh (Dùng tính tuổi chính xác).
     - `age`: Tuổi (được tính hoặc lưu trực tiếp nếu không rõ ngày sinh).
     - `gender`: Giới tính (`MALE`, `FEMALE`, `OTHER`, `UNKNOWN`).
     - `phone_number`: Số điện thoại liên hệ.
     - `address`: Địa chỉ cư trú.
     - `emergency_contact_name`: Tên người nhà / người liên hệ khẩn cấp.
     - `emergency_contact_phone`: Số điện thoại người liên hệ khẩn cấp.
     - `blood_type`: Nhóm máu (`A`, `B`, `AB`, `O`, kèm yếu tố Rh).
     - `allergies`: Tiền sử dị ứng (thuốc, thức ăn...).
     - `chronic_conditions`: Tiền sử bệnh mãn tính (Tiểu đường, Tăng huyết áp, Hen suyễn, Tim mạch...).
     - `created_at`, `updated_at`: Thời gian tạo và cập nhật.

---

### 5.3. Phân hệ Ca cấp cứu & Tiếp nhận ban đầu (Emergency Visits & Clinical Intake)
* **Ý nghĩa:** Quản lý từng lần vào viện cấp cứu cụ thể của bệnh nhân cùng các thông tin lâm sàng lúc nhập viện.
* **Các thực thể dự kiến:**
  1. **`emergency_visits` (Lần khám cấp cứu):**
     - `id`: Khóa chính.
     - `visit_code`: Mã ca cấp cứu duy nhất (VD: `EM-20260908-001`).
     - `patient_id`: Khóa ngoại tham chiếu `patients.id`.
     - `admitted_by_nurse_id`: Khóa ngoại tham chiếu `users.id` (Điều dưỡng tiếp nhận).
     - `primary_doctor_id`: Khóa ngoại tham chiếu `users.id` (Bác sĩ phụ trách ca, Nullable lúc mới tiếp nhận).
     - `admission_time`: Thời điểm vào viện.
     - `admission_mode`: Hình thức vào viện (`AMBULANCE_115`, `WALK_IN`, `TRANSFERRED_FROM_OTHER_HOSPITAL`).
     - `chief_complaint`: Triệu chứng / Lý do chính vào viện (Ví dụ: "Đau ngực dữ dội kèm khó thở", "Tai nạn giao thông chấn thương đầu").
     - `initial_notes`: Ghi chú thêm của điều dưỡng tiếp nhận.
     - `visit_status`: Trạng thái xử lý ca bệnh:
       * `INTAKE_PENDING`: Đang tiếp nhận nhập liệu.
       * `AI_TRIAGED`: Đã có kết quả dự đoán của AI.
       * `DOCTOR_CONFIRMED`: Bác sĩ đã chốt mức ESI.
       * `WAITING_FOR_EXAM`: Đang trong hàng đợi chờ khám.
       * `UNDER_EXAMINATION`: Đang được bác sĩ thăm khám / can thiệp.
       * `ADMITTED_TO_BED`: Đã được xếp giường cấp cứu/lưu viện.
       * `DISCHARGED`: Đã xuất viện cho về nhà.
       * `TRANSFERRED`: Chuyển viện tuyến trên.
       * `ADMITTED_INPATIENT`: Chuyển vào khoa nội trú điều trị lâu dài.
       * `DECEASED`: Tử vong.
     - `discharge_time`: Thời điểm kết thúc ca cấp cứu.
     - `discharge_disposition`: Kết luận khi ra viện (`DISCHARGED_HOME`, `ADMITTED_ICU`, `ADMITTED_WARD`, `TRANSFERRED`, `AGAINST_MEDICAL_ADVICE`, `DECEASED`).
     - `discharge_notes`: Lời dặn hoặc tóm tắt bệnh án xuất viện của bác sĩ.

  2. **`vital_signs` (Chỉ số sinh hiệu đo đạc):**
     - *Lưu ý:* Sinh hiệu có thể đo nhiều lần trong 1 ca cấp cứu (lúc vào viện, sau can thiệp 15 phút, trước xuất viện).
     - `id`: Khóa chính.
     - `visit_id`: Khóa ngoại tham chiếu `emergency_visits.id`.
     - `recorded_by_user_id`: Khóa ngoại tham chiếu `users.id` (Người đo).
     - `recorded_at`: Thời điểm đo sinh hiệu.
     - `systolic_bp`: Huyết áp tâm thu (mmHg, VD: 120).
     - `diastolic_bp`: Huyết áp tâm trương (mmHg, VD: 80).
     - `heart_rate`: Nhịp tim (lần/phút, VD: 75).
     - `respiratory_rate`: Nhịp thở (lần/phút, VD: 18).
     - `spo2`: Nồng độ oxy trong máu (%, VD: 98).
     - `temperature`: Thân nhiệt (°C, VD: 37.2).
     - `pain_score`: Thang điểm đau (0 đến 10 theo thang VAS).
     - `mental_status`: Tình trạng tri giác / thang AVPU (`ALERT`, `VERBAL`, `PAIN`, `UNRESPONSIVE`) hoặc chỉ số Glasgow Coma Scale (GCS từ 3 đến 15).
     - `blood_glucose`: Đường huyết mao mạch (mg/dL hoặc mmol/L, tùy chọn).
     - `is_triage_baseline`: Đánh dấu bản ghi sinh hiệu ban đầu dùng cho mô hình AI phân loại (Boolean, True/False).

---

### 5.4. Phân hệ Phân loại AI & Giải thích mô hình (AI Triage Engine & XAI)
* **Ý nghĩa:** Lưu trữ toàn bộ kết quả phân loại dự đoán của các mô hình Machine Learning, độ tin cậy và giải thích đặc trưng SHAP để phục vụ tính minh bạch và đánh giá mô hình.
* **Các thực thể dự kiến:**
  1. **`triage_predictions` (Dự đoán phân loại AI):**
     - `id`: Khóa chính.
     - `visit_id`: Khóa ngoại tham chiếu `emergency_visits.id`.
     - `vital_sign_id`: Khóa ngoại tham chiếu `vital_signs.id` (bộ dữ liệu sinh hiệu đầu vào cho model).
     - `model_name`: Tên thuật toán (Ví dụ: `XGBoost_Classifier`, `LightGBM`, `RandomForest`).
     - `model_version`: Phiên bản model (Ví dụ: `v1.2.0`).
     - `predicted_esi`: Mức độ ESI dự đoán (Số nguyên từ 1 đến 5).
     - `confidence_score`: Độ tin cậy của mô hình (Số thực từ 0.00 đến 1.00, VD: 0.924).
     - `class_probabilities`: Phân bố xác suất từng lớp ESI dạng JSONB (VD: `{"esi_1": 0.01, "esi_2": 0.89, "esi_3": 0.08, "esi_4": 0.01, "esi_5": 0.01}`).
     - `shap_summary`: Kết quả giải thích đặc trưng (XAI / SHAP values) lưu dạng JSONB (VD: Danh sách các feature quan trọng nhất: SpO2 âm tính mạnh, Nhịp tim nhanh dương tính...).
     - `inference_latency_ms`: Thời gian tính toán mô hình (milliseconds).
     - `created_at`: Thời điểm dự đoán.

---

### 5.5. Phân hệ Đánh giá của Bác sĩ & Ra quyết định (Doctor Review & Decision)
* **Ý nghĩa:** Lưu lại phán quyết chuyên môn cuối cùng của bác sĩ. Bác sĩ xác nhận hoặc thay đổi ESI kèm lý do. Đây là cơ sở pháp lý y khoa và dữ liệu quý giá để tái huấn luyện (Retrain) mô hình AI sau này.
* **Các thực thể dự kiến:**
  1. **`triage_decisions` (Quyết định phân loại cuối cùng):**
     - `id`: Khóa chính.
     - `visit_id`: Khóa ngoại tham chiếu `emergency_visits.id` (Unique - 1 ca cấp cứu có 1 quyết định phân loại chính thức).
     - `ai_prediction_id`: Khóa ngoại tham chiếu `triage_predictions.id` (Nullable nếu hệ thống phân loại thủ công khi AI lỗi).
     - `doctor_id`: Khóa ngoại tham chiếu `users.id` (Bác sĩ ra quyết định).
     - `final_esi`: Mức ESI chính thức được áp dụng (1 đến 5).
     - `is_overridden`: Bác sĩ có sửa đổi kết quả so với AI hay không (Boolean: True nếu `final_esi != predicted_esi`).
     - `override_reason_category`: Phân loại lý do bác sĩ ghi đè (`CLINICAL_DISCREPANCY`, `COMPLEX_COMORBIDITY`, `RAPID_DETERIORATION`, `PEDIATRIC_GERIATRIC_SPECIFIC`, `OTHER`).
     - `override_reason_detail`: Giải thích chi tiết bằng văn bản của bác sĩ.
     - `doctor_notes`: Ghi chú thêm của bác sĩ về hướng điều trị ban đầu.
     - `decided_at`: Thời điểm chốt quyết định.

---

### 5.6. Phân hệ Hàng đợi Thông minh (Smart Priority Queue)
* **Ý nghĩa:** Điều phối thứ tự bệnh nhân vào buồng khám dựa trên sự kết hợp giữa mức độ nghiêm trọng ESI và thời gian chờ tích lũy.
* **Quy tắc hàng đợi:**
  - ESI 1: Đưa thẳng vào buồng hồi sức (Resuscitation), không xếp hàng chờ.
  - ESI 2: Ưu tiên can thiệp tức thì (thời gian chờ mục tiêu < 10-15 phút).
  - ESI 3, 4, 5: Xếp theo công thức điểm ưu tiên:
    $$\text{Priority Score} = w_{\text{esi}} \times (6 - \text{Final ESI}) + w_{\text{wait}} \times \text{Wait Time (Minutes)}$$
  - Cơ chế chống "bỏ quên" (Aging): Bệnh nhân ESI 4, 5 sau khi chờ quá lâu sẽ được nâng điểm ưu tiên để được khám kịp thời, nhưng không bao giờ vượt qua ca ESI 1-2 đang nguy kịch.
* **Các thực thể dự kiến:**
  1. **`queue_entries` (Bản ghi hàng đợi):**
     - `id`: Khóa chính.
     - `visit_id`: Khóa ngoại tham chiếu `emergency_visits.id` (Unique).
     - `current_esi`: Mức ESI hiện hành (1 đến 5).
     - `calculated_priority_score`: Điểm ưu tiên được cập nhật động.
     - `queue_status`: Trạng thái trong hàng đợi:
       * `WAITING`: Đang chờ gọi tên.
       * `CALLED`: Đã gọi vào buồng khám.
       * `IN_EXAMINATION`: Bác sĩ đang khám.
       * `PAUSED_FOR_TESTS`: Tạm dừng để đi chụp X-quang / Xét nghiệm máu.
       * `COMPLETED`: Đã khám xong.
       * `CANCELLED` / `LEFT_WITHOUT_BEING_SEEN`: Bệnh nhân tự ý bỏ về.
     - `joined_queue_at`: Thời điểm vào hàng đợi.
     - `called_at`: Thời điểm được gọi vào khám.
     - `examination_started_at`: Thời điểm bắt đầu khám thực tế.
     - `queue_notes`: Ghi chú điều phối.

---

### 5.7. Phân hệ Quản lý Giường Cấp cứu (Bed Management)
* **Ý nghĩa:** Quản lý cơ sở vật chất buồng/giường cấp cứu, theo dõi tỷ lệ lấp đầy, điều phối giường cho bệnh nhân cần nằm theo dõi.
* **Các thực thể dự kiến:**
  1. **`beds` (Danh mục giường bệnh):**
     - `id`: Khóa chính.
     - `bed_code`: Mã số giường (Ví dụ: `BED-ICU-01`, `BED-OBS-05`, `BED-RESUS-02`).
     - `department_zone`: Phân khu cấp cứu:
       * `RESUSCITATION`: Khu hồi sức tích cực (dành cho ESI 1).
       * `ACUTE_CARE`: Khu cấp cứu can thiệp nhanh (dành cho ESI 2-3).
       * `OBSERVATION`: Khu lưu theo dõi ngắn hạn (dành cho ESI 3-4).
       * `FAST_TRACK`: Khu khám và xử lý nhanh (dành cho ESI 4-5).
     - `bed_status`: Tình trạng giường:
       * `AVAILABLE`: Giường trống sẵn sàng nhận bệnh.
       * `OCCUPIED`: Đang có bệnh nhân nằm.
       * `CLEANING`: Đang vệ sinh / khử khuẩn.
       * `MAINTENANCE`: Đang hỏng / bảo trì.
     - `is_active`: Giường còn sử dụng hay ngừng (Boolean).
     - `created_at`, `updated_at`.

  2. **`bed_assignments` (Lịch sử phân bổ giường cho bệnh nhân):**
     - `id`: Khóa chính.
     - `bed_id`: Khóa ngoại tham chiếu `beds.id`.
     - `visit_id`: Khóa ngoại tham chiếu `emergency_visits.id`.
     - `assigned_by_user_id`: Khóa ngoại tham chiếu `users.id` (Người phân giường).
     - `assigned_at`: Thời điểm nhận giường.
     - `released_at`: Thời điểm trả giường (Null nếu đang nằm).
     - `release_reason`: Lý do trả giường (`DISCHARGED`, `TRANSFERRED_WARD`, `MOVED_ANOTHER_BED`, `DECEASED`).
     - `notes`: Ghi chú về trang thiết bị kèm theo giường (máy thở, monitor...).

---

### 5.8. Phân hệ Thông báo & Cảnh báo (Notifications & Alerts)
* **Ý nghĩa:** Đẩy các cảnh báo quan trọng theo thời gian thực (WebSockets / Toast notification) cho nhân viên y tế và quản lý.
* **Các thực thể dự kiến:**
  1. **`notifications` (Thông báo):**
     - `id`: Khóa chính.
     - `recipient_user_id`: Khóa ngoại tham chiếu `users.id` (Nullable nếu gửi cho cả nhóm theo Role).
     - `target_role`: Vai trò nhận thông báo (`ALL`, `DOCTOR`, `NURSE`, `MANAGER`).
     - `visit_id`: Khóa ngoại tham chiếu `emergency_visits.id` (Nullable).
     - `notification_type`: Phân loại thông báo:
       * `CRITICAL_PATIENT_ALERT`: Cảnh báo ca bệnh nguy kịch mới (ESI 1 hoặc ESI 2).
       * `QUEUE_WAIT_TIME_EXCEEDED`: Cảnh báo bệnh nhân chờ vượt quá ngưỡng an toàn.
       * `BED_CAPACITY_WARNING`: Cảnh báo khoa cấp cứu sắp hết giường trống (>90% công suất).
       * `DOCTOR_OVERRIDE_ALERT`: Thông báo bác sĩ đã điều chỉnh mức phân loại của AI.
     - `title`: Tiêu đề thông báo.
     - `message`: Nội dung tóm tắt cảnh báo.
     - `is_read`: Đã xem hay chưa (Boolean).
     - `created_at`: Thời điểm phát thông báo.

---

### 5.9. Phân hệ Nhật ký Kiểm toán (Audit Logs)
* **Ý nghĩa:** Đảm bảo tính minh bạch, phục vụ thanh tra y tế, rà soát pháp lý khi xảy ra sự cố y khoa và phân tích hành vi người dùng.
* **Các thực thể dự kiến:**
  1. **`audit_logs` (Nhật ký hệ thống):**
     - `id`: Khóa chính (BigInt / UUID).
     - `user_id`: Khóa ngoại tham chiếu `users.id` (Người thực hiện hành động, Nullable nếu hệ thống tự kích hoạt).
     - `action`: Mã hành động (Ví dụ: `USER_LOGIN`, `PATIENT_CREATE`, `VITAL_SIGNS_CREATE`, `AI_PREDICTION_RUN`, `ESI_OVERRIDE`, `BED_ASSIGN`, `PATIENT_DISCHARGE`).
     - `table_name`: Tên bảng bị tác động (Ví dụ: `triage_decisions`, `emergency_visits`).
     - `record_id`: ID bản ghi bị tác động.
     - `old_values`: Giá trị trước khi sửa đổi (JSONB).
     - `new_values`: Giá trị mới sau khi sửa đổi (JSONB).
     - `ip_address`: Địa chỉ IP của máy trạm.
     - `user_agent`: Thông tin trình duyệt/thiết bị.
     - `created_at`: Thời điểm ghi nhận (Mặc định `CURRENT_TIMESTAMP`).

---

## PHẦN 6: CÁC QUY TẮC NGHIỆP VỤ & RÀNG BUỘC TOÀN VẸN (BUSINESS RULES & CONSTRAINTS)

Khi thiết kế Database, cần lưu ý các quy tắc nghiệp vụ bất biến sau:

1. **Ràng buộc thang ESI (Emergency Severity Index):**
   - Giá trị `predicted_esi` và `final_esi` chỉ được phép là số nguyên từ 1 đến 5:
     * **ESI 1:** Đe dọa tính mạng ngay tức khắc (Resuscitation - Ngưng tim ngưng thở, sốc nặng).
     * **ESI 2:** Tình huống nguy cơ cao, lú lẫn, đau dữ dội, sinh hiệu bất thường nghiêm trọng (Emergent).
     * **ESI 3:** Cần nhiều nguồn lực y tế (Xét nghiệm, X-quang, truyền dịch) nhưng sinh hiệu ổn định (Urgent).
     * **ESI 4:** Cần 1 nguồn lực y tế đơn giản (Non-urgent).
     * **ESI 5:** Không cần nguồn lực y tế cận lâm sàng nào (Khám nhẹ, thay băng, kê đơn).
2. **Ràng buộc Override của Bác sĩ:**
   - Nếu `is_overridden = TRUE` (nghĩa là `final_esi != predicted_esi`), bắt buộc `override_reason_category` và `override_reason_detail` không được để trống (`NOT NULL` hoặc có trigger kiểm tra).
3. **Ràng buộc Sinh hiệu (Vital Signs):**
   - Huyết áp tâm thu (`systolic_bp`) phải lớn hơn Huyết áp tâm trương (`diastolic_bp`).
   - `spo2` nằm trong khoảng $0 \le \text{SpO2} \le 100$.
   - `heart_rate` nằm trong khoảng $0 < \text{HR} \le 300$.
   - `respiratory_rate` nằm trong khoảng $0 < \text{RR} \le 100$.
   - `temperature` nằm trong khoảng $30.0 \le \text{Temp} \le 45.0$.
   - `pain_score` nằm trong khoảng $0 \le \text{Pain} \le 10$.
4. **Ràng buộc Phân bổ Giường (Bed Allocation):**
   - Tại một thời điểm, một giường chỉ được gán cho tối đa 01 bệnh nhân có `released_at IS NULL` (Tránh 2 bệnh nhân nằm cùng 1 giường).
   - Khi một bệnh nhân đang có một giường chưa trả (`released_at IS NULL`), không được gán thêm giường thứ hai nếu chưa giải phóng giường cũ.
5. **Ràng buộc Tính hợp lệ của Ca cấp cứu:**
   - `discharge_time` (nếu có) phải lớn hơn hoặc bằng `admission_time`.
   - Một bệnh nhân chỉ nên có tối đa 01 ca cấp cứu ở trạng thái "chưa kết thúc" (`visit_status NOT IN ('DISCHARGED', 'TRANSFERRED', 'ADMITTED_INPATIENT', 'DECEASED')`).

---

## PHẦN 7: YÊU CẦU KỸ THUẬT CHO POSTGRESQL & ORM (FASTAPI / SQLALCHEMY)

1. **Hệ quản trị CSDL:** PostgreSQL 16+.
2. **Kiểu khóa chính (PK):** Khuyến nghị sử dụng `UUIDv7` hoặc `BIGSERIAL / BIGINT IDENTITY` để tối ưu hóa hiệu năng ghi chép với khối lượng lớn.
3. **Lưu trữ dữ liệu phi cấu trúc:** 
   - Dùng kiểu `JSONB` cho các trường: `class_probabilities`, `shap_summary`, `old_values`, `new_values`.
4. **Thời gian (Timestamps):** Sử dụng `TIMESTAMP WITH TIME ZONE` (`TIMESTAMPTZ`) cho mọi trường thời gian để tránh lỗi lệch múi giờ.
5. **Đánh chỉ mục (Indexing Strategy):**
   - Đánh Index trên: `patient_code`, `national_id`, `visit_code`.
   - Đánh Composite Index trên `emergency_visits(visit_status, admission_time)` để tăng tốc query màn hình danh sách và queue.
   - Đánh Index trên `queue_entries(queue_status, calculated_priority_score DESC)` để load danh sách gọi khám tức thì.
   - Đánh Index trên `beds(bed_status, department_zone)`.
6. **Xóa mềm (Soft Delete):** Cân nhắc trường `is_deleted` hoặc `deleted_at` cho các bảng `patients`, `users`, `beds` để tránh mất dữ liệu lịch sử y khoa khi nhân viên vô tình xóa.

---

## PHẦN 8: DANH SÁCH BẢNG TỔNG KẾT

| STT | Tên bảng (Table Name) | Thuộc phân hệ | Mục đích chính |
| :---: | :--- | :--- | :--- |
| 1 | `roles` | Authentication & RBAC | Danh mục các vai trò (Nurse, Doctor, Manager). |
| 2 | `users` | Authentication & RBAC | Tài khoản người dùng, nhân viên y tế khoa cấp cứu. |
| 3 | `patients` | Patient Management | Thông tin nhân khẩu học và hồ sơ gốc của bệnh nhân. |
| 4 | `emergency_visits` | Emergency Visit | Quản lý từng lần vào cấp cứu của bệnh nhân. |
| 5 | `vital_signs` | Clinical Intake | Lưu trữ các lần đo chỉ số sinh hiệu (HA, mạch, SpO2...). |
| 6 | `triage_predictions` | AI Triage & XAI | Lưu kết quả dự đoán ESI, độ tin cậy và SHAP values từ AI. |
| 7 | `triage_decisions` | Doctor Review | Quyết định chốt ESI của bác sĩ (confirm/override) & lý do. |
| 8 | `queue_entries` | Smart Queue | Quản lý hàng đợi và điểm ưu tiên động cho bệnh nhân. |
| 9 | `beds` | Bed Management | Danh mục giường bệnh và phân khu chức năng trong khoa. |
| 10 | `bed_assignments` | Bed Management | Lịch sử xếp giường và giải phóng giường cho bệnh nhân. |
| 11 | `notifications` | Notification & Alert | Cảnh báo ca nặng ESI 1-2, quá tải hàng đợi, thiếu giường. |
| 12 | `audit_logs` | Audit Log & Security | Ghi vết toàn bộ hành vi, chỉnh sửa dữ liệu, bảo đảm pháp lý. |

---
*Tài liệu được biên soạn dựa trên cấu trúc dự án chuẩn Monorepo của AI-Powered Emergency Triage System.*
