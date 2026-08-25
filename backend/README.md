# Backend – FastAPI

## Cấu trúc

```text
backend/
├── app/
│   ├── api/            # Route handlers (controllers)
│   ├── core/           # Config, security, shared core
│   ├── models/         # SQLAlchemy ORM models
│   ├── schemas/        # Pydantic request/response schemas
│   ├── services/       # Business logic
│   ├── repositories/   # Data access
│   ├── middleware/     # Auth, logging, error handling
│   ├── validators/     # Custom validation
│   ├── utils/          # Helpers
│   ├── config/         # Extra config modules
│   └── main.py         # App entrypoint
├── tests/
├── requirements.txt
└── Dockerfile
```

## Chạy local

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs
