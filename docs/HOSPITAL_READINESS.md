# TriageFlow — kế hoạch hoàn thiện Khoa Cấp cứu độc lập

Ngày đánh giá: 13/10/2026. Phạm vi đã được người dùng xác nhận: **vận hành độc lập** tại Khoa Cấp cứu. Chưa xác nhận cơ sở, quy trình phân loại được phê duyệt, chức danh có quyền chốt phân loại, quy mô tải, hạ tầng hay RPO/RTO.

## Trạng thái và ranh giới

Bản trước hoàn thành phạm vi phát triển/local, không hoàn thành nghiệm thu bệnh viện. Bản nâng cấp này bổ sung các ràng buộc an toàn và vận hành; **chưa được chứng nhận, chưa nghiệm thu lâm sàng, chưa được phép tự động đưa model nghiên cứu vào chăm sóc**. Hệ thống ED độc lập không mặc nhiên là HIS hoặc hồ sơ bệnh án điện tử đầy đủ thay thế hồ sơ giấy.

Tài liệu cũ trong `docs/architecture`, `docs/database`, `docs/api`, `docs/deployment` là nguồn yêu cầu nhưng có mô tả runtime prototype khác nhau (PostgreSQL schema research, rules engine, launcher cũ). Implementation hiện hành phải đọc cùng `REBUILD_DESIGN.md`, README và tài liệu này; không nhập lại source/logic prototype để khắc phục khác biệt.

## Nguyên nhân bản trước chưa phù hợp vận hành bệnh viện

- Chỉ kiểm tra secret/demo flag khi khởi động production, vẫn cho SQLite, phiên 8 giờ, AI chưa kiểm định và tự seed giường mẫu.
- Queue và phân bố ESI coalesce quyết định bác sĩ với kết quả AI; kết quả nghiên cứu có thể trở thành mức vận hành khi chưa được xác nhận.
- Biểu mẫu tự chọn ESI từ AI hoặc ESI-3, tự chọn AVPU tỉnh, gây nguy cơ lưu kết quả chưa được người dùng chủ động đánh giá.
- JWT chưa có bản ghi phiên độc lập; đăng xuất một máy thu hồi mọi phiên của tài khoản. Giới hạn đăng nhập theo IP trong RAM bị mất khi restart và có thể khóa cả khoa khi đi qua cùng Next.js proxy.
- Audit thiên về thay đổi dữ liệu, thiếu một số sự kiện đọc hồ sơ; lỗi validation mặc định trả lại input nhạy cảm.
- Chưa có bằng chứng PostgreSQL thực, diễn tập khôi phục, kiểm thử tải, kiểm thử xâm nhập, SOP và nghiệm thu người dùng bệnh viện.

## Đã thay đổi ở đợt này

| Yêu cầu kỹ thuật | Triển khai | Bằng chứng cần kiểm tra |
|---|---|---|
| Tách AI khỏi điều phối chăm sóc | Queue/KPI chỉ đọc `triage_decisions.final_esi`; null là chưa phân loại | `test_ai_does_not_set_operational_priority_or_distribution` |
| Không bật model nghiên cứu tại production | `AI_ENABLED=false`, chặn startup nếu true; không deserialize artifact khi tắt | Settings tests; manual triage khi AI disabled |
| Production fail-closed | PostgreSQL, HTTPS origin, secret >=32 ký tự, TTL <=60 phút, không demo | Negative config tests |
| Giường và tài khoản cơ sở thật | Không seed giường ở production; manifest có chủ đích; kiểm tra admin và demo accounts | Isolated inventory/readiness tests |
| Phiên cá nhân có thể thu hồi | `auth_sessions`, JWT sid; logout một phiên, token_version vẫn thu hồi toàn bộ khi đổi quyền/disable | Multi-workstation, unknown/expired session tests |
| Giới hạn đăng nhập bền vững | Atomic upsert `login_throttles`, khóa HMAC username, cửa sổ 60s/20 lần | Rollback/window reset tests; gateway rate limit vẫn cần |
| Truy vết đọc hồ sơ | Audit đọc bệnh nhân, danh sách bệnh nhân, lượt khám và assessment | Read audit test; không lưu tên/nội dung bệnh án vào payload |
| Không tự xác nhận quan sát | ESI/AVPU có lựa chọn trống bắt buộc tại UI; API lưu unknown nếu không có AVPU | Browser E2E và observation-default test |
| Bảo vệ phản hồi | no-store, nosniff, request ID sinh tại server; lỗi validation bỏ input | Sensitive-validation test |
| Kiểm tra migration | Startup so sánh revision DB với Alembic heads | Migration test/check và startup thực |
| Phân tách quản trị/kỹ thuật | Production admin/manager không có quyền chốt ESI, triage hay kết thúc lượt | Production permission test; ma trận chức danh thực cần đơn vị duyệt |
| Triển khai tách local | `compose.production.yaml`: DB/backend không publish port, non-root app, read-only app filesystem, migration thủ công | Docker runtime chưa được xác minh trên máy này |

Không thêm luật ESI, ngưỡng cảnh báo, SLA theo ESI hay quy tắc điều trị do chưa có quy trình được cơ sở phê duyệt. Thứ tự worklist theo mức đã xác nhận/thời gian đến **không phải quy trình lâm sàng hoàn chỉnh**. Ca chưa phân loại cần được quan sát/đánh giá theo SOP của khoa; không coi null là mức 5 hoặc tự suy luận mức thấp.

