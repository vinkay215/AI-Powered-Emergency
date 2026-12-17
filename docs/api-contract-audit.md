# Audit REST API contract

Nguồn chuẩn: OpenAPI sinh từ `backend/app/main.py` và router có prefix `/api/v1` tại `backend/app/api/routes.py`.
Route giao diện Next.js tiếp tục dùng tiếng Việt không dấu; REST API và proxy dùng endpoint kỹ thuật tiếng Anh.

Luồng chuẩn: `Browser page` → `/api/backend` + `Frontend path` → proxy giữ nguyên path/query → `FastAPI path`.

| HTTP | Frontend function | Frontend path | FastAPI path | Permission | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| POST | auth login route | `/api/auth/login` → `/api/v1/auth/login` | `/api/v1/auth/login` | Public | OK |
| GET | auth me route | `/api/auth/me` → `/api/v1/auth/me` | `/api/v1/auth/me` | Authenticated | OK |
| GET | `listPatients` | `/api/backend/api/v1/patients` | `/api/v1/patients` | `patient.view` | OK |
| POST | `createPatient` | `/api/backend/api/v1/patients` | `/api/v1/patients` | `patient.create` | OK |
| GET | `checkPatientDuplicates` | `/api/backend/api/v1/patients/duplicate-check` | `/api/v1/patients/duplicate-check` | `patient.view` | OK |
| GET | `getPatient` | `/api/backend/api/v1/patients/{id}` | `/api/v1/patients/{patient_id}` | `patient.view` | OK |
| POST | `createEmergencyReception` | `/api/backend/api/v1/emergency-receptions` | `/api/v1/emergency-receptions` | `patient.create` | OK |
| POST | `createEdVisit` | `/api/backend/api/v1/visits` | `/api/v1/visits` | `patient.create` | OK |
| GET | `getEdVisit` | `/api/backend/api/v1/visits/{id}` | `/api/v1/visits/{visit_id}` | `patient.view` | OK |
| GET | `getEdVisitByCode` | `/api/backend/api/v1/visits/by-code/{code}` | `/api/v1/visits/by-code/{visit_code}` | `patient.view` | OK |
| GET | `getTriageAssessments` | `/api/backend/api/v1/visits/{id}/triage-assessments` | `/api/v1/visits/{visit_id}/triage-assessments` | `triage.view` | OK |
| POST | `createTriageAssessment` | `/api/backend/api/v1/visits/{id}/triage-assessments` | `/api/v1/visits/{visit_id}/triage-assessments` | `triage.create` | OK |
| POST | `saveAiPrediction` | `/api/backend/api/v1/triage-assessments/{id}/ai-predictions` | `/api/v1/triage-assessments/{assessment_id}/ai-predictions` | `ai.infer` | OK |
| POST | `requestEsiPrediction` | `/api/backend/api/v1/triage-assessments/{id}/esi-prediction` | `/api/v1/triage-assessments/{assessment_id}/esi-prediction` | `ai.infer` | OK |
| POST | `reviewAiPrediction` | `/api/backend/api/v1/ai-predictions/{id}/clinical-review` | `/api/v1/ai-predictions/{prediction_id}/clinical-review` | `ai.override` | OK |
| GET | `listQueue` | `/api/backend/api/v1/queue` | `/api/v1/queue` | `queue.view` | OK |
| GET | `listBeds` | `/api/backend/api/v1/beds` | `/api/v1/beds` | `bed.view` | OK |
| POST | `createBed` | `/api/backend/api/v1/beds` | `/api/v1/beds` | `resource.manage` | OK |
| PATCH | `updateBed` | `/api/backend/api/v1/beds/{id}` | `/api/v1/beds/{bed_id}` | `resource.manage` | OK |
| POST | `assignBed` | `/api/backend/api/v1/beds/{id}/assignments` | `/api/v1/beds/{bed_id}/assignments` | `bed.assign` | OK |
| GET | `listUsers` | `/api/backend/api/v1/users` | `/api/v1/users` | `user.view` | OK |
| POST | `createUser` | `/api/backend/api/v1/users` | `/api/v1/users` | `user.create` | OK |
| PATCH | `updateUser` | `/api/backend/api/v1/users/{id}` | `/api/v1/users/{user_id}` | `user.update` | OK |
| GET | `listAuditEvents` | `/api/backend/api/v1/audit-events` | `/api/v1/audit-events` | `audit.view` | OK |
| GET | `getDashboardMetrics` | `/api/backend/api/v1/dashboard/metrics` | `/api/v1/dashboard/metrics` | `dashboard.view` | OK |
| GET | `listRbacRoles` | `/api/backend/api/v1/rbac/roles` | `/api/v1/rbac/roles` | `rbac.view` | OK |
| GET | `listRbacPermissions` | `/api/backend/api/v1/rbac/permissions` | `/api/v1/rbac/permissions` | `rbac.view` | OK |

Các endpoint chưa có màn hình gọi trực tiếp (`accounts`, emergency contacts, model versions, queue mutation, bed transition, alerts, notifications) vẫn được khai báo canonical trong `frontend/src/lib/api-routes.ts` và được kiểm tra method bằng OpenAPI.

Sai lệch đã sửa:

- Dashboard Admin gọi queue nhưng role `administrator` thiếu `queue.view`; đã bổ sung quyền đọc để Dashboard không trả 403.
- Dashboard và trang hàng đợi Nurse gọi beds dù Nurse không có `bed.view`; đã dùng dashboard metrics (`dashboard.view`) để lấy số giường trống.
- Endpoint từng hard-code rải rác trong service và auth route; đã gom vào `frontend/src/lib/api-routes.ts`.
- API client cũ coi 403 như phiên đăng nhập hết hạn; nay chỉ xóa phiên với 401, còn 403 giữ nguyên phiên và hiển thị lỗi quyền.

Test `backend/tests/test_api_contract.py` chặn API tiếng Việt trong runtime frontend, double `/api/v1`, sai method OpenAPI, hard-code endpoint ngoài contract và proxy làm mất path/query/method.
