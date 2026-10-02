# API Contract: AI ESI Prediction

> **Endpoint:** `POST /api/v1/triage-assessments/{assessment_id}/esi-prediction`
>
> **Mục đích:** Gọi mô hình AI để dự đoán mức ESI (Emergency Severity Index) cho một triage assessment đã có đầy đủ dữ liệu sinh hiệu.

---

## 1. Tổng quan

| Thuộc tính         | Giá trị                                                              |
| :----------------- | :------------------------------------------------------------------- |
| **HTTP Method**    | `POST`                                                               |
| **URL**            | `/api/v1/triage-assessments/{assessment_id}/esi-prediction`          |
| **Authentication** | Bearer Token (JWT)                                                   |
| **Authorization**  | Chỉ role `nurse` và `doctor`                                         |
| **Content-Type**   | Không yêu cầu request body (server tự tổng hợp dữ liệu)            |
| **Response Type**  | `application/json`                                                   |
| **Mô hình gọi**   | **Synchronous** — client gửi request, chờ kết quả trả về ngay       |

---

## 2. Luồng xử lý (Processing Flow)

```mermaid
sequenceDiagram
    participant C as Client (Nurse/Doctor)
    participant B as Backend API
    participant DB as PostgreSQL
    participant AI as AI Inference Service

    C->>B: POST /triage-assessments/{id}/esi-prediction
    B->>B: Xác thực JWT + Kiểm tra role
    B->>DB: Lấy TriageAssessment + VitalSigns + Patient
    B->>B: Kiểm tra ready_for_inference = true

    alt Chưa đủ dữ liệu
        B-->>C: 422 ASSESSMENT_NOT_READY
    end

    B->>B: Tổng hợp input_snapshot
    B->>AI: Gửi input_snapshot cho model
    AI-->>B: predicted_esi, confidence, class_probabilities, shap_values
    B->>DB: Lưu AiPrediction record
    B-->>C: 201 EsiPredictionResponse
```

---

## 3. Path Parameters

| Tham số          | Kiểu   | Bắt buộc | Mô tả                                         |
| :--------------- | :----- | :------: | :--------------------------------------------- |
| `assessment_id`  | `UUID` | ✅        | ID của triage assessment cần dự đoán ESI       |

---

## 4. Request

**Không yêu cầu request body.** Server tự động tổng hợp dữ liệu đầu vào từ:

1. **TriageAssessment** → `chief_complaint`
2. **VitalSign** (bản ghi hợp lệ mới nhất) → 6 chỉ số sinh hiệu
3. **Patient** → `age` (tính từ `date_of_birth`), `biological_sex`

### 4.1. Input Snapshot (server tổng hợp)

Dữ liệu đầu vào mà server gửi cho AI model và lưu lại để truy vết:

```json
{
  "assessment_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "chief_complaint": "Đau ngực dữ dội, khó thở",
  "processed_symptoms": ["chest_pain", "shortness_of_breath", "severity_high"],
  "patient_demographics": {
    "age": 45,
    "biological_sex": "male"
  },
  "vital_signs": {
    "temperature_c": 37.2,
    "heart_rate_bpm": 112,
    "respiratory_rate_bpm": 24,
    "spo2_percent": 94.0,
    "systolic_bp_mmhg": 108,
    "diastolic_bp_mmhg": 70
  }
}
```

---

## 5. Response

### 5.1. Thành công — `201 Created`

