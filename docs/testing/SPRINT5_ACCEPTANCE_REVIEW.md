# Sprint 5 Acceptance Review

Ngày kiểm chứng: 2026-11-12

Phạm vi: 5 user story TechKan `#31` đến `#35`. Một tiêu chí chỉ được đánh dấu đạt khi có kiểm tra tự động, kiểm tra trực quan, hoặc cả hai.

## Kết quả kiểm chứng

- Backend: `93 passed, 1 skipped` (`python -m pytest -q`).
- Sprint 5 backend chuyên biệt: `4 passed` (`python -m pytest tests/test_sprint5.py -q`).
- Frontend E2E: `11 passed` (`pnpm test:e2e`), chạy tuần tự trên cơ sở dữ liệu mới.
- Frontend static gates: `pnpm lint` và `pnpm check-types` đều đạt.
- Production build: đạt trong web server của Playwright bằng `next build --webpack`.
- Trực quan: đã kiểm tra ảnh `sprint5-desktop.png`, `sprint5-tablet.png`, `sprint5-mobile.png`; không thấy chồng lấn hay tràn ngang, mobile chuyển đúng sang một cột.

## #31 — Hoàn thiện giao diện responsive cho mobile và tablet — 6/6

- [x] Các màn hình chính sử dụng tốt trên desktop, tablet và mobile. E2E mở từng màn hình ở 1440×1000, 834×1112 và 390×844.
- [x] Không có tràn ngang hoặc thành phần chồng lấn. E2E kiểm tra `documentElement.scrollWidth <= innerWidth` trên từng màn hình; ảnh ba viewport được kiểm tra trực quan.
- [x] Nút, biểu mẫu và thao tác chính dùng được bằng cảm ứng. E2E chạy với `hasTouch: true`, dùng `tap()` và nhập biểu mẫu tiếp nhận.
- [x] Các màn hình tiếp nhận, chi tiết bệnh nhân/ESI, hàng đợi, giường, dashboard và audit đều dùng được. E2E xác nhận marker riêng của cả 7 màn hình.
- [x] Trạng thái loading, empty, error và success rõ ràng. E2E kiểm tra loading dashboard; các bộ test feedback và hồi quy kiểm tra error/success/empty.
- [x] Bố cục, màu sắc và chữ nhất quán. E2E so sánh computed font/color/background ở ba viewport; kiểm tra trực quan ảnh chụp.

Bằng chứng chính: `frontend/e2e/sprint5.spec.ts`, `frontend/e2e/header.spec.ts`, `frontend/src/features/ed/workspace.tsx`.

## #32 — Nhận phản hồi rõ ràng khi thao tác hoặc hệ thống gặp lỗi — 7/7

- [x] Có trạng thái đang xử lý khi chờ. E2E trì hoãn API có kiểm soát và xác nhận `Đang xử lý…`/`Đang tải dữ liệu…` hiển thị.
- [x] Thao tác thành công có xác nhận. E2E xác nhận `Đã lưu thay đổi.`; tiếp nhận và cập nhật giường có toast thành công.
- [x] Dữ liệu thiếu hoặc không hợp lệ có thông báo cụ thể. E2E nhập nhịp tim `999` và xác nhận giới hạn `0–350`.
- [x] Truy cập không đúng quyền có thông báo. E2E xác nhận redirect kèm `reason=forbidden` và thông báo quyền trên workspace.
- [x] AI timeout/lỗi có giải thích và cho thử lại. E2E giả lập HTTP 504 `AI_TIMEOUT`, kiểm tra thông báo và nút yêu cầu AI được bật lại.
- [x] Lỗi hệ thống dễ hiểu và dữ liệu đã lưu không mất. Sau AI timeout, E2E đọc lại API, reload trang và xác nhận assessment/sinh hiệu vẫn còn.
- [x] Thông báo nhìn thấy và hiểu được trong màn hình hiện tại. E2E kiểm tra message/toast bằng role `status` và nội dung tiếng Việt.

Bằng chứng chính: `frontend/e2e/sprint5.spec.ts`, `frontend/src/features/ed/patient-detail.tsx`, `frontend/src/features/ed/intake.tsx`, `frontend/src/features/ed/workspace.tsx`.

## #33 — Theo dõi hàng đợi và giường ổn định khi nhiều người thao tác — 7/7

