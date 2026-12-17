# Sprint 3 – Nguyên mẫu AI hỗ trợ phân loại ESI

Thời gian: 22/09/2026–05/10/2026. Techkan: 5 user story, 45 points, 52 task. Sprint đã kết thúc; tất cả task và user story giữ Done theo tiến độ người dùng đã chốt.

## Phạm vi

Dùng lại auth/RBAC, PostgreSQL, layout, global UI state, tiếp nhận bệnh nhân, validation sinh hiệu và readiness từ Sprint 1–2. Sprint 1–2 không bị sửa.

Đã xóa vĩnh viễn task #78 của Sprint 3 sau xác nhận của người dùng: validation/readiness lặp Sprint 2 #51/#54. Task #84 chỉ bổ sung lỗi inference; #99 chỉ bổ sung trạng thái prediction; #102 chỉ thiết kế module engine AI trên kiến trúc đã có.

## User story

| ID | Nội dung | Points | Task |
|---|---|---:|---|
| #20 | Biểu diễn triệu chứng văn bản cho mô hình ESI | 8 | #57–#63 |
| #21 | Huấn luyện và đánh giá thực nghiệm mô hình ESI | 13 | #65–#75 |
| #24 | Tích hợp artifact mô hình và giải thích SHAP | 8 | #102–#111 |
| #22 | API dự đoán ESI từ assessment đã lưu | 8 | #76–#77, #79–#86 |
| #23 | Hiển thị kết quả ESI và SHAP từ API thực tế | 8 | #88–#101 |

### Tiêu chí chính

- NLP: chief complaint từ assessment đã lưu; giữ văn bản gốc/phủ định; TF-IDF fit trên train và serialize; so sánh clinical-only với clinical+text trên cùng split; ghi giới hạn dataset tiếng Anh đối với ứng dụng tiếng Việt.
- Thực nghiệm: kiểm kê nguồn và ý nghĩa nhãn; sửa Fahrenheit/Celsius; chỉ dùng feature có tại triage; chia theo subject_id, fit preprocessing trên train và giữ test độc lập. So sánh Logistic Regression với một model CatBoost hoặc LightGBM; báo confusion matrix, macro-F1, recall từng lớp, under-triage và giới hạn lớp hiếm/vắng. Lưu cấu hình, seed, split, artifact/checksum và báo cáo tái lập.
- Engine: nạp artifact một lần; training/runtime cùng schema, đơn vị, class mapping; version đúng artifact. SHAP thật với lớp được giải thích, base value, output unit và test additivity; coefficient×feature hoặc trọng số rule không được gọi là SHAP. Lỗi/fallback ghi phương pháp thực tế.
- API: dùng assessment_id và auth/readiness có sẵn; các route dùng chung service; prediction/read-back nhất quán; lưu DB, xử lý gọi trùng/đồng thời và không lưu kết quả giả khi lỗi. Có mã lỗi AI riêng và test deadline với engine chậm.
- UI: dùng layout/global state hiện có; ESI, probabilities, metadata và SHAP từ API thực; reload/đổi assessment đúng dữ liệu; tách AI-predicted ESI khỏi ESI xác nhận; có trạng thái model lỗi, timeout, explanation thiếu và ghi chú phạm vi nghiên cứu.

## Ưu tiên

- High (24): #60, #65, #66, #67, #69, #70, #71, #74, #75, #77, #80, #82, #83, #84, #85, #86, #94, #98, #104, #105, #107, #108, #109, #110.
- Low (5): #88, #89, #92, #95, #101.
- Medium (23): các task còn lại.

Mô tả task bắt đầu trực tiếp bằng việc cần làm, tiếp theo là tiêu chí hoàn thành và bằng chứng nghiệm thu. Đã bỏ dòng mở đầu lặp “Công việc Sprint 3”.

## Bằng chứng triển khai và kiểm thử

- `ai/train_esi_model.py` tạo audit, grouped split theo `subject_id`, so sánh clinical-only/clinical+text và Random Forest, lưu report cùng artifact. Lần train hiện tại có 222 lượt, 64 bệnh nhân, 207 nhãn; test split không trùng bệnh nhân. ESI-4 chỉ có 2 nhãn và ESI-5 không có mẫu; kết quả chỉ mang tính thăm dò.
- Artifact đang dùng có SHA-256 `8022a3c4a31452dd7490fe309dfff97064d6c0f39534a102c8a2df59d0b71f34`; SHAP dùng `shap.LinearExplainer`, output là class log-odds và report kiểm tra tính cộng.
- Runtime/API/UI đã được nối với artifact, assessment đã lưu, prediction persistence/read-back, metadata/version/checksum, giải thích SHAP thật và thông báo giới hạn nghiên cứu. Rule fallback được gắn nhãn riêng.
- Kiểm thử backend gần nhất: `75 passed, 7 skipped`. Các test integration PostgreSQL trong repository chỉ chạy khi bật `RUN_DATABASE_INTEGRATION_TESTS=1`; lần này chưa có xác nhận từ DB PostgreSQL thật.
- Techkan: #20 (5/5), #21 (5/5), #24 (6/6) đã đối chiếu và đánh dấu; #22 hiện đủ bằng chứng cho 5/6, gồm timeout worker chậm, idempotency/read-back và không sửa dữ liệu gốc; #23 hiện đủ bằng chứng cho 5/6. Phần còn lại là chạy integration trên PostgreSQL test riêng cho #22 và demo end-to-end intake→inference→reload cho #23. Không chuyển task nào khỏi Done.

Các tiêu chí còn thiếu cần được kiểm chứng trước khi đánh dấu hoàn tất; việc thiếu hạ tầng PostgreSQL hoặc demo chạy thật không được thay bằng cách suy diễn từ code. Nội dung này thay bản phân chia 12 user story trước đó để thống nhất với 5 user story thực tế trên Techkan.