```json
{
  "prediction_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "assessment_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "model_version_id": "b1c2d3e4-f5a6-7890-bcde-f12345678901",
  "model_version": "esi-xgboost-v2.1.0",
  "predicted_esi": 2,
  "confidence": 0.70,
  "class_probabilities": {
    "esi_1": 0.05,
    "esi_2": 0.70,
    "esi_3": 0.15,
    "esi_4": 0.08,
    "esi_5": 0.02
  },
  "xai_explanation": {
    "shap_values": {
      "heart_rate_bpm": 0.35,
      "chief_complaint": 0.28,
      "spo2_percent": -0.22,
      "systolic_bp_mmhg": 0.18,
      "respiratory_rate_bpm": 0.12,
      "age": 0.10,
      "temperature_c": -0.05,
      "diastolic_bp_mmhg": 0.03,
      "biological_sex": -0.02
    },
    "top_contributing_factors": [
      {
        "feature_name": "heart_rate_bpm",
        "feature_value": 112,
        "shap_value": 0.35
      },
      {
        "feature_name": "chief_complaint",
        "feature_value": "Đau ngực",
        "shap_value": 0.28
      },
      {
        "feature_name": "spo2_percent",
        "feature_value": 94.0,
        "shap_value": -0.22
      },
      {
        "feature_name": "systolic_bp_mmhg",
        "feature_value": 108,
        "shap_value": 0.18
      },
      {
        "feature_name": "respiratory_rate_bpm",
        "feature_value": 24,
        "shap_value": 0.12
      }
    ],
    "base_value": 3.0
  },
  "input_snapshot": {
    "assessment_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "chief_complaint": "Đau ngực",
    "patient_demographics": {
      "age": 45,
      "biological_sex": "male"
    },
    "vital_signs": {
      "temperature_c": 37.2,
      "heart_rate_bpm": 112,
      "respiratory_rate_bpm": 24,
      "spo2_percent": 94.0,
      "systolic_bp_mmhg": 108,
      "diastolic_bp_mmhg": 70
    }
  },
  "latency_ms": 45,
  "predicted_at": "2026-10-02T05:00:00Z"
}
```

### 5.2. Response Schema

| Trường                     | Kiểu                       | Mô tả                                                                        |
| :------------------------- | :-------------------------- | :---------------------------------------------------------------------------- |
| `prediction_id`            | `UUID`                      | ID duy nhất của kết quả dự đoán                                               |
| `assessment_id`            | `UUID`                      | ID của triage assessment được dùng làm đầu vào                                |
| `model_version_id`         | `UUID`                      | ID phiên bản model AI đã thực hiện dự đoán                                    |
| `model_version`            | `string`                    | Tên phiên bản model, ghép từ `model_name + '-' + version`                     |
| `predicted_esi`            | `int` (1–5)                 | Mức ESI được AI dự đoán                                                       |
| `confidence`               | `decimal` (0.0–1.0)         | Độ tin cậy = `max(esi_1..esi_5)` trong `class_probabilities`                  |
| `class_probabilities`      | `EsiClassProbabilities`     | Xác suất cho từng mức ESI (tổng ≈ 1.0)                                       |
| `xai_explanation`          | `XaiExplanation`            | Giải thích SHAP chi tiết                                                      |
| `input_snapshot`           | `EsiPredictionInput`        | Bản ghi đầy đủ dữ liệu đầu vào đã dùng (audit trail)                        |
| `latency_ms`               | `int` (≥ 0)                 | Thời gian inference thuần túy (ms), không gồm DB/network                      |
| `predicted_at`             | `datetime` (ISO 8601, UTC)  | Thời điểm hoàn thành dự đoán (server-side timestamp)                          |

### 5.3. Các object lồng nhau

#### `EsiClassProbabilities`

| Trường    | Kiểu                | Mô tả                               |
| :-------- | :------------------- | :----------------------------------- |
| `esi_1`   | `decimal` (0.0–1.0)  | Xác suất ESI-1 (Hồi sức)            |
| `esi_2`   | `decimal` (0.0–1.0)  | Xác suất ESI-2 (Cấp cứu)            |
| `esi_3`   | `decimal` (0.0–1.0)  | Xác suất ESI-3 (Khẩn cấp)           |
| `esi_4`   | `decimal` (0.0–1.0)  | Xác suất ESI-4 (Ít khẩn cấp)        |
| `esi_5`   | `decimal` (0.0–1.0)  | Xác suất ESI-5 (Không khẩn cấp)     |

