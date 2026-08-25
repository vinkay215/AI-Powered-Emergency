# System Architecture – Folder Structure

Cấu trúc monorepo của dự án **AI-Powered Emergency Triage**.

```text
AI-Powered-Emergency/
│
├── README.md
├── .gitignore
├── .env.example
├── docker-compose.yml
├── architechtural.md          # Bản gốc cấu trúc (root)
├── sprint0.md                 # Sprint 0 (root copy)
│
├── docs/
│   ├── proposal/
│   │   └── PROPOSAL.md
│   ├── planning/
│   │   ├── PROJECT_PLAN.md
│   │   ├── WORKING_AGREEMENT.md
│   │   └── PRODUCT_BACKLOG.md
│   ├── requirements/
│   │   ├── REQUIREMENTS.md
│   │   ├── USE_CASE.md
│   │   └── USER_STORIES.md
│   ├── architecture/
│   │   ├── SYSTEM_CONTEXT.md
│   │   ├── ARCHITECTURE.md
│   │   ├── COMPONENT_DIAGRAM.md
│   │   ├── SEQUENCE_DIAGRAM.md
│   │   └── DEPLOYMENT_DIAGRAM.md
│   ├── database/
│   │   ├── ERD.md
│   │   ├── DATABASE_DESIGN.md
│   │   └── DATABASE_SCHEMA.md
│   ├── api/
│   │   └── API_DOCUMENTATION.md
│   ├── ui/
│   │   └── UI_DESIGN.md
│   ├── testing/
│   │   ├── TEST_PLAN.md
│   │   ├── TEST_CASES.md
│   │   └── TEST_REPORT.md
│   ├── deployment/
│   │   └── DEPLOYMENT.md
│   ├── research/
│   └── sprints/
│       ├── SPRINT_0.md … SPRINT_6.md
│
├── frontend/                  # Next.js + TS + Tailwind + shadcn/ui
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── layouts/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── types/
│   │   └── assets/
│   ├── tests/
│   ├── Dockerfile
│   └── README.md
│
├── backend/                   # FastAPI
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── repositories/
│   │   ├── middleware/
│   │   ├── validators/
│   │   ├── utils/
│   │   ├── config/
│   │   └── main.py
│   ├── tests/
│   ├── requirements.txt
│   ├── Dockerfile
│   └── README.md
│
├── ai/                        # Machine Learning
│   ├── data/
│   ├── notebooks/
│   ├── preprocessing/
│   ├── training/
│   ├── evaluation/
│   ├── models/
│   └── README.md
│
├── database/
│   ├── migrations/
│   ├── seed/
│   ├── scripts/
│   └── README.md
│
├── tests/
│   ├── integration/
│   ├── e2e/
│   └── test-data/
│
├── scripts/
│   ├── setup.sh
│   ├── dev.sh
│   └── build.sh
│
├── docker/
│
└── .github/
    └── workflows/
        ├── ci.yml
        └── cd.yml
```

## Tech mapping

| Layer      | Stack                                              |
|------------|----------------------------------------------------|
| Frontend   | Next.js, React, TypeScript, Tailwind, shadcn/ui    |
| Backend    | FastAPI, SQLAlchemy, Pydantic, Uvicorn             |
| Database   | PostgreSQL                                         |
| AI         | scikit-learn / XGBoost / LightGBM / CatBoost + SHAP|
| Ops        | Docker Compose, GitHub Actions                     |
