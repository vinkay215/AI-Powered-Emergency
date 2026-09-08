# Database Design Specification

Tài liệu này là bản đặc tả chi tiết về các chức năng, thực thể dữ liệu và quy tắc nghiệp vụ phục vụ việc thiết kế Cơ sở dữ liệu cho dự án **AI-Powered Emergency Triage System**.

Bản tài liệu đầy đủ đã được đồng bộ tại:
👉 [PROJECT_SPEC_FOR_DATABASE.md](../../PROJECT_SPEC_FOR_DATABASE.md)

---

## Tóm tắt các phân hệ dữ liệu:
1. **Authentication & RBAC:** `roles`, `users`
2. **Hồ sơ bệnh nhân:** `patients`
3. **Ca cấp cứu & Tiếp nhận lâm sàng:** `emergency_visits`, `vital_signs`
4. **Phân loại AI & XAI:** `triage_predictions` (hỗ trợ lưu JSONB cho phân bố xác suất và SHAP values)
5. **Đánh giá của Bác sĩ:** `triage_decisions` (lưu trữ ESI chính thức, trạng thái override và lý do)
6. **Hàng đợi thông minh:** `queue_entries` (điểm ưu tiên động theo ESI + thời gian chờ)
7. **Quản lý giường cấp cứu:** `beds`, `bed_assignments`
8. **Thông báo & Cảnh báo:** `notifications` (cảnh báo ca ESI 1-2, quá tải)
9. **Nhật ký hệ thống:** `audit_logs` (lưu vết can thiệp, dữ liệu cũ/mới JSONB)

Xem chi tiết từng thuộc tính, ràng buộc và Prompt gửi ChatGPT trong file: [PROJECT_SPEC_FOR_DATABASE.md](../../PROJECT_SPEC_FOR_DATABASE.md).