## Phần còn thiếu và điều kiện nghiệm thu

| Nhóm | Công việc chưa hoàn tất | Chủ thể/phụ thuộc |
|---|---|---|
| Quy trình lâm sàng | Định nghĩa ESI/protocol được duyệt, phân loại lại, bàn giao ca, xử trí khẩn, lưu lý do và version protocol; kiểm thử tình huống người lớn/nhi | Lãnh đạo khoa, chuyên môn, nhóm phát triển |
| Hồ sơ đầy đủ | Định danh chưa biết, tuổi ước tính/ngày sinh nhất quán, dị ứng, thuốc, yếu tố nguy cơ; sửa sai có version; decision liên kết assessment cụ thể; không coi text bệnh sử thay thế cấu trúc lâm sàng | Mẫu dữ liệu/SOP do bệnh viện duyệt, migration mới |
| Phân quyền và danh tính | Ma trận chức danh, phạm vi khoa/ca điều trị, break-glass, MFA/SSO nếu chính sách yêu cầu, reset/change password, idle timeout; không tài khoản dùng chung | Chính sách cơ sở |
| Audit an toàn | Bổ sung đọc queue/visits/beds/export, truy cập bị từ chối và đăng nhập thất bại; SIEM/append-only hoặc WORM, retention/quyền DB hạn chế | Đội an toàn thông tin/hạ tầng |
| Toàn vẹn và đồng thời | Idempotency cho intake/clinical actions, optimistic locking, kiểm thử nhiều người gán giường/chốt phân loại đồng thời trên PostgreSQL | Phát triển và integration tests |
| Vận hành | TLS, hardening OS, service/migration DB accounts riêng, gateway rate limit, patch/SBOM/vulnerability scan, health metrics/alerts, HA theo yêu cầu | Hạ tầng đích chưa xác định |
| Sao lưu/khôi phục | Backup mã hóa, retention, bản sao tách máy, phục hồi DB + khóa + cấu hình; đo RPO/RTO, diễn tập downtime và đối soát giấy | Bệnh viện duyệt RPO/RTO và retention |
| Hiệu năng | Workload/tải thực, query plans, số giường/người đồng thời, latency percentiles và soak tests | Quy mô chưa được cung cấp |
| AI | Model hiện tại accuracy ~49.7%, macro-F1 ~38.5%, chưa kiểm định tiếng Việt/tại cơ sở, thiếu calibration/prospective validation | Đánh giá nghiên cứu độc lập, hội đồng chuyên môn/pháp chế; không bật production |
| Chấp thuận | UAT có người dùng thực, đánh giá rủi ro, phê duyệt an toàn dữ liệu/pháp lý, đào tạo và ký biên bản go-live | Người có thẩm quyền tại cơ sở |

## Nguồn chính thức đã đối chiếu

- [Thông tư 13/2025/TT-BYT, CSDL quốc gia văn bản pháp luật](https://vbpl.vn/TW/Pages/vbpq-toanvan.aspx?ItemID=178219): đối chiếu phạm vi hồ sơ bệnh án điện tử; không tự tuyên bố ứng dụng ED hiện tại thay thế toàn bộ bệnh án. Trang toàn văn trả HTTP 403 khi mở bằng công cụ ở đợt này; kết quả tìm kiếm chính thức và [thông tin Bộ Y tế](https://moh.gov.vn/vi_VN/tin-tong-hop/-/asset_publisher/k206Q9qkZOqn/content/can-quyet-liet-e-hoan-thanh-benh-an-ien-tu-ung-tien-o) được dùng để xác nhận phạm vi, không để diễn giải đầy đủ điều khoản.
- [Luật 91/2025/QH15 — Cổng Chính phủ](https://vanban.chinhphu.vn/?classid=1&docid=214590&pageid=27160&typegroup=): hiệu lực 01/01/2026; cần hồ sơ đánh giá pháp lý/bảo vệ dữ liệu thực tế, không thể xác nhận tuân thủ chỉ bằng thay đổi code.
- [HL7 FHIR R4 Security](https://hl7.org/fhir/R4/security.html) và [AuditEvent](https://hl7.org/fhir/R4/auditevent.html): tham chiếu bảo vệ/truy vết trao đổi dữ liệu; bản hiện tại **chưa cung cấp FHIR API và chưa conformance test**. Không gắn nhãn FHIR-compliant cho REST API riêng.
- [WHO — Ethics and governance of AI for health](https://www.who.int/publications/i/item/9789240029200): tham chiếu trách nhiệm/giám sát AI, không phải chứng nhận model.
- [ISO — IEC 62304](https://www.iso.org/standard/38421.html): tham chiếu phạm vi quy trình vòng đời phần mềm thiết bị y tế trên trang mô tả chính thức. Chưa đọc/áp dụng toàn bộ bản tiêu chuẩn có bản quyền; việc tiêu chuẩn có bắt buộc cho sản phẩm này cần xác định intended use/phân loại pháp lý.

Không có một nhãn “chuẩn Việt Nam và thế giới” chung tự động đạt được sau build/test. Phải xác định chuẩn áp dụng, phiên bản, intended use, kiểm thử và người nghiệm thu cho từng yêu cầu.
