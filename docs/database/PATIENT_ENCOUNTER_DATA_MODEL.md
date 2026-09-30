# Mô hình dữ liệu lượt khám và chỉ số sinh hiệu

## Phạm vi và nguồn dữ liệu chuẩn

Ứng dụng sử dụng schema PostgreSQL 16 hiện có là
`ai_emergency_research`. Ứng dụng không chạy các file SQL trong
`database/migrations/` vì chúng mô tả một prototype đã lỗi thời. Các mapping
SQLAlchemy tại `backend/app/models/entities.py` là nguồn dữ liệu chuẩn cho mô
hình đang vận hành.

## Vòng đời hồ sơ lâm sàng

```text
patients
  └─ ed_visits
       └─ triage_assessments
            ├─ vital_signs (một hoặc nhiều lần đo có dấu thời gian)
            └─ ai_predictions
                 └─ clinical_reviews
```

| Bản ghi | Trách nhiệm | Dữ liệu chính |
|---|---|---|
| `patients` | Định danh lâu dài và thông tin liên hệ của bệnh nhân | `patient_code`, ngày sinh, giới tính, điện thoại, địa chỉ, cờ khử định danh |
| `ed_visits` | Một lần khám tại khoa Cấp cứu | `visit_code`, bệnh nhân, thời điểm đến/rời, phương thức đến, trạng thái quy trình |
| `triage_assessments` | Đánh giá triage tại một thời điểm của nhân viên y tế | lý do đến khám, mô tả triệu chứng, bệnh sử, mức đau, ý thức, ESI, người ghi nhận |
| `vital_signs` | Lịch sử đo không bị ghi đè, thuộc một assessment | thời điểm đo, nhiệt độ, HR, RR, SpO2, huyết áp, nguồn đo, trạng thái kiểm tra |
| `ai_predictions` | Kết quả mô hình có thể tái lập | phiên bản mô hình, input snapshot bất biến, ESI, độ tin cậy, xác suất, XAI, độ trễ |
| `clinical_reviews` | Xác nhận hoặc điều chỉnh kết quả AI bởi con người | người duyệt, quyết định, ESI cuối cùng, lý do điều chỉnh |

Bệnh sử và mô tả triệu chứng thuộc `triage_assessments` thay vì hồ sơ gốc của
bệnh nhân, vì chúng có thể thay đổi giữa các lần khám và đánh giá lại. Nhu cầu
tương lai về danh sách bệnh có mã, thuốc hoặc dị ứng cần một migration database
được phê duyệt riêng; không tự động biểu diễn bằng trường văn bản tự do.

## Quy tắc sẵn sàng cho AI

`triage_assessments.ready_for_inference` do backend tính. Client hiện vẫn có
thể gửi cờ cùng tên để tương thích ngược, nhưng giá trị đó không được lưu như
một quyết định.

Một assessment chỉ sẵn sàng khi có ít nhất một lần đo sinh hiệu được đánh dấu
`valid`, gồm nhiệt độ, nhịp tim, nhịp thở, SpO2, huyết áp tâm thu và huyết áp
tâm trương. Quan sát thiếu hoặc không hợp lệ vẫn được lưu cho lịch sử lâm sàng
nhưng không thể kích hoạt prediction. Khi tạo prediction, hệ thống cũng từ chối
assessment chưa sẵn sàng và bắt buộc có input snapshot không rỗng.

## Luồng API

1. `POST /api/v1/patients` tạo bệnh nhân và các liên hệ khẩn cấp tùy chọn.
2. `POST /api/v1/visits` tạo một lượt khám ED cho bệnh nhân đó.
3. `POST /api/v1/visits/{visit_id}/triage-assessments` lưu mô tả, bệnh sử và
   một hoặc nhiều lần đo sinh hiệu trong một transaction.
4. `POST /api/v1/triage-assessments/{assessment_id}/ai-predictions` chỉ lưu
   kết quả mô hình sau khi thỏa quy tắc sẵn sàng.
5. `POST /api/v1/ai-predictions/{prediction_id}/clinical-review` ghi quyết
   định lâm sàng cuối cùng mà không ghi đè bản ghi AI.

Mỗi thao tác repository làm thay đổi trạng thái đều ghi một bản ghi
`audit_events`.
