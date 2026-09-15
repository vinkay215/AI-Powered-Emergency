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


## đây là luồng hệ thống của dự án của tôi:
 lúc đầu ngay khi tiếp nhận bệnh nhân : y tá sẽ nhập đầy đủ các thông tin của bệnh nhân đó chính là : họ tên, ngày tháng năm sinh,địa chỉ thường trú,  tình trạng hiện tại, dị ứng, dấu hiệu sinh tồn(huyết áp, nhịp tim, nhịp thở, SpO₂, nhiệt độ, mức độ đau, tình trạng ý thức, tiền sử bệnh lý và mô tả triệu chứng) rồi sẽ gửi cho AI của hệ thống để hệ thống đánh giá phân loại, trong lúc đó sẽ sắp xếp giường cho bệnh nhân, AI sau khi đánh giá xong mức độ EIS sẽ đưa bản đánh giá đó vào hàng đợi và id của bệnh nhân đó. hãy xem xét và sắp xếp luồng