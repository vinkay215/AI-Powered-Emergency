# Đối chiếu tiêu chí chấp nhận Sprint 3 — 14/10/2026

Phạm vi: năm user story TechKan #20–#24. Dấu tích trên TechKan chỉ được giữ khi có đường triển khai hoặc báo cáo thực nghiệm tương ứng. Đây là đánh giá kỹ thuật của bản nghiên cứu, **không phải nghiệm thu lâm sàng**. Các đường dẫn dưới đây tính từ thư mục gốc dự án.

## #20 — Biểu diễn triệu chứng văn bản cho mô hình ESI

| Ô | Kết luận và vị trí đối chiếu |
|---|---|
| 1. TF-IDF chỉ học trên train và tái dùng khi đánh giá/dự đoán | Đạt cho thí nghiệm holdout: `ai/train_esi_model.py:273-291` fit cả `ColumnTransformer` trên `X_train`; `backend/app/services/ai_service.py:171-183` dùng pipeline đã lưu. **Phân biệt:** sau đánh giá, artifact triển khai được refit trên toàn bộ dữ liệu có nhãn (`ai/train_esi_model.py:329`, `ai/models/training_report_full.json:585`); không dùng artifact refit để tính lại chỉ số holdout. |
| 2. Kết hợp văn bản và lâm sàng, so sánh hai mô hình | Đạt: `ai/train_esi_model.py:178-196,277-291`; báo cáo so sánh `ai/models/training_report_full.json:248-461` (clinical-only và clinical+text). |
| 3. Triệu chứng trống không làm hỏng dự đoán | Đạt sau bổ sung: `backend/app/schemas/contracts.py` cho phép assessment thiếu/để trống lý do; `backend/app/services/ai_service.py:171-183` đưa chuỗi trống vào pipeline. Form assessment tại `frontend/src/features/ed/patient-detail.tsx:185` không chặn; form tiếp nhận ban đầu **vẫn bắt buộc** lý do. Có test API với trường thiếu, chuỗi rỗng và toàn khoảng trắng trong `backend/tests/test_smoke.py`, cùng test adapter tại `backend/tests/test_model_boundary.py`. |
| 4. Công bố giới hạn ngôn ngữ/từ viết tắt/phủ định | Đạt ở mức **công bố giới hạn**, không phải chứng minh mô hình hiểu các trường hợp này: `ai/README.md:5-9`; cảnh báo trên trang bệnh nhân `frontend/src/features/ed/patient-detail.tsx:283-290`; báo cáo nêu nguồn tiếng Anh `ai/models/training_report_full.json:195`. |
| 5. Dùng complaint đã lưu, không nhập lại | Đạt: `backend/app/services/triage.py:26-51` đọc assessment theo ID, lấy `assessment.chief_complaint`; `backend/app/api/routes.py:411-414` là endpoint prediction. |
| 6. Chuyển văn bản thành vector TF-IDF | Đạt: `ai/train_esi_model.py:178-196` dùng `TfidfVectorizer` trong pipeline. |
| 7. Cùng đầu vào/cấu hình cho biểu diễn nhất quán | Đạt ở mức pipeline cố định được serialize trong artifact (`ai/train_esi_model.py:386`) và test hai lần suy luận cùng dữ liệu cho xác suất giống nhau (`backend/tests/test_model_boundary.py`). Chưa có test riêng so sánh trực tiếp từng phần tử vector TF-IDF. |

## #21 — Huấn luyện và đánh giá thực nghiệm mô hình ESI