> **Ràng buộc:** `esi_1 + esi_2 + esi_3 + esi_4 + esi_5 ≈ 1.0` (sai số cho phép ±0.05 do làm tròn floating-point từ ML framework)

#### `XaiExplanation`

| Trường                      | Kiểu                             | Mô tả                                                                    |
| :-------------------------- | :------------------------------- | :------------------------------------------------------------------------ |
| `shap_values`               | `dict[string, decimal]`          | SHAP value cho từng feature. Dương = nghiêm trọng hơn                     |
| `top_contributing_factors`  | `list[ShapFeatureContribution]`  | Top features ảnh hưởng nhất (tối đa 9), sắp xếp \|shap_value\| giảm dần|
| `base_value`                | `decimal`                        | Giá trị dự đoán trung bình trên toàn tập huấn luyện (trước SHAP)         |

#### `ShapFeatureContribution`

| Trường           | Kiểu              | Mô tả                                        |
| :--------------- | :----------------- | :-------------------------------------------- |
| `feature_name`   | `string`           | Tên feature                                   |
| `feature_value`  | `decimal \| string` | Giá trị thực tế của feature                  |
| `shap_value`     | `decimal`          | Giá trị SHAP — mức ảnh hưởng lên dự đoán     |

#### `EsiPredictionInput` (input_snapshot)

| Trường                   | Kiểu                    | Mô tả                            |
| :----------------------- | :----------------------- | :-------------------------------- |
| `assessment_id`          | `UUID`                   | ID assessment                     |
| `chief_complaint`        | `string`                 | Lý do đến khám                   |
| `patient_demographics`   | `PatientDemographics`    | Tuổi + giới tính                 |
| `vital_signs`            | `VitalSignsSnapshot`     | 6 chỉ số sinh hiệu              |

---

## 6. Mã lỗi (Error Responses)

