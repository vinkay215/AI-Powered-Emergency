# UI Design / Wireframes

Prototype giao diện Sprint 0 — **Khoa Cấp cứu (ED)** · 4 vai trò · RBAC · giường ED · disposition.

## Phạm vi UI

- Chỉ luồng trong **Khoa Cấp cứu**: tiếp nhận → triage → queue → giường ED → rời ED
- Giường G01–G20 thuộc 3 khu: Hồi sức (Resus), Cấp cứu (Acute), Theo dõi (Observation)
- **Không** có màn hình nội trú, ICU hay quản lý toàn viện
- Kết thúc lần cấp cứu = chọn **disposition** (về nhà, nhập viện, chuyển viện…)

## Brand & visual

- Tên sản phẩm UI: **TriageFlow**
- Palette: clinical teal + nền mist; ESI dùng thang màu đỏ → cam → vàng → xanh
- Font: Sora (display) + IBM Plex Sans (UI, hỗ trợ tiếng Việt)

## Auth & phân quyền

| Email | Password | Role | Vào trang |
|-------|----------|------|-----------|
| Tài khoản PostgreSQL | Argon2 hash | Admin | `/admin` |
| Tài khoản PostgreSQL | Argon2 hash | Điều dưỡng | `/nurse` |
| Tài khoản PostgreSQL | Argon2 hash | Bác sĩ | `/doctor` |
| Tài khoản PostgreSQL | Argon2 hash | Quản lý khoa Cấp cứu | `/manager` |

- Thông tin đăng nhập được xác thực qua FastAPI; không có credential demo trong frontend.
- Session cookie httpOnly: `triage_session`
- Middleware chặn truy cập sai role
- **Admin** được vào tất cả workspace ED

## Điều phối trong ED

Nurse / Doctor / Manager / Admin đều có panel:

- Chọn BN đang trong ED (theo `visitId` VD: `ED-240828-001`)
- Đổi / giải phóng giường ED (G01–G20)
- Cập nhật ESI 1–5
- **Hoàn tất & rời ED** — chọn disposition
- Dữ liệu lưu `localStorage` (`triageflow_ed_v3`)

## Disposition (rời ED)

| Giá trị | Hiển thị |
|---------|----------|
| `discharged_home` | Xuất viện (về nhà) |
| `admitted` | Nhập viện nội trú |
| `transferred` | Chuyển viện |
| `left_ama` | Tự ý bỏ về |
| `deceased` | Tử vong |

## Routes prototype

| Vai trò | URL | Màn hình chính |
|---------|-----|----------------|
| Landing | `/` | Giới thiệu ED scope + CTA đăng nhập |
| Login | `/login` | Form đăng nhập + tài khoản demo |
| Admin | `/admin` | Nhân sự ED, BN trong ca, disposition |
| Điều dưỡng | `/nurse` | Intake ED + giường/ESI |
| Bác sĩ | `/doctor` | Hàng đợi ED, XAI, xác nhận ESI |
| Quản lý khoa | `/manager` | Giường ED, queue, thống kê ca |

## Giường Khoa Cấp cứu

| Khu | Giường | Số lượng |
|-----|--------|----------|
| Resus (Hồi sức) | G01–G04 | 4 |
| Acute (Cấp cứu) | G05–G14 | 10 |
| Observation (Theo dõi) | G15–G20 | 6 |

Trắng = trống · Đỏ = có bệnh nhân

## Mobile

- Viewport `device-width` + safe-area (notch)
- Header gọn: logout icon trên mobile, action buttons full-width
- Input/button ≥ 44px, font 16px tránh zoom iOS
- Sơ đồ giường theo khu, 4 cột trên phone
- CTA/form stack dọc trên màn nhỏ

## Chạy xem

```bash
cd frontend
npm run dev
```

Mở http://localhost:3000/login