| Ô | Kết luận và vị trí đối chiếu |
|---|---|
| 1. Lưu mô hình để sử dụng tiếp | Đạt: `ai/train_esi_model.py:329-387` tạo artifact và SHA-256; `ai/models/esi_model_full.joblib`, `ai/models/esi_model_optimized.joblib` có mặt; `backend/app/services/ai_service.py:63-91` chỉ nạp khi checksum báo cáo khớp. |
| 2. Nhận diện lớp ít/không dữ liệu, nêu giới hạn | Đạt: phân bố nhãn ở `ai/models/training_report_full.json` có ESI-5 là 1.100/418.100, ít hơn nhiều so với ESI-3 là 225.066; `ai/train_esi_model.py:355-358,384` cảnh báo lớp hiếm, dữ liệu hồi cứu và xác suất chưa hiệu chuẩn. Không diễn giải recall lớp hiếm như bảo đảm lâm sàng. |
| 3. Chạy dự đoán ESI 1–5 trên dữ liệu hiện có | Đạt: `ai/train_esi_model.py:273-291` chạy dự đoán holdout; `backend/app/services/ai_service.py:63-82,171-199` kiểm tra đủ năm lớp và xuất nhãn/xác suất. |
| 4. Xem dự đoán so với nhãn thật | Đạt ở **mức tổng hợp**, không phải danh sách từng bệnh nhân: `ai/train_esi_model.py:211-224` và ma trận nhầm lẫn trong `ai/models/training_report_full.json:411-454` cho số trường hợp nhãn thật–nhãn dự đoán. |
| 5. Xem đúng/sai và mức thường nhầm | Đạt ở mức thống kê: accuracy, macro-F1, recall từng lớp, classification report và confusion matrix tại `ai/models/training_report_full.json:355-461`. Báo cáo của bản đầy đủ và bản tối ưu khác nhau; không lấy chỉ số của bản này để quảng bá bản kia. |

## #22 — API dự đoán từ assessment đã lưu

| Ô | Kết luận và vị trí đối chiếu |
|---|---|
| 1. Điều dưỡng xem ESI sau xử lý thành công | Đạt: endpoint có quyền `predict` tại `backend/app/api/routes.py:411-414`, lưu và đọc lại tại `backend/app/services/triage.py:26-85`; trang bệnh nhân cho người có quyền yêu cầu và xem kết quả tại `frontend/src/features/ed/patient-detail.tsx:229-275`. |
| 2. Xem xác suất/độ tin cậy/phiên bản | Đạt: `backend/app/services/ai_service.py:183-199`, `backend/app/repositories/emergency.py:97-112`; UI `frontend/src/features/ed/patient-detail.tsx:260-281`. Confidence là xác suất lớp lớn nhất của **mô hình nghiên cứu**, không phải xác suất đúng về lâm sàng. |
| 3. Xem yếu tố ảnh hưởng | Đạt khi SHAP khả dụng: `backend/app/services/ai_service.py:203-227` và UI `frontend/src/features/ed/patient-detail.tsx:283-306`. Nếu SHAP lỗi, UI thông báo không có giải thích thay vì tạo giả. |
| 4. Assessment thiếu/sai dữ liệu báo cần bổ sung | Đạt: `backend/app/services/triage.py:31-39` trả 422 `ASSESSMENT_NOT_READY`; `backend/app/schemas/contracts.py:115-140` kiểm tra sinh hiệu; `frontend/src/features/ed/patient-detail.tsx:247-250` liệt kê dữ liệu còn thiếu. |

**Giới hạn kiểm thử riêng #22:** luồng API/DB đã chạy trên SQLite test, nhưng test PostgreSQL thật ở `backend/tests/test_postgres.py` bị skip khi không có database PostgreSQL test chuyên dụng. Không tuyên bố đã chứng minh concurrency/transaction trên PostgreSQL production.

## #23 — Hiển thị kết quả ESI và SHAP từ API thật

