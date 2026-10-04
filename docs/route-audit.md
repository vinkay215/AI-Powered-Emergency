# Audit và chuẩn hóa frontend routing

Phạm vi: URL giao diện người dùng trong Next.js App Router. Các endpoint kỹ thuật dưới `/api`, `/api/backend` và `/api/v1` giữ nguyên.

Quy ước: chữ thường, tiếng Việt không dấu, dùng dấu gạch ngang, giữ nguyên prefix vai trò (`admin`, `nurse`, `doctor`, `manager`) để không thay đổi mô hình RBAC.

| Route cũ | Route mới | File sử dụng chính | Đã sửa |
| --- | --- | --- | --- |
| `/login` | `/dang-nhap` | `app/login`, `proxy.ts`, auth provider/client | Đã |
| `/unauthorized` | `/khong-co-quyen` | `app/unauthorized`, `ProtectedRoute.tsx` | Đã |
| `/nurse/dashboard` | `/nurse/bang-dieu-khien` | Nurse entry, dashboard, sidebar, auth | Đã |
| `/nurse/patients/new` | `/nurse/tiep-nhan` | Dashboard, patient list, reception page | Đã |
| `/nurse/patients` | `/nurse/benh-nhan` | Sidebar, reception cancel link | Đã |
| `/nurse/queue` | `/nurse/hang-doi` | Dashboard, triage, sidebar | Đã |
| `/nurse/beds` | `/nurse/giuong` | Triage result, sidebar | Đã |
| `/nurse/ed-stays/:id` | `/nurse/luot-cap-cuu/:visitCode` | Nurse dashboard, legacy redirect | Đã |
| `/nurse/ed-stays/:id/triage` | `/nurse/phan-loai/:visitCode` | Reception, queue, legacy redirect | Đã |
| `/doctor/dashboard` | `/doctor/bang-dieu-khien` | Doctor entry, detail, sidebar | Đã |
| `/doctor/cases` | `/doctor/ca-benh` | Sidebar | Đã |
| `/doctor/ai` | `/doctor/ho-tro-ai` | Sidebar, AI page | Đã |
| `/doctor/beds` | `/doctor/giuong` | Sidebar | Đã |
| `/doctor/ed-stays/:id` | `/doctor/luot-cap-cuu/:visitCode` | Dashboard, cases, legacy redirect | Đã |
| `/manager/dashboard` | `/manager/bang-dieu-khien` | Manager entry, bed grid, sidebar | Đã |
| `/manager/queue` | `/manager/hang-doi` | Alerts, sidebar | Đã |
| `/manager/beds` | `/manager/giuong` | Sidebar | Đã |
| `/manager/beds/grid` | `/manager/giuong/so-do` | Bed grid, legacy redirect | Đã |
| `/manager/performance` | `/manager/hieu-suat` | Sidebar | Đã |
| `/manager/alerts` | `/manager/canh-bao` | Sidebar | Đã |
| `/admin/dashboard` | `/admin/bang-dieu-khien` | Admin entry, dashboard, sidebar, auth | Đã |
| `/admin/users` | `/admin/nguoi-dung` | Admin dashboard, sidebar | Đã |
| `/admin/roles` | `/admin/vai-tro` | Admin dashboard/settings/sidebar | Đã |
| `/admin/resources` | `/admin/tai-nguyen` | Admin dashboard/settings/sidebar | Đã |
| `/admin/ai-models` | `/admin/mo-hinh-ai` | Admin dashboard/settings/sidebar | Đã |
| `/admin/audit` | `/admin/nhat-ky` | Admin dashboard/sidebar | Đã |
| `/admin/monitoring` | `/admin/giam-sat` | Admin dashboard/sidebar | Đã |
| `/admin/settings` | `/admin/cai-dat` | Admin dashboard/sidebar | Đã |
| `/admin/queue-config` | `/admin/cau-hinh-hang-doi` | Admin settings | Đã |

## Điểm tích hợp phải cập nhật

- `next.config.ts`: redirect vĩnh viễn từ toàn bộ route cũ sang route mới; route động giữ tham số.
- `src/lib/auth.ts`, `src/proxy.ts`, `ProtectedRoute`, auth provider/client: home route, đăng nhập, quyền và redirect.
- `RoleNavGroups`, `AppSidebar`, `AppHeader`: link, active state và breadcrumb.
- Toàn bộ `Link`, `router.push`, `router.replace`, `redirect()` trong page/component.
- Mã lượt cấp cứu: frontend dùng `visit_code`; API tiếp tục dùng UUID cho thao tác dữ liệu. Thêm endpoint đọc theo code và trường `visit_code` trong queue response để resolve an toàn.
- Route cũ chỉ redirect, không giữ page giao diện trùng lặp.

## Kết quả xác minh

- `npx tsc --noEmit`: đạt.
- `npm run lint`: đạt, không có lỗi; còn 40 cảnh báo có sẵn ngoài phạm vi routing.
- `npm run build`: đạt; App Router chỉ sinh các route giao diện mới.
- Backend test: 45 đạt, 2 bỏ qua theo điều kiện môi trường.
- Đã mở trực tiếp và kiểm tra sidebar/breadcrumb trên 7 route Nurse được yêu cầu.
- Route lượt cấp cứu và phân loại tải thành công bằng mã nghiệp vụ `DEMO-ED-0010`; các API ghi dữ liệu vẫn dùng UUID nội bộ.
