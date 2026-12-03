# Báo cáo kiểm thử repository

Ngày xác nhận: 2026-10-05.

| Kiểm tra | Kết quả |
|---|---|
| Backend `python -m pytest -q` | 66 passed, 7 skipped |
| Frontend TypeScript | Passed qua `next build` |
| Frontend production build | Passed, 37 routes |
| Frontend ESLint | 0 lỗi, 16 cảnh báo `react-hooks/set-state-in-effect` |
| Kiểm tra schema PostgreSQL | Passed, gồm `system_settings` và `user_preferences` |

Các test PostgreSQL thật được bỏ qua khi `RUN_DATABASE_INTEGRATION_TESTS` chưa bật hoặc môi trường không đáp ứng. Đây là chủ đích của test suite, không phải lỗi cleanup.