| Ô | Kết luận và vị trí đối chiếu |
|---|---|
| 1. Xem xác suất/độ tin cậy | Đạt: `frontend/src/features/ed/patient-detail.tsx:260-281`; số liệu lấy từ `prediction.class_probabilities` và `confidence` của API, không hardcode. |
| 2. Xem ESI AI đề xuất | Đạt: badge dùng `prediction.predicted_esi` tại `frontend/src/features/ed/patient-detail.tsx:266`. |
| 3. Xem giải thích yếu tố ảnh hưởng | Đạt khi backend trả `xai_explanation.available`; UI dùng feature và SHAP value thật tại `frontend/src/features/ed/patient-detail.tsx:283-306`. |
| 4. Phân biệt AI với ESI bác sĩ | Đạt: card AI riêng `frontend/src/features/ed/patient-detail.tsx:260-332`, card bác sĩ xác nhận/điều chỉnh tại `:333-355`; `backend/app/repositories/emergency.py:258-287` lưu clinical review riêng. |
| 5. Thông báo khi dự đoán/giải thích không khả dụng | Đạt ở code: `frontend/src/features/ed/patient-detail.tsx:162-175,253-258,292-296` có lỗi API, trạng thái chưa dự đoán và SHAP không khả dụng; `backend/app/services/triage.py:15-24,26-39` có timeout/readiness. Chưa chạy browser E2E cho **mọi** trạng thái lỗi. |
| 6. AI chỉ hỗ trợ và cần xem xét lâm sàng | Đạt: cảnh báo nghiên cứu/ngôn ngữ tại `frontend/src/features/ed/patient-detail.tsx:262-290` và form quyết định bác sĩ tại `:333-355`; queue lâm sàng không ưu tiên theo AI provisional (`backend/app/repositories/emergency.py:217-248`). |

## #24 — Tích hợp artifact và giải thích SHAP

| Ô | Kết luận và vị trí đối chiếu |
|---|---|
| 1. Nạp đúng mô hình đã đánh giá | Đạt: `backend/app/services/ai_service.py:63-91` xác minh SHA-256, feature contract, đủ năm lớp và chạy probe trước khi nhận artifact. |
| 2. Trả kết quả theo mô hình đang dùng | Đạt: `backend/app/services/ai_service.py:93-131,171-199`, `backend/app/api/routes.py:739-761`; test chuyển model và dự đoán theo checksum tại `backend/tests/test_model_selection.py`. |
| 3. Lỗi nạp/SHAP rõ, không giải thích giả | Đạt: `backend/app/services/ai_service.py:63-91,203-227` báo degraded hoặc `SHAP_UNAVAILABLE`; UI thông báo không có giải thích `frontend/src/features/ed/patient-detail.tsx:292-296`. |
| 4. Truy vết phiên bản/mã nhận diện model | Đạt: prediction lưu `model_version` và `artifact_sha256` tại `backend/app/services/triage.py:54-64`, đọc lại tại `backend/app/repositories/emergency.py:97-112`; UI bệnh nhân hiển thị phiên bản và SHA-256 lịch sử tại `frontend/src/features/ed/patient-detail.tsx:260-275,309-320`. |
| 5. SHAP đúng phương pháp model | Đạt: script tạo `shap.LinearExplainer` với background train ở `ai/train_esi_model.py:329-335`; runtime gọi explainer theo lớp dự đoán, trả base value, tên feature và đơn vị log-odds ở `backend/app/services/ai_service.py:203-227`. Không gọi hệ số × feature là SHAP. |
| 6. Khi dùng rule fallback, phải ghi engine thật | **Chưa tích trên TechKan.** Hệ thống hiện không triển khai rule fallback; khi model hỏng sẽ báo không khả dụng và không tạo prediction giả (`backend/app/services/ai_service.py:1,63-91`; `ai/README.md:3`). Vì vậy điều kiện “khi sử dụng fallback” chưa có luồng để nghiệm thu. Không tự thêm rule fallback trong một bản nghiên cứu chưa kiểm định. |

## Kiểm thử và giới hạn chung

- Kiểm thử API/adapter, quyền model, nhánh lỗi và đọc lại bản ghi: `backend/tests/test_smoke.py`, `backend/tests/test_model_boundary.py`, `backend/tests/test_model_selection.py`.
- PostgreSQL integration là opt-in và chỉ nên chạy với database test riêng, không chạy trên dữ liệu bệnh viện.
- Báo cáo huấn luyện là bằng chứng **thực nghiệm hồi cứu**. Dữ liệu nguồn triệu chứng tiếng Anh; chưa đánh giá độ an toàn, tính tổng quát hoặc hiệu quả phân loại tiếng Việt cho bệnh nhân thật.
- `docs/sprints/SPRINT_3.md` vẫn có đoạn mô tả lượt/nhãn của thí nghiệm nhỏ trước đây; khi báo cáo Sprint 3 hiện tại, dùng `ai/models/training_report_full.json` hoặc `training_report_optimized.json` tương ứng artifact được chọn, không dùng số liệu cũ.
