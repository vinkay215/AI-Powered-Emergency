# Implement Patient Information Fields

## 1. Task Objective

Triển khai các trường thông tin bệnh nhân và lượt khám cấp cứu cần thiết cho quy trình tiếp nhận, dựa trên model, DTO và API đang vận hành của project.

## 2. Requirement Analysis

Nguồn dữ liệu chuẩn là schema `ai_emergency_research`, model tại `backend/app/models/entities.py` và DTO tại `backend/app/schemas/emergency.py`. Các migration prototype và endpoint `/encounters` cũ không thuộc ứng dụng đang vận hành.

Form cần tạo bệnh nhân trước để nhận `patient_id`, sau đó dùng giá trị đó để tạo `EdVisit`. Backend tự sinh UUID nhưng yêu cầu client cung cấp `patient_code`, `visit_code` và `arrived_at`.

## 3. Existing Architecture Used

- Next.js App Router và Client Component cho form tương tác.
- React Hook Form quản lý form state.
- Zod và `zodResolver` kiểm tra dữ liệu frontend.
- UI component hiện có trong `components/ui`.
- Service layer tại `frontend/src/services/api.ts`.
- API operational tại `/api/v1/patients` và `/api/v1/visits`.

## 4. Existing Code Reused

- Component reused: `Input`, `Label`, `AppShell`, `buttonVariants`.
- Service reused: `createPatient`, `createEdVisit`.
- Hook reused: `useForm` của React Hook Form.
- Interface reused: response type `Patient` và `EdVisit` trong `frontend/src/services/api.ts` thông qua kiểu trả về của service.
- Validation reused: pattern Zod + `zodResolver`; các giới hạn và enum được lấy từ `PatientCreate` và `EdVisitCreate`.

## 5. Patient Fields

| Field | Required | Source |
|---|---:|---|
| `patient_code` | Yes | `Patient.patient_code` / `PatientCreate.patient_code` |
| `date_of_birth` | No | `Patient.date_of_birth` / `PatientCreate.date_of_birth` |
| `biological_sex` | No | `Patient.biological_sex` / `BiologicalSex` |
| `phone` | No | `Patient.phone` / `PatientCreate.phone` |
| `address` | No | `Patient.address` / `PatientCreate.address` |
| `is_deidentified` | No | `Patient.is_deidentified` / `PatientCreate.is_deidentified` |

`patient_id` không phải input vì được database sinh và trả về sau khi tạo bệnh nhân.

## 6. Encounter Fields

| Field | Required | Source |
|---|---:|---|
| `visit_code` | Yes | `EdVisit.visit_code` / `EdVisitCreate.visit_code` |
| `patient_id` | Yes | `EdVisit.patient_id`; lấy từ response tạo Patient |
| `arrived_at` | Yes | `EdVisit.arrived_at` / `EdVisitCreate.arrived_at` |
| `arrival_method` | No | `EdVisit.arrival_method` / `ArrivalMethod` |

`visit_id`, `created_at` và `updated_at` do database sinh. `status` dùng giá trị mặc định `registered` của backend.

## 7. New Files Created

- `frontend/src/components/intake/PatientInformationFields.tsx`
- `frontend/src/lib/validations/patient-information.ts`
- `README_IMPLEMENT_PATIENT_INFORMATION_FIELDS.md`

## 8. Existing Files Modified

- `frontend/src/app/nurse/patients/new/page.tsx`
  - Render `PatientInformationFields` trong route tạo bệnh nhân hiện có.
  - Tiếp tục sử dụng React Hook Form và Zod theo convention của project.
  - Thay submit mock bằng chuỗi gọi service `createPatient` rồi `createEdVisit`.
  - Giữ nguyên route, layout, nút hủy và cơ chế thông báo hiện có.

## 9. Data Flow

```text
Patient Information Fields
    ↓
React Hook Form
    ↓
patientInformationSchema
    ↓
createPatient()
    ↓ patient_id
createEdVisit()
    ↓
Patient Encounter
```

## 10. Validation

- `patient_code`: bắt buộc, tối đa 40 ký tự.
- `visit_code`: bắt buộc, tối đa 40 ký tự.
- `arrived_at`: bắt buộc và phải là datetime hợp lệ.
- `date_of_birth`: nếu nhập phải là ngày hợp lệ.
- `biological_sex`: chỉ nhận `female`, `male`, `other`, `unknown`.
- `phone`: tối đa 30 ký tự.
- `arrival_method`: chỉ nhận `walk_in`, `ambulance`, `referral`, `other`, `unknown`.
- Backend tiếp tục là lớp validation cuối cùng thông qua Pydantic DTO.

## 11. API Integration

Form sử dụng service layer hiện có, không gọi API trực tiếp:

1. `createPatient()` gửi `POST /api/v1/patients`.
2. Response cung cấp `patient_id` do database sinh.
3. `createEdVisit()` gửi `POST /api/v1/visits` với `patient_id` đó.
4. Lỗi từ service được hiển thị bằng cơ chế toast hiện có.

## 12. How to Test

1. Khởi động backend và frontend theo README của project.
2. Đăng nhập bằng tài khoản điều dưỡng.
3. Mở `/nurse/patients/new`.
4. Nhập `patient_code`, `visit_code`, `arrived_at` và các trường tùy chọn.
5. Chọn "Tạo lượt tiếp nhận".
6. Kiểm tra request tạo Patient chạy trước request tạo Visit.
7. Xác nhận Visit sử dụng đúng `patient_id` trả về từ Patient API.

Kiểm tra tĩnh:

```bash
cd frontend
npm run lint -- src/app/nurse/patients/new/page.tsx src/components/intake/PatientInformationFields.tsx src/lib/validations/patient-information.ts
npx tsc --noEmit
```

## 13. Test Cases

1. Không nhập `patient_code`: form hiển thị lỗi và không gọi API.
2. Không nhập `visit_code`: form hiển thị lỗi và không gọi API.
3. Không nhập `arrived_at`: form hiển thị lỗi và không gọi API.
4. Nhập mã dài hơn 40 ký tự: form hiển thị lỗi tương ứng.
5. Chọn hồ sơ khử định danh: payload Patient có `is_deidentified: true`.
6. Chọn phương thức đến: payload Visit dùng đúng giá trị enum.
7. Bỏ trống trường tùy chọn: payload không gửi chuỗi rỗng cho backend.
8. Tạo thành công Patient và Visit: hiển thị thông báo thành công và reset form.
9. API trả lỗi: hiển thị thông báo lỗi và không báo thành công.

## 14. Assumptions

- `patient_code` và `visit_code` được người dùng nhập vì API hiện tại yêu cầu client cung cấp và project không có generator tương ứng.
- `created_by` được bỏ trống vì DTO cho phép optional và authentication hiện tại đã bảo vệ endpoint.
- Form này chỉ tạo Patient và ED Visit; triệu chứng, sinh hiệu và triage thuộc các bước API tiếp theo.

## 15. Limitations / Dependencies

- Hai API tạo Patient và Visit là hai request tuần tự, không phải một transaction xuyên request. Nếu tạo Patient thành công nhưng tạo Visit thất bại, Patient vẫn tồn tại.
- API hiện chưa có endpoint tìm trực tiếp theo `patient_code`; mã trùng sẽ được backend/database từ chối.
- Model Patient đang vận hành không có `full_name` hoặc `age`, nên form không gửi hai trường prototype này.
- Việc submit cần backend, database và phiên đăng nhập hợp lệ.
