# Runtime stability verification

Ngày kiểm tra: 2026-10-13

## Phạm vi

- Next.js 16.2.11, React 19, Turbopack.
- Backend FastAPI local tại `127.0.0.1:8000`.
- Không thay đổi dự án cũ, `triageflow-rebuild` hoặc model local.

## Nguyên nhân

1. `next-themes` tạo script bootstrap theme để tránh nhấp nháy giao diện. Với React 19/Next 16, script này bị React dev cảnh báo khi client render lại component. Wrapper theme hiện giữ bootstrap script hoạt động trong SSR và chuyển nó thành inert trong lần client render, sau đó hydration vẫn áp dụng theme bình thường.
2. Protected layout gọi kiểm tra session tới backend nhưng lỗi mạng chưa được chuyển thành trạng thái vận hành rõ ràng. Khi backend tắt, frontend có thể kết thúc bằng `TypeError: fetch failed`.

## Thay đổi

- `frontend/src/components/ThemeProvider.tsx`: xử lý tương thích script bootstrap của `next-themes`.
- `frontend/src/lib/session.ts`: bắt lỗi mạng, dùng IPv4 local mặc định và chuyển sang `/ket-noi-backend` khi chưa xác minh được session.
- `frontend/src/features/ed/backend-unavailable.tsx` và `frontend/src/app/ket-noi-backend/page.tsx`: màn hình degraded/retry, giữ cookie và không cho thao tác khi backend chưa xác minh.
- `frontend/src/features/ed/backend-unavailable.tsx`: khai báo `nativeButton={false}` cho nút dùng Next Link.
- `frontend/eslint.config.mjs`: bỏ qua artefact build test riêng.
- `frontend/next.config.ts`, `frontend/playwright.runtime.config.ts`, `frontend/e2e/runtime/recovery.spec.ts`: test runtime độc lập, không đụng dev server đang chạy.
- `run-project.ps1`: launcher local mới dùng cấu hình hiện tại, migration trước khi chạy backend và không dùng launcher/schema cũ.

## Kết quả

- Backend health: pass tại `GET /health`.
- Runtime recovery: 2/2 pass.
- Frontend lint: pass.
- Frontend typecheck: pass.
- Frontend production build: pass, 42 pages.
- Production E2E: 3/3 pass.

## Giới hạn vận hành

Đây là kiểm tra kỹ thuật local, không phải chứng nhận đưa vào môi trường bệnh viện. Cần tiếp tục kiểm thử UAT, phân quyền theo SOP, backup/restore, giám sát, DR, kiểm thử tải, kiểm thử bảo mật và phê duyệt lâm sàng trước khi go-live. Model ESI chỉ là hỗ trợ nghiên cứu/demo, không thay thế quyết định lâm sàng.
