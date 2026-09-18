# AI-Powered Emergency Triage System

Hệ thống phân loại bệnh nhân cấp cứu và điều phối luồng bệnh nhân bằng AI (ESI 1–5).

## Cấu trúc monorepo

```text
AI-Powered-Emergency/
├── frontend/          # Next.js + TypeScript + Tailwind + shadcn/ui
├── backend/           # FastAPI + SQLAlchemy + PostgreSQL
├── ai/                # Dataset, training, evaluation, model artifacts
├── database/          # Migrations, seed data, DB scripts
├── docs/              # Proposal, architecture, sprints, API, UI, testing
├── tests/             # Integration & E2E tests
├── scripts/           # setup / dev / build helpers
├── docker/            # Docker extras
└── .github/workflows/ # CI/CD
```

## Quick start (local)

1. Copy biến môi trường:

```bash
cp .env.example .env
```

2. Khởi động PostgreSQL (Docker):

```bash
docker compose up -d db
```

3. Backend:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

4. Frontend (sau khi khởi tạo Next.js):

```bash
cd frontend
npm install
npm run dev
```

## Tài liệu

- Sprint 0: `docs/sprints/SPRINT_0.md`
- Architecture: `docs/architecture/ARCHITECTURE.md`
- Cấu trúc thư mục gốc: `architechtural.md`

## Vai trò người dùng

| Role    | Chức năng chính                                      |
|---------|------------------------------------------------------|
| Nurse   | Tiếp nhận bệnh nhân, nhập sinh hiệu, xem kết quả triage |
| Doctor  | Xem queue, xác nhận/override ESI, xem XAI            |
| Manager | Giám sát queue, giường, thống kê                     |

## Lưu ý

- Kết quả AI chỉ hỗ trợ quyết định, không thay thế đánh giá lâm sàng.
- Không commit file `.env` hoặc model chứa dữ liệu nhạy cảm.


## Luồng hoạt động hệ thống (6 Giai đoạn)

1. **Tiếp nhận (Điều dưỡng)**: Đăng nhập RBAC, tạo/tìm hồ sơ bệnh nhân, nhập hành chính + sinh hiệu (HR, BP, RR, SpO2, Temp, Pain) + triệu chứng, validate bắt buộc.
2. **AI Đánh giá ESI & Xếp giường (Song song)**:
   - AI Inference Service predict ESI 1-5 + độ tin cậy + SHAP explanation (<50ms). Fallback thủ công nếu AI timeout/lỗi (>100ms).
   - Đồng thời xếp giường trống hoặc đưa vào danh sách chờ giường không phụ thuộc AI.
3. **Hàng đợi ưu tiên (Tự động)**: Tính `priority_score` = ESI + Thời gian chờ. Kích hoạt cảnh báo chuông/nháy đỏ với ESI 1-2 (<1s). Broadcast WebSocket realtime.
4. **Bác sĩ Xác nhận / Ghi đè**: Xem hàng đợi ưu tiên, xem SHAP explanation, xác nhận ESI hoặc Override (bắt buộc nhập lý do) → Ghi Audit Log đầy đủ.
5. **Điều trị & Theo dõi**: Đo sinh hiệu định kỳ, re-triage nâng độ ưu tiên nếu bệnh nhân chuyển biến xấu.
6. **Kết thúc ca bệnh**: Quyết định Xuất viện / Nhập viện / Chuyển viện / Tử vong → Giải phóng giường (Chờ khử khuẩn → Trống) → Rời hàng đợi cấp cứu.

> 📌 Xem chi tiết sơ đồ tương tác đa thành phần tại [SEQUENCE_DIAGRAM.md](file:///Users/mac/Desktop/github%20push/AI-Powered-Emergency/docs/architecture/SEQUENCE_DIAGRAM.md).