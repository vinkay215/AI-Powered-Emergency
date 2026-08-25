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
