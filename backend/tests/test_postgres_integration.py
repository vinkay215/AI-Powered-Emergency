"""Opt-in tests against PostgreSQL. Every write is rolled back at the end."""

import os
from datetime import datetime, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import inspect, select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.database import engine, get_db
from app.main import app
from app.models import Base, Role, User
from app.schemas.emergency import AuthenticatedUser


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


def test_real_database_persists_and_retrieves_task_53_data():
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

        app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
            user_id=test_user.user_id,
            username="integration-test-nurse",
            display_name=test_user.display_name,
            role="nurse",
        )

        suffix = uuid4().hex[:12]
        now = datetime.now(timezone.utc).isoformat()

        patient = client.post(
            "/api/v1/patients",
            json={
                "patient_code": f"IT-PAT-{suffix}",
                "date_of_birth": "1985-04-20",
                "biological_sex": "female",
                "phone": "0900000000",
                "address": "Integration test address",
                "is_deidentified": True,
            },
        )
        assert patient.status_code == 201, patient.text
        patient_id = patient.json()["patient_id"]

        visit = client.post(
            "/api/v1/visits",
            json={
                "visit_code": f"IT-VIS-{suffix}",
                "patient_id": patient_id,
                "arrived_at": now,
                "arrival_method": "walk_in",
                "created_by": str(test_user.user_id),
            },
        )
        assert visit.status_code == 201, visit.text
        visit_id = visit.json()["visit_id"]

        assessment = client.post(
            f"/api/v1/visits/{visit_id}/triage-assessments",
            json={
                "assessed_at": now,
                "chief_complaint": "Chest pain",
                "symptom_description": "Severe central chest pain with nausea",
                "medical_history": "Hypertension; type 2 diabetes",
                "pain_score": 8,
                "consciousness_level": "alert",
                "initial_esi": 2,
                "recorded_by": str(test_user.user_id),
                "vital_signs": [
                    {
                        "measured_at": now,
                        "heart_rate_bpm": 112,
                        "respiratory_rate_bpm": 24,
                        "spo2_percent": 94,
                        "systolic_bp_mmhg": 108,
                        "diastolic_bp_mmhg": 70,
                        "temperature_c": 37.2,
                        "source": "manual",
                        "validation_status": "valid",
                        "recorded_by": str(test_user.user_id),
                    }
                ],
            },
        )
        assert assessment.status_code == 201, assessment.text
        assessment_id = assessment.json()["assessment_id"]

        persisted_patient = client.get(f"/api/v1/patients/{patient_id}")
        assert persisted_patient.status_code == 200
        assert persisted_patient.json()["patient_code"] == f"IT-PAT-{suffix}"

        persisted_visit = client.get(f"/api/v1/visits/{visit_id}")
        assert persisted_visit.status_code == 200
        assert persisted_visit.json()["patient_id"] == patient_id

        persisted_assessment = client.get(
            f"/api/v1/triage-assessments/{assessment_id}"
        )
        assert persisted_assessment.status_code == 200
        assessment_body = persisted_assessment.json()
        assert assessment_body["visit_id"] == visit_id
        assert assessment_body["symptom_description"] == (
            "Severe central chest pain with nausea"
        )
        assert assessment_body["medical_history"] == (
            "Hypertension; type 2 diabetes"
        )

        visit_assessments = client.get(
            f"/api/v1/visits/{visit_id}/triage-assessments"
        )
        assert visit_assessments.status_code == 200
        assert any(
            item["assessment_id"] == assessment_id
            for item in visit_assessments.json()
        )

        persisted_vitals = client.get(
            f"/api/v1/triage-assessments/{assessment_id}/vital-signs"
        )
        assert persisted_vitals.status_code == 200
        assert len(persisted_vitals.json()) == 1
        vital = persisted_vitals.json()[0]
        assert vital["heart_rate_bpm"] == 112
        assert vital["spo2_percent"] == "94.00"
        assert vital["systolic_bp_mmhg"] == 108
        assert vital["diastolic_bp_mmhg"] == 70
    finally:
        app.dependency_overrides.clear()
        db.close()
        outer_transaction.rollback()
        connection.close()