Tất cả error response đều theo format chuẩn:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Mô tả lỗi tiếng Việt",
    "details": []
  }
}
```

### 6.1. Bảng mã lỗi

| HTTP Status | Error Code                  | Mô tả                                                                                 |
| :---------: | :-------------------------- | :------------------------------------------------------------------------------------- |
| `401`       | `AUTHENTICATION_REQUIRED`   | Không có hoặc token JWT không hợp lệ/hết hạn                                          |
| `403`       | `FORBIDDEN`                 | User không có quyền (role không phải `nurse` hoặc `doctor`)                            |
| `404`       | `ASSESSMENT_NOT_FOUND`      | Không tìm thấy triage assessment với `assessment_id` đã cho                            |
| `409`       | `PREDICTION_ALREADY_EXISTS` | Assessment này đã có kết quả dự đoán AI (tránh trùng lặp)                             |
| `422`       | `ASSESSMENT_NOT_READY`      | Assessment chưa đạt `ready_for_inference = true` — thiếu dữ liệu sinh hiệu            |
| `422`       | `PATIENT_DATA_INCOMPLETE`   | Thiếu thông tin bệnh nhân cần thiết (tuổi hoặc giới tính)                              |
| `422`       | `NO_ACTIVE_MODEL`           | Không có model AI nào ở trạng thái `active` trong hệ thống                             |
| `500`       | `INFERENCE_FAILED`          | AI model gặp lỗi trong quá trình inference                                             |
| `503`       | `AI_SERVICE_UNAVAILABLE`    | Service AI tạm thời không khả dụng                                                     |

### 6.2. Ví dụ Error Response

#### 422 — Assessment chưa đủ dữ liệu

```json
{
  "success": false,
  "error": {
    "code": "ASSESSMENT_NOT_READY",
    "message": "Dữ liệu sinh hiệu chưa đầy đủ để chạy AI dự đoán",
    "details": [
      {
        "field": "vital_signs.spo2_percent",
        "message": "Trường dữ liệu này là bắt buộc"
      }
    ]
  }
}
```

#### 404 — Không tìm thấy Assessment

```json
{
  "success": false,
  "error": {
    "code": "ASSESSMENT_NOT_FOUND",
    "message": "Không tìm thấy triage assessment với ID đã cho",
    "details": []
  }
}
```

#### 409 — Đã có prediction

```json
{
  "success": false,
  "error": {
    "code": "PREDICTION_ALREADY_EXISTS",
    "message": "Assessment này đã có kết quả dự đoán AI. Sử dụng GET để xem kết quả hiện có.",
    "details": []
  }
}
```

---

## 7. Headers

### 7.1. Request Headers

| Header          | Giá trị                       | Bắt buộc | Mô tả                     |
| :-------------- | :---------------------------- | :------: | :------------------------- |
| `Authorization` | `Bearer <access_token>`       | ✅        | JWT token từ đăng nhập     |

### 7.2. Response Headers

| Header         | Giá trị              | Mô tả                             |
| :------------- | :------------------- | :--------------------------------- |
| `Content-Type` | `application/json`   | Định dạng response                 |

---

## 8. Điều kiện tiên quyết (Preconditions)

Để endpoint hoạt động thành công, cần đảm bảo:

1. **Assessment tồn tại** — `assessment_id` phải tương ứng với record hợp lệ trong DB
2. **`ready_for_inference = true`** — Assessment phải có ít nhất 1 bản ghi vital signs hợp lệ với đầy đủ 6 chỉ số:
   - `temperature_c`
   - `heart_rate_bpm`
   - `respiratory_rate_bpm`
   - `spo2_percent`
   - `systolic_bp_mmhg`
   - `diastolic_bp_mmhg`
3. **Thông tin bệnh nhân đầy đủ** — Patient phải có:
   - `date_of_birth` (không null, để tính `age`)
   - `biological_sex` là `"male"` hoặc `"female"` (giá trị `"other"`, `"unknown"`, hoặc null → trả `422 PATIENT_DATA_INCOMPLETE` vì model AI chỉ hỗ trợ binary encoding)
4. **Model AI active** — Phải có ít nhất 1 model version với `status = 'active'` trong bảng `model_versions`
5. **Chưa có prediction** — Assessment chưa được dự đoán (tránh duplicate, trả `409` nếu đã có)

---

## 9. Danh sách Features đầu vào cho AI Model

| #  | Feature               | Nguồn dữ liệu         | Kiểu         | Mô tả                              |
| -- | :-------------------- | :--------------------- | :----------- | :---------------------------------- |
| 1  | `temperature_c`       | `vital_signs`          | `decimal`    | Nhiệt độ cơ thể (°C)               |
| 2  | `heart_rate_bpm`      | `vital_signs`          | `int`        | Nhịp tim (lần/phút)                |
| 3  | `respiratory_rate_bpm`| `vital_signs`          | `int`        | Nhịp thở (lần/phút)                |
| 4  | `spo2_percent`        | `vital_signs`          | `decimal`    | SpO2 — Độ bão hòa oxy (%)          |
| 5  | `systolic_bp_mmhg`    | `vital_signs`          | `int`        | Huyết áp tâm thu (mmHg)            |
| 6  | `diastolic_bp_mmhg`   | `vital_signs`          | `int`        | Huyết áp tâm trương (mmHg)         |
| 7  | `chief_complaint`     | `triage_assessments`   | `string`     | Lý do đến khám chính               |
| 8  | `age`                 | `patients` (computed)  | `int`        | Tuổi (tính từ `date_of_birth`)     |
| 9  | `biological_sex`      | `patients`             | `string`     | Giới tính sinh học (`male`/`female`)|

---

## 10. Pydantic Schemas

Tất cả schemas được định nghĩa trong file [`app/schemas/ai_prediction.py`](file:///d:/NCKH/AI-Powered-Emergency/backend/app/schemas/ai_prediction.py):

| Schema                       | Vai trò                                                    |
| :--------------------------- | :--------------------------------------------------------- |
| `VitalSignsSnapshot`         | 6 chỉ số sinh hiệu bắt buộc                               |
| `PatientDemographics`        | Tuổi + giới tính                                           |
| `EsiPredictionInput`         | Toàn bộ input snapshot (lưu audit trail)                   |
| `ShapFeatureContribution`    | SHAP value của 1 feature                                   |
| `EsiClassProbabilities`      | Xác suất cho 5 mức ESI                                     |
| `XaiExplanation`             | Giải thích AI (SHAP values + top factors + base value)     |
| `EsiPredictionResponse`      | Response chính — kết quả hoàn chỉnh                        |
| `PredictionErrorDetail`      | Chi tiết lỗi                                               |
| `PredictionErrorResponse`    | Error response wrapper                                     |

---

## 11. Ghi chú Thiết kế

### 11.1. Tại sao không cần Request Body?

Endpoint này **không yêu cầu client gửi dữ liệu đầu vào** vì:

- Tất cả dữ liệu cần thiết đã được lưu trong DB (từ bước intake/triage trước đó)
- Server tự tổng hợp `input_snapshot` từ các bảng liên quan → đảm bảo **tính nhất quán** và **bảo mật** (client không thể giả mạo dữ liệu đầu vào)
- `input_snapshot` được trả về trong response và lưu vào DB để **truy vết** (audit trail)

### 11.2. Tại sao dùng Synchronous?

- Model ESI prediction thường chạy nhanh (<200ms) với các model dạng tree-based (XGBoost, LightGBM)
- Simplicity — client không cần polling hay WebSocket
- Phù hợp với quy trình lâm sàng: điều dưỡng nhấn nút → xem kết quả ngay

### 11.3. Tại sao cần `409 PREDICTION_ALREADY_EXISTS`?

- Tránh việc gọi AI nhiều lần cho cùng 1 assessment (tốn tài nguyên, gây nhầm lẫn)
- Assessment là **immutable** (không có endpoint PATCH/PUT cho assessment)
- Nếu cần **re-predict** (ví dụ sau khi cập nhật vital signs), cần tạo **assessment mới** rồi gọi lại
- Endpoint **không idempotent** (mỗi lần gọi tạo DB record mới), nên `409` ngăn duplicate do double-click hoặc retry

### 11.4. Tại sao không có trường `status` trong response?

- Endpoint hoạt động **synchronous** — chỉ trả response khi AI chạy xong
- Khi thành công luôn trả `201 Created`; khi lỗi trả HTTP error code tương ứng (401/403/404/409/422/500/503)
- Trường `status` vì vậy luôn là `"completed"` → **thông tin thừa**, đã bị loại bỏ
- Tuy nhiên, bảng `ai_predictions` trong DB **vẫn lưu** cột `status` (giá trị `'completed'`) cho mục đích truy vấn và audit

### 11.5. Edge case: `biological_sex` = `"other"` / `"unknown"` / null

- Hệ thống cho phép lưu `biological_sex` với giá trị `"other"`, `"unknown"`, hoặc null trong bảng `patients`
- Tuy nhiên model AI hiện tại chỉ hỗ trợ **binary encoding** (`male`/`female`)
- Endpoint sẽ trả `422 PATIENT_DATA_INCOMPLETE` khi gặp giá trị không phải `male`/`female`
- Khi model được cập nhật để hỗ trợ multi-class encoding, hành vi này sẽ thay đổi

### 11.6. Concurrent requests

- Nếu hai user gọi prediction cho cùng một `assessment_id` đồng thời, user đầu tiên thành công, user thứ hai nhận `409`
- Server nên sử dụng DB unique constraint hoặc optimistic locking trên `(assessment_id)` trong bảng `ai_predictions` để đảm bảo tính nhất quán
