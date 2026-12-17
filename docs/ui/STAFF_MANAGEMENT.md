# Quản lý nhân sự

## Luồng giao diện

- `/admin/nguoi-dung`: danh sách nhân sự, tìm kiếm, bộ lọc, phân trang, lưới/bảng.
- `/admin/nguoi-dung/them-moi`: trang thêm nhân sự riêng; không còn form thêm tài khoản inline hoặc modal.
- `/admin/nguoi-dung/them-moi?profession=doctor`: khởi tạo nghề nghiệp Bác sĩ; quyền hệ thống vẫn phải chọn riêng.
- `/admin/nguoi-dung/ho-so/{uuid}`: trang chỉnh sửa hồ sơ. Manager dùng cùng trang ở chế độ chỉ đọc.
- `/staff`: trang tài khoản cho nhóm Nhân viên, không cấp quyền hồ sơ bệnh nhân.

Hồ sơ gồm tên, ngày sinh, giới tính, liên hệ, địa chỉ/quốc gia, mã nhân viên tự sinh, ảnh, khoa/phòng, nghề nghiệp, chuyên môn, chức danh, trạng thái công tác, ngày công tác và thông tin tài khoản.

Form dùng component Select/Combobox/Input/Avatar hiện có của theme. Trường ngày dùng bộ chọn ngày native của trình duyệt qua Input. Khi tạo nhân sự, backend sinh mật khẩu tạm thời và gửi qua SMTP; form không nhận mật khẩu từ Admin. Chỉnh sửa hồ sơ không đổi mật khẩu. Admin cấp lại bằng thao tác riêng có xác nhận và audit. Hủy quay lại danh sách mà không lưu. Các trường bắt buộc và lỗi nhập liệu được đánh dấu tại chỗ.

## Nghề nghiệp và phân quyền

Nghề nghiệp và quyền hệ thống là hai thuộc tính độc lập. Các nghề nghiệp hiện có: bác sĩ, điều dưỡng, kỹ thuật viên, dược sĩ, lễ tân, hành chính và quản lý. Đổi nghề nghiệp xóa lựa chọn chuyên môn hiện tại; backend kiểm tra lại cặp nghề nghiệp/chuyên môn khi ghi dữ liệu.

Quyền hệ thống gồm admin, manager, doctor, nurse, staff. Chọn nghề nghiệp không tự cấp quyền lâm sàng. Nhóm staff mặc định không có quyền nghiệp vụ. Tài khoản pending/locked không đăng nhập được. Nghỉ việc chuyển tài khoản về locked. Thay đổi tài khoản tiếp tục thu hồi phiên cũ qua token_version như kiến trúc hiện có.

## API và lưu trữ

- `GET /api/v1/users/catalog`: danh mục chung cho form và bộ lọc, yêu cầu users.read.
- `GET /api/v1/users/directory`: tìm kiếm q theo tên/email/mã nhân viên/điện thoại; group, profession, department, status; sort asc/desc; limit 1–100, offset >=0. Trả items, total, counts.
- `GET /api/v1/users/{uuid}`: đọc hồ sơ; ghi audit READ_STAFF_PROFILE.
- `GET /api/v1/users/{uuid}/avatar`: ảnh riêng tư, yêu cầu users.read, no-store/nosniff.
- `POST /api/v1/users`, `PATCH /api/v1/users/{uuid}`: API ghi hiện có, mở rộng các trường hồ sơ; yêu cầu users.write.
- `GET /api/v1/users` vẫn giữ dạng danh sách để tương thích client hiện có.

Mã nhân viên do backend tạo, có unique index và không nhận từ client. Mật khẩu chỉ lưu hash Argon2; audit không ghi mật khẩu, ảnh hoặc toàn bộ hồ sơ cá nhân. Ảnh PNG/JPEG/WebP tối đa 256 KB và 4 triệu pixel, kiểm tra nội dung bằng Pillow. Lưu trong database, tải qua API đã xác thực; không dùng dịch vụ upload bên ngoài.

## Migration và vận hành

Chạy trong backend:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
```

Revision `004_staff_profiles` bổ sung cột vào users, điền mã nhân viên/nghề nghiệp/trạng thái cho tài khoản cũ và thêm role staff. Không xóa users, phiên, audit hoặc liên kết hồ sơ lâm sàng. Migration được kiểm tra trên SQLite, schema được đối chiếu với SQLAlchemy metadata. Chưa kiểm tra runtime PostgreSQL trong môi trường hiện tại.

Sao lưu nhất quán SQLite trước khi nâng cấp; bản sao local trước đợt này: `data/backups/staff-pre-004-20261013-080630.sqlite3`. Không đưa database hoặc bản sao vào Git. Downgrade bị chặn để tránh mất thông tin nhân sự; rollback bằng bản sao trước migration.

Khởi động lại backend sau migration để tải schema/API mới. Không thay đổi dự án cũ hoặc thư mục triageflow-rebuild.

## Mở rộng và giới hạn

Danh mục nghề nghiệp, chuyên môn, khoa/phòng, quốc gia được định nghĩa tập trung trong `backend/app/services/staff.py`; UI đọc danh mục từ API, không giữ một bản danh mục riêng. Bổ sung danh mục tại đây và kiểm thử backend trước khi triển khai. Tài khoản mới bắt buộc đổi mật khẩu ở lần đăng nhập đầu; OTP email có hiệu lực 5 phút, tối đa 5 lần thử, giới hạn gửi lại theo email/IP. SMTP phải được cấu hình phía backend trước khi cấp tài khoản. Chưa có màn hình quản trị danh mục. Ảnh giới hạn 256 KB; dữ liệu ảnh nên chuyển sang kho tệp riêng khi quy mô triển khai yêu cầu.

Không tự tạo thông tin ngày sinh/chuyên môn cho tài khoản cũ. Quản trị viên bổ sung khi chỉnh sửa hồ sơ.
