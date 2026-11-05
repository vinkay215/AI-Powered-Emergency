# Mô hình ESI nghiên cứu

Backend nạp artifact theo `AI_MODEL_PATH`. Mặc định dự án dùng `ai/models/esi_model_full.joblib`. Nếu artifact không có, sai checksum hoặc không nạp được, backend báo AI không khả dụng; không tự chuyển sang bộ luật và không tạo kết quả dự đoán giả.

Hai artifact `esi_model_full.joblib` và `esi_model_optimized.joblib` được huấn luyện từ dữ liệu MIMIC-IV-ED. Pipeline chỉ dùng dữ liệu tại thời điểm triage, chia train/holdout theo bệnh nhân, và không đưa mã bệnh nhân, mã lượt khám hay dữ liệu sau triage vào đặc trưng. Mỗi artifact có báo cáo và SHA-256 riêng trong `ai/models/`.

Các chỉ số của từng artifact được lưu trong báo cáo huấn luyện tương ứng; không dùng chỉ số của bản tối ưu để mô tả bản đầy đủ. Chúng chưa chứng minh an toàn lâm sàng; dữ liệu triệu chứng nguồn bằng tiếng Anh, hiệu năng tiếng Việt, từ viết tắt và câu phủ định chưa được đánh giá, và xác suất chưa được hiệu chuẩn.

Đây chỉ là artifact nghiên cứu/demo; không dùng để phân loại hoặc quyết định chăm sóc bệnh nhân. API trả kèm các giới hạn nghiên cứu để giao diện hiển thị.

## Bật trong môi trường phát triển

1. `.env.example` mặc định trỏ đến `ai/models/esi_model_full.joblib`. Cài dependencies backend và chuẩn bị schema database trước khi khởi động.
2. Backend xác minh SHA-256 của artifact với báo cáo tương ứng trước khi nạp. Admin có thể chọn bản đầy đủ hoặc bản tối ưu tại trang quản lý mô hình; các prediction cũ giữ nguyên phiên bản và checksum đã lưu.
3. Chỉ huấn luyện lại trên dữ liệu được phép sử dụng và ghi ra artifact/báo cáo có tên riêng bằng `python ai/train_esi_model.py <dataset.zip> --output <artifact.joblib> --report <report.json>`. Kiểm thử và xác minh checksum trước khi đưa artifact mới vào danh sách tin cậy; không nạp file `joblib` từ nguồn không tin cậy.
