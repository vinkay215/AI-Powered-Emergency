# Task #46 - Implement Symptoms and Medical History Section

## 1. Mục tiêu

Hoàn thiện phần nhập thông tin lâm sàng trong Patient Intake Form để điều dưỡng có thể ghi nhận lý do chính đến khám, mô tả triệu chứng và tiền sử bệnh.

## 2. Phạm vi

Đây là task Frontend. Không có thay đổi Backend hoặc Database.

## 3. Các chức năng đã triển khai

- Chief Complaint là trường bắt buộc, có label song ngữ và hỗ trợ Unicode/UTF-8.
- Symptom Description là textarea nhập mô tả tự do.
- Medical History là textarea tùy chọn cho bệnh nền, dị ứng và tiền sử phẫu thuật.
- Ba giá trị được giữ trong React form state của trang Nurse.
- Submit trim dữ liệu trước khi tạo payload; thông báo validation hiển thị cạnh field Chief Complaint.
- API client đã có kiểu `SymptomsMedicalHistoryPayload`, được yêu cầu khi gọi `createTriageAssessment`.

## 4. Files Changed

- `frontend/src/app/nurse/page.tsx`
  - Chuyển phần intake thành form, giữ state cho ba field mới, kiểm tra Chief Complaint và chuẩn bị payload khi submit.
- `frontend/src/services/api.ts`
  - Thêm kiểu payload cho ba trường clinical text, áp dụng kiểu này cho `createTriageAssessment` và map ba field trả về của triage assessment.

## 5. Files Created

- `frontend/src/components/intake/SymptomsMedicalHistorySection.tsx`
  - Section responsive chứa ba field, accessibility attributes và hiển thị lỗi theo style hiện có.
- `frontend/src/components/ui/textarea.tsx`
  - Textarea tái sử dụng theo convention component UI của project.
- `README_TASK_46.md`
  - Tài liệu triển khai Task #46.

## 6. Data Flow

```text
Nurse nhập dữ liệu
    ↓
Patient Intake Form / SymptomsMedicalHistorySection
    ↓
React form state (clinicalDetails)
    ↓
Trim + validation Chief Complaint
    ↓
SymptomsMedicalHistoryPayload
    ↓
createTriageAssessment API client
    ↓
Backend API
```

## 7. Field Mapping

| UI Field | Frontend State | API Field |
| --- | --- | --- |
| Chief Complaint | `clinicalDetails.chief_complaint` | `chief_complaint` |
| Symptom Description | `clinicalDetails.symptom_description` | `symptom_description` |
| Medical History | `clinicalDetails.medical_history` | `medical_history` |

## 8. Validation Rules

- Chief Complaint là bắt buộc khi submit và không chấp nhận chuỗi chỉ có khoảng trắng.
- Chief Complaint được `trim()` trước khi tạo payload.
- Symptom Description và Medical History là free-text tùy chọn; chuỗi chỉ có khoảng trắng được chuyển thành `undefined` trong payload.
- Không thêm giới hạn độ dài ở frontend vì API triage hiện tại không quy định `max_length` cho ba field này.

## 9. How to Run

Các scripts được lấy từ `frontend/package.json`:

```bash
cd frontend
npm install
npm run dev
```

Mở `http://localhost:3000`, đăng nhập bằng tài khoản Nurse và vào `/nurse`.

## 10. How to Test

1. Đăng nhập bằng Nurse.
2. Mở Patient Intake tại `/nurse`.
3. Nhập Patient Information và Vital Signs như bình thường.
4. Nhập Chief Complaint, ví dụ `Đau ngực và khó thở`.
5. Nhập Symptom Description.
6. Nhập Medical History hoặc để trống.
7. Nhấn `Gửi triage AI`.
8. Kiểm tra rằng form báo lỗi nếu Chief Complaint rỗng hoặc chỉ có khoảng trắng; với dữ liệu hợp lệ, status xác nhận payload đã sẵn sàng.
9. Khi luồng tạo visit hiện có được nối vào form, kiểm tra body gọi `createTriageAssessment` chứa đúng ba API fields trong bảng trên.

## 11. Example Input

**Chief Complaint**

`Đau ngực và khó thở`

**Symptom Description**

`Đau ngực trái xuất hiện khoảng 30 phút trước khi đến viện, kèm khó thở và vã mồ hôi.`

**Medical History**

`Tăng huyết áp 5 năm.`

## 12. Expected Result

Tiếng Việt có dấu hiển thị nguyên vẹn trong cả ba field. Khi submit hợp lệ, state vẫn giữ giá trị đã nhập và payload triage chứa `chief_complaint`, `symptom_description`, `medical_history` với nội dung đã trim.

## 13. Backend Dependencies

No backend changes required.

Backend hiện có nhận ba field trên trong `TriageAssessmentCreate` tại endpoint `POST /api/v1/visits/{visit_id}/triage-assessments`.

## 14. Known Limitations

Trang Nurse hiện là prototype và chưa có luồng tạo Patient/ED Visit để cung cấp `visit_id`, `recorded_by` UUID cùng các trường bắt buộc khác của triage API. Vì vậy submit của section này mới validate và chuẩn bị typed payload, chưa tự gửi HTTP request. Khi luồng intake đầy đủ được nối vào, gọi `createTriageAssessment(visitId, payload)` với payload đã chuẩn bị sẽ gửi cả ba field mà không cần thay đổi backend.
