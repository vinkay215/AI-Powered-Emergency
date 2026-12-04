Đúng, **không lên lịch**. Mình chỉ giữ dấu tích cho tiêu chí có bằng chứng trong dự án. TechKan hiện là **27/28 ô**; ô còn trống được nêu ở #24 bên dưới.

### #20 — Triệu chứng văn bản: 7/7 ô

1. TF-IDF học trên tập train rồi tái dùng: [script huấn luyện](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/ai/train_esi_model.py:273). Chỉ số holdout dùng pipeline fit trên train; *artifact cuối* được refit trên toàn bộ dữ liệu có nhãn sau đánh giá.
2. Ghép văn bản với sinh hiệu và so sánh hai cách: [pipeline và thí nghiệm](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/ai/train_esi_model.py:178), [báo cáo](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/ai/models/training_report_full.json:248).
3. Triệu chứng trống vẫn dự đoán được: [validation assessment](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/schemas/contracts.py:138), [adapter AI](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/services/ai_service.py:171), [test API](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/tests/test_smoke.py:136). Form tiếp nhận ban đầu vẫn bắt buộc lý do đến khám.
4. Công bố giới hạn tiếng Việt, từ viết tắt, câu phủ định: [ghi chú mô hình](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/ai/README.md:5), [cảnh báo trên hồ sơ](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/frontend/src/features/ed/patient-detail.tsx:283). Đây là **cảnh báo giới hạn**, không phải bằng chứng mô hình hiểu tốt tiếng Việt.
5. Lấy triệu chứng từ assessment đã lưu, không nhập lại khi dự đoán: [service dự đoán](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/services/triage.py:26).
6. Chuyển văn bản thành vector TF-IDF: [cấu hình vectorizer](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/ai/train_esi_model.py:185).
7. Cùng đầu vào cho kết quả nhất quán: pipeline được lưu cùng model; [test suy luận lặp](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/tests/test_model_boundary.py:44) kiểm tra xác suất giống nhau. Chưa có test so sánh trực tiếp từng phần tử vector.

### #21 — Huấn luyện và đánh giá: 5/5 ô

1. Lưu model để tích hợp: [tạo artifact](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/ai/train_esi_model.py:329), [kiểm tra checksum khi nạp](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/services/ai_service.py:63).
2. Nhận diện lớp ít dữ liệu: [báo cáo huấn luyện](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/ai/models/training_report_full.json:1) ghi ESI-5 chỉ có 1.100/418.100 mẫu có nhãn và cảnh báo phải diễn giải thận trọng.
3. Dự đoán ESI 1–5: [đánh giá trên holdout](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/ai/train_esi_model.py:273), [kiểm tra đủ năm lớp tại runtime](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/services/ai_service.py:77).
4. So sánh dự đoán với nhãn thật: [ma trận nhầm lẫn](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/ai/models/training_report_full.json:411) cho so sánh **tổng hợp**, chưa có màn hình xem từng bệnh nhân của tập test.
5. Biết tỷ lệ đúng và mức thường nhầm: cùng báo cáo có accuracy, macro-F1, recall từng lớp và ma trận nhầm lẫn. Không dùng chỉ số của bản *optimized* để mô tả bản *full*.

### #22 — API dự đoán từ assessment: 4/4 ô

1. Điều dưỡng yêu cầu và xem ESI: [endpoint](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/api/routes.py:411), [nút và kết quả trên hồ sơ](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/frontend/src/features/ed/patient-detail.tsx:229).
2. Xem xác suất, độ tin cậy và phiên bản: [dữ liệu trả về](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/repositories/emergency.py:97), [giao diện](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/frontend/src/features/ed/patient-detail.tsx:260). “Độ tin cậy” là xác suất lớp của model, **không phải xác suất quyết định lâm sàng đúng**.
3. Xem yếu tố ảnh hưởng: [SHAP backend](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/services/ai_service.py:203), [hiển thị](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/frontend/src/features/ed/patient-detail.tsx:283).
4. Thiếu/sai dữ liệu được báo rõ: [kiểm tra readiness, trả 422](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/services/triage.py:31), [liệt kê sinh hiệu thiếu trên form](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/frontend/src/features/ed/patient-detail.tsx:247).

### #23 — Giao diện ESI và SHAP: 6/6 ô

1. Xác suất/độ tin cậy: [card kết quả AI](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/frontend/src/features/ed/patient-detail.tsx:260), lấy từ API.
2. ESI AI đề xuất: badge dùng `prediction.predicted_esi` tại cùng card.
3. Giải thích yếu tố ảnh hưởng: danh sách dùng `xai_explanation.top_contributing_factors` tại [phần giải thích](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/frontend/src/features/ed/patient-detail.tsx:283).
4. Phân biệt AI với ESI bác sĩ: [card bác sĩ xác nhận](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/frontend/src/features/ed/patient-detail.tsx:333) tách khỏi card AI; backend lưu review riêng.
5. Báo khi AI/SHAP không khả dụng: [lỗi API và trạng thái chưa có kết quả](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/frontend/src/features/ed/patient-detail.tsx:162), [thông báo thiếu giải thích](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/frontend/src/features/ed/patient-detail.tsx:292). Chưa kiểm thử trình duyệt cho mọi nhánh lỗi.
6. Nhấn mạnh AI chỉ hỗ trợ: cảnh báo nghiên cứu/ngôn ngữ ở card AI; bác sĩ nhập ESI cuối cùng ở card riêng. [Hàng đợi](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/repositories/emergency.py:217) không dùng ESI AI chưa xác nhận để ưu tiên chăm sóc.

### #24 — Artifact và SHAP: 5/6 ô

1. Nạp đúng model: [kiểm tra SHA-256, schema feature và đủ năm lớp](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/services/ai_service.py:63).
2. Dự đoán theo model đang chọn: [chuyển model có phân quyền](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/api/routes.py:739), [test checksum của prediction mới](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/tests/test_model_selection.py:23).
3. Model/SHAP lỗi không sinh giải thích giả: [xử lý lỗi](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/services/ai_service.py:203).
4. Truy vết model tạo prediction: backend lưu version và SHA-256; [hồ sơ hiển thị cả hai](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/frontend/src/features/ed/patient-detail.tsx:260).
5. SHAP thật: [LinearExplainer với background train](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/ai/train_esi_model.py:330), [runtime chọn đúng lớp và đơn vị log-odds](C:/Users/Null/Desktop/AI-Powered-Emergency-QuocVinh/AI-Powered-Emergency-Main/backend/app/services/ai_service.py:203).
6. **Chưa tích:** dự phòng bằng luật. Dự án hiện **không có rule fallback**; khi model không dùng được, hệ thống báo lỗi thay vì giả làm kết quả ML. Không thể nghiệm thu một luồng chưa triển khai.
