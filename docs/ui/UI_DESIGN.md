# UI Design / Wireframes

Prototype giao diện Sprint 0 — 4 vai trò + đăng nhập RBAC + điều phối giường/ESI.

## Brand & visual

- Tên sản phẩm UI: **TriageFlow**
- Palette: clinical teal + nền mist; ESI dùng thang màu đỏ → cam → vàng → xanh
- Font: Sora (display) + IBM Plex Sans (UI, hỗ trợ tiếng Việt)

## Auth & phân quyền

| Email | Password | Role | Vào trang |
|-------|----------|------|-----------|
| `admin@hospital.local` | `admin123` | Admin | `/admin` |
| `nurse@hospital.local` | `nurse123` | Điều dưỡng | `/nurse` |
| `doctor@hospital.local` | `doctor123` | Bác sĩ | `/doctor` |
| `manager@hospital.local` | `manager123` | Quản lý phòng | `/manager` |

- Session cookie httpOnly: `triage_session`
- Middleware chặn truy cập sai role
- **Admin** được vào tất cả workspace

## Đổi giường & xếp hạng ESI

Nurse / Doctor / Manager / Admin đều có panel:

- Chọn bệnh nhân → đổi / giải phóng giường (G01–G20)
- Cập nhật xếp hạng ESI 1–5 theo tình trạng bệnh
- Dữ liệu lưu `localStorage` (`triageflow_beds_v2`)

## Routes prototype

| Vai trò | URL | Màn hình chính |
|---------|-----|----------------|
| Landing | `/` | Giới thiệu + CTA đăng nhập |
| Login | `/login` | Form đăng nhập + tài khoản demo |
| Admin | `/admin` | Roles, tất cả BN, đổi giường/ESI |
| Điều dưỡng | `/nurse` | Intake + đổi giường/ESI |
| Bác sĩ | `/doctor` | Queue, XAI, xác nhận ESI, đổi giường |
| Quản lý phòng | `/manager` | Beds, queue, thống kê, đổi giường/ESI |

## Giường cấp cứu

- 20 giường: `G01` → `G20`
- Trắng = trống · Đỏ = có bệnh nhân

## Mobile

- Viewport `device-width` + safe-area (notch)
- Header gọn: logout icon trên mobile, action buttons full-width
- Input/button ≥ 44px, font 16px tránh zoom iOS
- Sơ đồ giường 4 cột trên phone, 5 cột từ `sm`
- CTA/form stack dọc trên màn nhỏ

## Chạy xem

```bash
cd frontend
npm run dev
```

Mở http://localhost:3000/login