- [x] Màn hình hàng đợi/giường hoạt động không lỗi. E2E mở và thao tác hai màn hình; API concurrent-read trả về HTTP 200 ở cả 48 lượt.
- [x] Cập nhật hiển thị chính xác. E2E xác nhận hàng đợi và cảnh báo ESI 1 cập nhật qua WebSocket không reload.
- [x] Không gán trùng một giường. Hai luồng tranh cùng giường cho kết quả đúng một `201` và một `409 BED_NOT_AVAILABLE`; chỉ có một assignment đang hoạt động.
- [x] Không mất dữ liệu khi cập nhật đồng thời. Hai assessment được lưu song song đều còn đầy đủ chief complaint và sinh hiệu sau khi đọc lại.
- [x] Hàng đợi, giường và dashboard nhất quán. Test đối chiếu visit đã gán không còn trong queue, giường occupied đúng visit, các số đếm dashboard khớp dữ liệu nguồn.
- [x] Hệ thống ổn định khi nhiều người cùng sử dụng. Test chạy 48 concurrent reads bằng 8 worker cùng với các ca concurrent writes.
- [x] Khi thao tác xung đột, người dùng nhận thông báo rõ ràng và dữ liệu được kiểm tra lại. E2E tạo cạnh tranh giường thật, xác nhận thông báo và giường cũ bị loại khỏi danh sách trước khi thử lại.

Bằng chứng chính: `backend/tests/test_sprint5.py`, `frontend/e2e/sprint5.spec.ts`, `frontend/e2e/triage.spec.ts`, `frontend/src/features/ed/patient-detail.tsx`.

## #34 — Bảo vệ dữ liệu bằng phân quyền và quản lý phiên đăng nhập — 7/7

- [x] Người dùng chỉ thấy chức năng theo vai trò. Bộ test phân quyền kiểm tra role guard và menu/workspace tương ứng.
- [x] Truy cập trái quyền bị từ chối. E2E mở deep-link Admin bằng tài khoản nurse và xác nhận redirect cùng thông báo.
- [x] Đăng xuất kết thúc phiên hiện tại. E2E logout rồi xác nhận quay về đăng nhập; API `/auth/me` không còn phiên hợp lệ.
- [x] Phiên hết hạn yêu cầu đăng nhập lại. E2E thay cookie bằng phiên hết hạn/không hợp lệ và xác nhận redirect `/dang-nhap`.
- [x] Tài khoản bị khóa không đăng nhập được. E2E xác nhận tài khoản locked bị từ chối kèm lý do rõ ràng.
- [x] Chỉ Admin quản lý tài khoản/quyền. Backend authorization tests và E2E quản trị xác nhận giới hạn này.
- [x] Chưa đăng nhập không truy cập được dữ liệu/chức năng bảo vệ. E2E deep-link ẩn danh và backend security tests đều xác nhận từ chối.

Bằng chứng chính: `frontend/e2e/triage.spec.ts`, `frontend/e2e/sprint5.spec.ts`, `backend/tests/test_account_security.py`, `frontend/src/lib/session.ts`, `frontend/src/app/(pages)/[role]/[[...section]]/page.tsx`.

## #35 — Theo dõi trạng thái vận hành và mô hình AI của hệ thống — 7/7

- [x] Admin xem được trạng thái vận hành AI. E2E mở trang Model AI và backend trả health dành cho Admin.
- [x] Hiển thị phiên bản mô hình. Backend test bắt buộc `version` có giá trị; E2E xác nhận nhãn phiên bản.
- [x] Trạng thái bình thường hiển thị `Sẵn sàng`. E2E xác nhận khi health `ok`.
- [x] Trạng thái suy giảm/lỗi có cảnh báo. E2E giả lập `degraded` và xác nhận nhãn `Suy giảm`.
- [x] Không sinh ESI giả khi AI không khả dụng. Backend test suy giảm xác nhận HTTP 503 và danh sách prediction vẫn rỗng.
- [x] Timeout/suy giảm có chi tiết. E2E xác nhận `Lỗi AI gần nhất: AI_TIMEOUT`; luồng phân loại hiển thị lỗi timeout rõ ràng.
- [x] Sau phục hồi, trạng thái quay lại sẵn sàng. E2E chuyển health từ `degraded` sang `ok`, làm mới và xác nhận `Sẵn sàng`, lỗi cũ biến mất.

Bằng chứng chính: `backend/tests/test_sprint5.py`, `backend/tests/test_smoke.py`, `frontend/e2e/sprint5.spec.ts`, `frontend/src/features/ed/workspace.tsx`.

## Kết luận

Cả 34/34 tiêu chí của 5 user story Sprint 5 có bằng chứng đạt. Có thể đánh dấu toàn bộ tiêu chí chấp nhận của `#31`–`#35` trên TechKan.
