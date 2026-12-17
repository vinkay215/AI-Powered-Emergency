"""Opt-in integration against a dedicated disposable PostgreSQL database."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from app.core.database import engine
from app.main import app
from test_smoke import reception, assess


@pytest.mark.skipif(
    engine.dialect.name != "postgresql",
    reason="Use scripts/verify-postgres.ps1 or a dedicated PostgreSQL test DATABASE_URL",
)
def test_postgres_migration_full_flow():
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/auth/login", json={"username": "nurse@triageflow.local", "password": "Nurse123!demo"}
        )
        assert response.status_code == 200
        auth = {"Authorization": f"Bearer {response.json()['access_token']}"}
        visit = reception(client, auth, "Postgres Integration")
        assessment = assess(client, auth, visit["id"])
        result = client.post(f"/api/v1/triage-assessments/{assessment['id']}/esi-prediction", headers=auth)
        assert result.status_code == 201, result.text
        beds = client.get("/api/v1/beds", headers=auth).json()
        bed = next(b for b in beds if b["status"] == "available")
        assert (
            client.post(
                f"/api/v1/beds/{bed['id']}/assignments", headers=auth, json={"visit_id": visit["id"]}
            ).status_code
            == 201
        )
        assert (
            client.post(
                f"/api/v1/visits/{visit['id']}/complete", headers=auth, json={"disposition": "discharged_home"}
            ).status_code
            == 200
        )
        assert client.get("/health/database").json()["dialect"] == "postgresql"
        with engine.connect() as connection:
            assert connection.scalar(text("SELECT version_num FROM alembic_version")) == "013_staff_session_monitoring"
            assert connection.scalar(text("SELECT count(*) FROM triage_predictions")) >= 1
