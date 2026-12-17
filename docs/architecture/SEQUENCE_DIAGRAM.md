# Luồng tiếp nhận và phân loại hiện tại

```mermaid
sequenceDiagram
  actor Nurse as Điều dưỡng
  participant UI as Next.js
  participant API as FastAPI
  participant DB as PostgreSQL
  participant Rule as Rule-based ESI

  Nurse->>UI: Nhập thông tin tiếp nhận
  UI->>API: POST /api/v1/emergency-receptions
  API->>DB: Tạo/ghép Patient và tạo ED Visit
  DB-->>API: visit_code, trạng thái chờ triage
  API-->>UI: Hồ sơ tiếp nhận
  UI-->>Nurse: Chuyển tới /nurse/phan-loai/:visitCode
  Nurse->>UI: Nhập sinh hiệu và đánh giá
  UI->>API: POST triage-assessments
  API->>DB: Lưu triage và vital signs
  opt Yêu cầu gợi ý ESI
    UI->>API: POST esi-prediction
    API->>Rule: Tính luật tất định từ dữ liệu lâm sàng
    Rule-->>API: ESI, độ tin cậy, yếu tố giải thích
    API->>DB: Lưu prediction
    API-->>UI: Kết quả hỗ trợ quyết định
  end
```

