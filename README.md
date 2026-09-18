# AI-Powered Emergency Triage System

[![CI](https://github.com/vinkay215/AI-Powered-Emergency/actions/workflows/ci.yml/badge.svg?branch=Developer)](https://github.com/vinkay215/AI-Powered-Emergency/actions/workflows/ci.yml)
[![Branch Flow](https://github.com/vinkay215/AI-Powered-Emergency/actions/workflows/branch-flow.yml/badge.svg)](https://github.com/vinkay215/AI-Powered-Emergency/actions/workflows/branch-flow.yml)

> Hệ thống hỗ trợ phân loại bệnh nhân tại **Khoa Cấp cứu (Emergency Department)** theo thang **ESI 1–5**, quản lý luồng bệnh nhân, hàng đợi, giường cấp cứu và hỗ trợ bác sĩ ra quyết định.

> **Nguyên tắc an toàn:** kết quả AI chỉ là công cụ hỗ trợ quyết định. Bác sĩ/nhân viên y tế là người chịu trách nhiệm chuyên môn cuối cùng.

---

## 1. Tổng quan

Dự án được xây dựng theo mô hình monorepo với 4 lớp chính:

- **Frontend:** Next.js + React + TypeScript + Tailwind CSS + shadcn/ui.
- **Backend:** FastAPI + SQLAlchemy 2.0 + Pydantic.
- **Database:** PostgreSQL 16, schema vận hành `ai_emergency_research`.
- **AI/ML:** thư mục nghiên cứu, training, evaluation và model artifact cho bài toán dự đoán ESI.

Hệ thống tập trung vào toàn bộ vòng đời của một lần bệnh nhân vào Khoa Cấp cứu:

```text
Đăng nhập / RBAC
      ↓
Tiếp nhận bệnh nhân
      ↓
Nhập triệu chứng + sinh hiệu
      ↓
Kiểm tra dữ liệu sẵn sàng cho AI
      ↓
AI Prediction / XAI
      ↓
Bác sĩ Confirm / Override ESI
      ↓
Hàng đợi ưu tiên
      ↓
Phân bổ giường ED
      ↓
Kết thúc ca cấp cứu
```

---

## 2. Trạng thái triển khai hiện tại

### Đã triển khai

- [x] Authentication API bằng FastAPI.
- [x] Hash/xác minh mật khẩu bằng **Argon2**.
- [x] JWT access token với `sub`, `username`, `role`, `iat`, `exp`.
- [x] Login UI kết nối Authentication API thật.
- [x] JWT được lưu bằng **HttpOnly cookie** ở frontend.
- [x] RBAC/role routing cho Admin, Nurse, Doctor và Manager.
- [x] PostgreSQL persistence cho patient, ED visit, triage assessment, symptoms/medical history và vital signs.
- [x] API đọc lại patient, visit, assessment và vital signs sau khi lưu.
- [x] Kiểm tra `ready_for_inference` ở backend trước khi cho phép lưu AI prediction.
- [x] Quản lý metadata model và lưu AI prediction/XAI payload.
- [x] Doctor clinical review: confirm/override kết quả ESI.
- [x] Queue API, Bed API, Alert và Notification API.
- [x] Audit event cho các thao tác quan trọng.
- [x] Dashboard giao diện cho Nurse, Doctor, Manager và Admin.
- [x] Unit test cho authentication, JWT và inference readiness.
- [x] PostgreSQL integration test theo flow create → persist → retrieve.
- [x] CI cho backend và frontend.
- [x] Rule kiểm soát luồng branch `Developer → Stagging → main`.

### Đang phát triển / chưa hoàn chỉnh

- [ ] Backend **chưa chạy model ML thật** bằng `model.predict(...)`; API hiện đã có readiness, model metadata và persistence cho prediction nhưng inference engine thực tế vẫn cần nối vào model artifact.
- [ ] Một số dashboard/frontend vẫn dùng local/mock state cho queue/bed/patient prototype; chưa phải toàn bộ dữ liệu đều lấy từ PostgreSQL.
- [ ] Frontend đã có hook WebSocket nhưng backend realtime gateway vẫn cần hoàn thiện để đồng bộ production.
- [ ] AI training/evaluation/XAI pipeline trong thư mục `ai/` vẫn đang trong giai đoạn phát triển.

---

## 3. Vai trò người dùng

| Vai trò | Chức năng chính |
|---|---|
| **Nurse** | Tiếp nhận bệnh nhân, nhập triệu chứng/sinh hiệu, tạo triage assessment, theo dõi trạng thái bệnh nhân |
| **Doctor** | Xem hàng đợi, xem dữ liệu triage/AI, confirm hoặc override ESI, xử lý ca bệnh |
| **Manager** | Theo dõi dashboard, queue, giường, tải khoa và cảnh báo |
| **Admin** | Giám sát hệ thống, nhân sự, các role workspace và dữ liệu vận hành |

Frontend route mặc định sau đăng nhập:

```text
admin   → /admin
nurse   → /nurse/dashboard
doctor  → /doctor/dashboard
manager → /manager/dashboard
```

---

## 4. Kiến trúc tổng thể

```text
┌──────────────────────────────┐
│        Next.js Frontend      │
│ React · TypeScript · Zustand │
└──────────────┬───────────────┘
               │
               │ REST / HttpOnly JWT
               ▼
┌──────────────────────────────┐
│        FastAPI Backend       │
│ Auth · RBAC · ED Workflows   │
│ Queue · Beds · Audit · AI IO │
└──────────────┬───────────────┘
               │ SQLAlchemy 2.0
               ▼
┌──────────────────────────────┐
│       PostgreSQL 16          │
│ schema: ai_emergency_research│
└──────────────────────────────┘
               ▲
               │ model artifact / inference (đang phát triển)
┌──────────────┴───────────────┐
│          AI / ML             │
│ training · evaluation · XAI  │
└──────────────────────────────┘
```

Chi tiết kiến trúc: [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md)

Sequence diagram: [`docs/architecture/SEQUENCE_DIAGRAM.md`](docs/architecture/SEQUENCE_DIAGRAM.md)

---

## 5. Cấu trúc repository

```text
AI-Powered-Emergency/
├── frontend/                  # Next.js application
│   ├── src/app/              # App Router pages + API routes
│   ├── src/components/       # UI / feature components
│   ├── src/lib/              # Auth, stores, hooks, helpers
│   └── src/services/         # API clients
│
├── backend/                   # FastAPI application
│   ├── app/api/              # Health + API v1
│   ├── app/core/             # Config, DB, security
│   ├── app/models/           # SQLAlchemy mappings
│   ├── app/repositories/     # Persistence/business operations
│   ├── app/schemas/          # Pydantic request/response schemas
│   ├── app/validators/       # Inference readiness validation
│   └── tests/                # Unit + integration tests
│
├── ai/                        # ML research/training/evaluation
├── database/                  # DB documentation / legacy prototype SQL
├── docs/                      # Architecture, API, DB, UI, Sprint docs
├── scripts/                   # Setup/dev helper scripts
├── tests/                     # Higher-level integration/E2E workspace
├── .github/workflows/         # CI/CD + branch-flow rules
├── .env.example
├── docker-compose.yml
└── README.md
```

---

## 6. Công nghệ sử dụng

### Frontend

- Next.js 16
- React 19
- TypeScript 5
- Tailwind CSS 4
- shadcn/ui
- React Hook Form
- Zod
- Zustand
- Recharts
- Socket.IO Client
- Lucide React

### Backend

- Python 3.12
- FastAPI
- SQLAlchemy 2.0
- Pydantic 2
- psycopg 3
- Argon2
- PyJWT
- Alembic
- Pytest

### Database

- PostgreSQL 16
- Schema vận hành: `ai_emergency_research`
- SQLAlchemy ORM mapping theo schema hiện hữu

### DevOps

- Docker / Docker Compose
- GitHub Actions
- Branch-flow enforcement

---

## 7. Cấu hình môi trường

Sao chép file mẫu:

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Các biến chính:

```env
APP_NAME=AI-Powered-Emergency
APP_ENV=development
APP_DEBUG=false

NEXT_PUBLIC_API_URL=http://localhost:8000

BACKEND_HOST=0.0.0.0
BACKEND_PORT=8000
SECRET_KEY=<chuỗi bí mật mạnh>
ACCESS_TOKEN_EXPIRE_MINUTES=60
JWT_ALGORITHM=HS256

POSTGRES_USER=ai_admin
POSTGRES_PASSWORD=<mật khẩu PostgreSQL>
POSTGRES_DB=ai_emergency
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_SCHEMA=ai_emergency_research

AI_MODEL_PATH=ai/models/esi_model.joblib
```

Không commit `.env`, password, private key hoặc model chứa dữ liệu nhạy cảm.

Có thể tạo `SECRET_KEY` nhanh bằng Python:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

---

## 8. PostgreSQL

### Database vận hành

Backend hiện kết nối tới:

```text
Database: ai_emergency
Schema:   ai_emergency_research
DBMS:     PostgreSQL 16
```

Backend **không** gọi `create_all()` và **không** tự tạo/xóa database khi khởi động.

> **Quan trọng:** các SQL/migration prototype cũ trong `database/migrations/` không phải source of truth của database vận hành hiện tại. Không chạy lại chúng lên database đang dùng nếu chưa đối chiếu schema.

Source of truth cho ORM hiện tại:

[`backend/app/models/entities.py`](backend/app/models/entities.py)

Các nhóm dữ liệu chính đang được map:

- Authentication/RBAC: roles, users, accounts.
- Patient: patients, emergency contacts.
- ED workflow: ED visits, triage assessments, vital signs.
- AI: model versions, AI predictions, clinical reviews.
- Operations: queue, beds/bed assignments, alerts, notifications.
- Audit: audit events.

Task persistence hiện hỗ trợ lưu và đọc lại:

```text
Patient
  ↓
ED Visit
  ↓
Triage Assessment
  ├── Chief complaint
  ├── Symptom description
  ├── Medical history
  └── Vital signs
```

---

## 9. Chạy local

### 9.1. Yêu cầu

- Python 3.12+
- Node.js 20+
- PostgreSQL 16 đang chạy và đã có schema `ai_emergency_research`
- npm

### 9.2. Backend

Linux/macOS:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Windows PowerShell:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Kiểm tra backend:

```text
http://localhost:8000/
http://localhost:8000/health
http://localhost:8000/health/database
http://localhost:8000/docs
```

### 9.3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Mở:

```text
http://localhost:3000
```

---

## 10. Docker

`docker-compose.yml` hiện khởi động **backend + frontend**.

```bash
docker compose up --build
```

> PostgreSQL **không nằm trong compose hiện tại**. Backend container mặc định kết nối PostgreSQL qua `host.docker.internal`. Vì vậy PostgreSQL cần tồn tại sẵn và publish cổng `5432` ra host.

Biến dùng riêng khi backend chạy trong Docker:

```env
BACKEND_POSTGRES_HOST=host.docker.internal
```

---

## 11. Authentication & Security

Luồng đăng nhập hiện tại:

```text
Login UI
   ↓
Next.js /api/auth/login
   ↓
FastAPI POST /api/v1/auth/login
   ↓
PostgreSQL account lookup
   ↓
Argon2 verify password
   ↓
JWT access token
   ↓
HttpOnly cookie
```

Đặc điểm:

- Password được hash/xác minh bằng Argon2.
- Backend không lưu hoặc log password plain text.
- JWT có expiration.
- Token sai/hết hạn bị trả `401`.
- Frontend không lưu JWT trong localStorage.
- Protected API yêu cầu Bearer token.
- Role routing phía UI chỉ dùng claim để điều hướng; backend vẫn là nơi quyết định quyền truy cập thực tế.

API account provisioning yêu cầu header:

```http
X-Provisioning-Key: <SECRET_KEY>
```

---

## 12. Inference Readiness

Trước khi chấp nhận AI prediction, backend tự tính trạng thái `ready_for_inference`.

Điều kiện chính:

- `chief_complaint` không rỗng.
- Có bộ vital signs mới nhất.
- Có đầy đủ: temperature, HR, RR, SpO2, systolic BP, diastolic BP.
- Vital signs không ở trạng thái `invalid` hoặc `incomplete`.
- Numeric range và quan hệ huyết áp được Pydantic validation kiểm tra.

Client không thể ép:

```json
{ "ready_for_inference": true }
```

nếu dữ liệu thực tế chưa đáp ứng điều kiện backend.

---

## 13. API chính

Swagger UI đầy đủ:

```text
http://localhost:8000/docs
```

### Health

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/health` | Application health |
| GET | `/health/database` | PostgreSQL/schema health |

### Authentication

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/api/v1/accounts` | Tạo account, yêu cầu provisioning key |
| POST | `/api/v1/auth/login` | Đăng nhập, trả JWT |
| GET | `/api/v1/auth/me` | Lấy user hiện tại |

### Patient / ED Visit

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/api/v1/patients` | Tạo patient |
| GET | `/api/v1/patients` | Danh sách patient |
| GET | `/api/v1/patients/{patient_id}` | Chi tiết patient |
| GET/POST | `/api/v1/patients/{patient_id}/emergency-contacts` | Emergency contacts |
| POST | `/api/v1/visits` | Tạo ED visit |
| GET | `/api/v1/visits/{visit_id}` | Chi tiết ED visit |

### Triage

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/api/v1/visits/{visit_id}/triage-assessments` | Lưu assessment + vital signs |
| GET | `/api/v1/visits/{visit_id}/triage-assessments` | Danh sách assessment của visit |
| GET | `/api/v1/triage-assessments/{assessment_id}` | Chi tiết assessment |
| GET | `/api/v1/triage-assessments/{assessment_id}/vital-signs` | Danh sách vital signs |

### AI / Clinical Review

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/api/v1/model-versions` | Lưu metadata model |
| POST | `/api/v1/triage-assessments/{assessment_id}/ai-predictions` | Lưu prediction/confidence/XAI |
| POST | `/api/v1/ai-predictions/{prediction_id}/clinical-review` | Doctor confirm/override |

### Queue / Beds / Notification

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/v1/queue` | Danh sách queue |
| POST | `/api/v1/visits/{visit_id}/queue` | Đưa visit vào queue |
| PATCH | `/api/v1/queue/{queue_entry_id}` | Cập nhật queue |
| GET | `/api/v1/beds` | Danh sách giường |
| POST | `/api/v1/beds/{bed_id}/assignments` | Gán/reserve giường |
| PATCH | `/api/v1/bed-assignments/{assignment_id}` | Chuyển trạng thái assignment |
| POST | `/api/v1/alerts` | Tạo alert |
| POST | `/api/v1/notifications` | Tạo notification |

---

## 14. Kiểm thử

### Backend unit tests

```bash
cd backend
python -m pytest -q
```

Các nhóm test quan trọng:

- Authentication / password verification.
- JWT hợp lệ, bị sửa, hết hạn.
- Protected API.
- ORM/schema contract.
- Inference readiness.
- Patient/triage workflow.

### PostgreSQL integration test

Integration test với DB thật là opt-in và chạy trong transaction rollback:

Linux/macOS:

```bash
cd backend
RUN_DATABASE_INTEGRATION_TESTS=1 python -m pytest -q tests/test_postgres_integration.py
```

Windows PowerShell:

```powershell
cd backend
$env:RUN_DATABASE_INTEGRATION_TESTS="1"
python -m pytest -q tests/test_postgres_integration.py
```

Flow test Task persistence:

```text
Create Patient
   ↓
Create ED Visit
   ↓
Create Triage Assessment
   ├── Symptoms
   ├── Medical History
   └── Vital Signs
   ↓
Read data back from PostgreSQL
   ↓
Compare persisted values
```

### Frontend

```bash
cd frontend
npm run lint
npm run build
```

---

## 15. CI/CD và quy trình branch

Luồng phát triển chính:

```text
feature / member branch
        ↓
    Developer
        ↓
     Stagging
        ↓
       main
```

Quy tắc hiện tại:

- `Developer`: tích hợp code đang phát triển.
- `Stagging`: kiểm thử tích hợp trước release.
- `main`: chỉ chứa phiên bản đã ổn định.
- `main` chỉ nhận PR từ `Stagging` hoặc `hotfix/*`.
- `Stagging` chỉ nhận PR từ `Developer`.

GitHub Actions chạy:

- Backend dependency install + import check + unit tests.
- Frontend dependency install + ESLint.
- Branch-flow verification.

---

## 16. Tài liệu

| Tài liệu | Đường dẫn |
|---|---|
| Architecture | [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md) |
| Sequence Diagram | [`docs/architecture/SEQUENCE_DIAGRAM.md`](docs/architecture/SEQUENCE_DIAGRAM.md) |
| Database Design | [`docs/database/DATABASE_DESIGN.md`](docs/database/DATABASE_DESIGN.md) |
| ERD | [`docs/database/ERD.md`](docs/database/ERD.md) |
| Database Schema | [`docs/database/DATABASE_SCHEMA.md`](docs/database/DATABASE_SCHEMA.md) |
| API Documentation | [`docs/api/API_DOCUMENTATION.md`](docs/api/API_DOCUMENTATION.md) |
| UI Design | [`docs/ui/UI_DESIGN.md`](docs/ui/UI_DESIGN.md) |
| Sprint 0 | [`docs/sprints/SPRINT_0.md`](docs/sprints/SPRINT_0.md) |
| Backend Guide | [`backend/README.md`](backend/README.md) |
| Database Notes | [`database/README.md`](database/README.md) |

> Một số tài liệu database cũ vẫn mô tả prototype schema. Khi có khác biệt, ưu tiên code ORM hiện tại trong `backend/app/models/entities.py` và API thực tế trong `backend/app/api/v1.py`.

---

## 17. Phạm vi hệ thống

Hệ thống chỉ phục vụ **Khoa Cấp cứu**.

Trong phạm vi:

- Patient intake.
- Triage.
- AI decision support.
- Doctor review.
- Queue.
- Bed management trong ED.
- Alerts/notifications.
- Audit.

Ngoài phạm vi MVP:

- Chẩn đoán bệnh tự động.
- Kê đơn thuốc.
- Điều trị thay thế bác sĩ.
- Quản lý nội trú toàn bệnh viện.
- HIS/EMR production integration.
- Thanh toán/bảo hiểm.

---

## 18. Nguyên tắc đóng góp

Trước khi mở Pull Request:

1. Đồng bộ branch với `Developer`.
2. Chỉ thay đổi đúng phạm vi task.
3. Không commit `.env`, secret, password hoặc file hệ thống như `.DS_Store`.
4. Thêm test nếu thay đổi backend/business logic.
5. Chạy `pytest`, `npm run lint` và `npm run build` khi phù hợp.
6. Viết title và mô tả PR rõ ràng bằng tiếng Việt.
7. Merge theo đúng flow `Developer → Stagging → main`.

Conventional Commit được khuyến nghị:

```text
feat: thêm tính năng
fix: sửa lỗi
test: bổ sung kiểm thử
docs: cập nhật tài liệu
refactor: tái cấu trúc
chore: công việc bảo trì
```

---

## 19. Ghi chú về dữ liệu y tế và AI

- Không đưa dữ liệu bệnh nhân thật hoặc thông tin định danh nhạy cảm lên repository.
- Dataset nghiên cứu phải tuân thủ quyền sử dụng và quy định bảo mật.
- Prediction ESI không được hiển thị như chẩn đoán y khoa.
- Doctor luôn có quyền review/override kết quả AI.
- Mọi thay đổi quan trọng nên có audit trail.

---

## 20. License

Repository hiện chưa khai báo license công khai. Không mặc định coi source code là open-source cho đến khi dự án bổ sung file `LICENSE`.

---

**AI-Powered Emergency Triage System** — Capstone / Software Engineering Project.
