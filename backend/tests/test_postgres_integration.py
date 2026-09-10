"""Opt-in tests against PostgreSQL. Every write is rolled back at the end."""

import os
from datetime import datetime, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import inspect, select
from sqlalchemy.orm import Session

from app.core.database import engine, get_db
from app.main import app
from app.models import Base, Role, User


pytestmark = pytest.mark.skipif(
    os.getenv("RUN_DATABASE_INTEGRATION_TESTS") != "1",
    reason="Set RUN_DATABASE_INTEGRATION_TESTS=1 to test the live PostgreSQL schema",
)


def test_all_model_columns_match_live_postgres_schema():
    inspector = inspect(engine)
    live_tables = set(inspector.get_table_names(schema="ai_emergency_research"))
    mapped_tables = {table.name for table in Base.metadata.tables.values()}
    assert mapped_tables == live_tables

    for table in Base.metadata.tables.values():
        live_columns = {
            column["name"]
            for column in inspector.get_columns(
                table.name, schema="ai_emergency_research"
            )
        }
        assert set(table.columns.keys()) == live_columns, table.name


def test_real_database_health_and_patient_visit_triage_transaction():
    connection = engine.connect()
    outer_transaction = connection.begin()
    db = Session(
        bind=connection,
        autoflush=False,
        expire_on_commit=False,
        join_transaction_mode="create_savepoint",
    )

    def override_database():
        yield db

    app.dependency_overrides[get_db] = override_database
    client = TestClient(app)

    try:
        health = client.get("/health/database")
        assert health.status_code == 200
        assert health.json()["schema"] == "ai_emergency_research"

        nurse_role = db.scalar(select(Role).where(Role.code == "nurse"))
        assert nurse_role is not None
        test_user = User(
            role_id=nurse_role.role_id,
            display_name="Integration Test Nurse",
            status="active",
        )
        db.add(test_user)
        db.flush()

        suffix = uuid4().hex[:12]
        now = datetime.now(timezone.utc).isoformat()
        patient = client.post(
            "/api/v1/patients",
            json={
                "patient_code": f"IT-PAT-{suffix}",
                "biological_sex": "unknown",
                "is_deidentified": True,
            },
        )
        assert patient.status_code == 201, patient.text

        visit = client.post(
            "/api/v1/visits",
            json={
                "visit_code": f"IT-VIS-{suffix}",
                "patient_id": patient.json()["patient_id"],
                "arrived_at": now,
                "arrival_method": "unknown",
                "created_by": str(test_user.user_id),
            },
        )
        assert visit.status_code == 201, visit.text

        assessment = client.post(
            f"/api/v1/visits/{visit.json()['visit_id']}/triage-assessments",
            json={
                "assessed_at": now,
                "chief_complaint": "Integration test only",
                "consciousness_level": "alert",
                "initial_esi": 3,
                "ready_for_inference": True,
                "recorded_by": str(test_user.user_id),
                "vital_signs": [
                    {
                        "measured_at": now,
                        "heart_rate_bpm": 80,
                        "respiratory_rate_bpm": 18,
                        "spo2_percent": 98,
                        "systolic_bp_mmhg": 120,
                        "diastolic_bp_mmhg": 80,
                        "temperature_c": 37.0,
                        "source": "manual",
                        "recorded_by": str(test_user.user_id),
                    }
                ],
            },
        )
        assert assessment.status_code == 201, assessment.text
    finally:
        app.dependency_overrides.clear()
        db.close()
        outer_transaction.rollback()
        connection.close()
