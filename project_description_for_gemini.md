# AI-Powered Emergency Triage System - Project Description

This document provides a comprehensive overview of the "AI-Powered Emergency Triage System" (Hệ thống phân loại bệnh nhân cấp cứu và điều phối luồng bệnh nhân bằng AI dựa trên thang đo ESI 1–5). 

This information is intended to be used as a detailed prompt/context for generating a formal Architecture Document.

## 1. Project Overview
- **Name:** AI-Powered Emergency Triage System
- **Purpose:** To classify emergency patients using an AI-based triage system (ESI levels 1-5) and coordinate patient flow efficiently within a hospital's emergency department.
- **Core Value:** Provides AI-driven decision support for medical staff (does not replace clinical judgment) to optimize patient prioritization and resource allocation.

## 2. Technology Stack
The project is structured as a monorepo utilizing modern web and AI technologies.

### Frontend
- **Framework:** Next.js
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **UI Components:** shadcn/ui
- **Environment:** Node.js

### Backend
- **Framework:** FastAPI
- **Language:** Python
- **Database ORM:** SQLAlchemy
- **Database:** PostgreSQL (v16)

### AI Module
- Dedicated directory for dataset management, model training, evaluation, and model artifacts. 
- Integrated with the backend (volumes mapped in Docker) to serve predictions for the Triage system.

### Infrastructure & Deployment
- **Containerization:** Docker & Docker Compose (Defines `db`, `backend`, and `frontend` services).
- **CI/CD:** GitHub Actions (workflows for CI/CD defined in `.github/workflows/`).

## 3. System Architecture & Components
The system follows a microservice-like containerized architecture managed by Docker Compose.

1. **Frontend Service (`emergency-frontend`):**
   - Interacts with users (Nurses, Doctors, Managers).
   - Communicates with the backend via REST APIs (`NEXT_PUBLIC_API_URL`).
2. **Backend Service (`emergency-backend`):**
   - Exposes RESTful APIs.
   - Handles business logic for triage, patient queues, user authentication, and system management.
   - Mounts the `ai/` volume to load AI models and generate predictions.
   - Connects to PostgreSQL.
3. **Database Service (`emergency-db`):**
   - PostgreSQL 16 database storing patient records, user profiles, triage histories, and system configurations.
   - Persistent volume (`postgres_data`).

## 4. User Roles and Capabilities
The system is designed for three main user roles in the emergency department:

| Role | Key Capabilities |
| :--- | :--- |
| **Nurse** | Receives patients, inputs vital signs, and views the initial AI triage results. |
| **Doctor** | Views the patient queue, confirms or overrides the AI-suggested ESI level, and views Explainable AI (XAI) insights. |
| **Manager** | Monitors the overall queue, tracks bed availability, and views system statistics/analytics. |

## 5. Directory Structure
The monorepo is well-organized with the following top-level directories:
- `frontend/`: Source code for the web interface.
- `backend/`: Source code for the API server.
- `ai/`: AI research, training scripts, and model artifacts.
- `database/`: Migrations, seed data, and DB scripts.
- `docs/`: Comprehensive project documentation (architecture, requirements, DB design, APIs, sprints).
- `tests/`: Integration and E2E test suites.
- `scripts/`: Shell scripts for setup, dev, and build tasks.
- `docker/`: Additional Docker configuration files.

## 6. Important System Constraints & Notes
- **Decision Support Only:** The AI triage results are strictly for decision support and must not replace human clinical assessment.
- **Security:** Sensitive data (e.g., `.env` files, model files containing sensitive info) are strictly excluded from version control.
- **Explainability:** The system includes XAI (Explainable AI) features so doctors can understand why the AI assigned a specific ESI level.
