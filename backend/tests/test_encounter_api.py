import os
from collections.abc import Generator
from uuid import UUID, uuid4

os.environ["DATABASE_URL"] = "sqlite+pysqlite://"
os.environ["SECRET_KEY"] = "test-secret-key"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import create_access_token
from app.database import Base, get_db
from app.main import app
from app.models import AuditLog, Patient

NURSE_ID = uuid4()
DOCTOR_ID = uuid4()
ADMIN_ID = uuid4()


def auth(role: str = "nurse") -> dict[str, str]:
    user_id = {"nurse": NURSE_ID, "doctor": DOCTOR_ID, "admin": ADMIN_ID}[role]
    return {"Authorization": f"Bearer {create_access_token(user_id, role)}"}


def encounter_payload(mrn: str = "MRN-2026-0091") -> dict:
    return {
        "patient": {
            "medical_record_number": mrn,
            "full_name": "Nguyễn Văn An",
            "age": 62,
            "biological_sex": "Male",
            "chronic_comorbidities": "Tăng huyết áp, COPD",
        },
        "chief_complaint": "Đau ngực và khó thở",
        "symptom_text": "Bệnh nhân đau ngực trái, vã mồ hôi trong 45 phút.",
        "vital_signs": {
            "heart_rate": 115,
            "systolic_bp": 160,
            "diastolic_bp": 95,
            "respiratory_rate": 28,
            "spo2": 91,
            "temperature": 37.2,
            "pain_scale": 8,
        },
    }


@pytest.fixture
def session_factory() -> Generator[sessionmaker[Session], None, None]:
    engine = create_engine(
        "sqlite+pysqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    yield factory
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def client(session_factory: sessionmaker[Session]) -> Generator[TestClient, None, None]:
    def override_get_db() -> Generator[Session, None, None]:
        with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_create_encounter_persists_complete_intake_and_audit(
    client: TestClient, session_factory: sessionmaker[Session]
) -> None:
    response = client.post("/api/v1/encounters", json=encounter_payload(), headers=auth())

    assert response.status_code == 201
    body = response.json()
    assert body["patient"]["medical_record_number"] == "MRN-2026-0091"
    assert body["patient"]["biological_sex"] == "Male"
    assert body["status"] == "intake"
    assert body["is_ready_for_inference"] is True
    assert body["symptom_text"].startswith("Bệnh nhân đau ngực")
    assert len(body["vital_signs"]) == 1
    assert body["vital_signs"][0]["pain_scale"] == 8
    assert body["predictions"] == []
    assert body["queue_entry"] is None

    fetched = client.get(f"/api/v1/encounters/{body['id']}", headers=auth("doctor"))
    assert fetched.status_code == 200
    assert fetched.json()["id"] == body["id"]

    with session_factory() as db:
        audit = db.scalar(select(AuditLog).where(AuditLog.entity_id == UUID(body["id"])))
        assert audit is not None
        assert audit.action == "encounter.created"


def test_reuses_patient_when_medical_record_number_exists(
    client: TestClient, session_factory: sessionmaker[Session]
) -> None:
    first = client.post("/api/v1/encounters", json=encounter_payload(), headers=auth())
    second = client.post("/api/v1/encounters", json=encounter_payload(), headers=auth())

    assert first.status_code == second.status_code == 201
    assert first.json()["patient"]["id"] == second.json()["patient"]["id"]
    with session_factory() as db:
        assert db.scalar(select(func.count()).select_from(Patient)) == 1


def test_incomplete_vital_signs_are_accepted_but_not_ready(client: TestClient) -> None:
    payload = encounter_payload("MRN-PARTIAL")
    payload["vital_signs"] = {"heart_rate": 88, "spo2": 97}

    response = client.post("/api/v1/encounters", json=payload, headers=auth())

    assert response.status_code == 201
    assert response.json()["is_ready_for_inference"] is False
    assert response.json()["vital_signs"][0]["systolic_bp"] is None


def test_patch_appends_merged_vital_snapshot_and_audit(
    client: TestClient, session_factory: sessionmaker[Session]
) -> None:
    created = client.post("/api/v1/encounters", json=encounter_payload(), headers=auth())
    encounter_id = created.json()["id"]

    response = client.patch(
        f"/api/v1/encounters/{encounter_id}",
        json={"vital_signs": {"spo2": 94}, "symptom_text": "Bệnh nhân đỡ khó thở hơn sau hỗ trợ oxy."},
        headers=auth("doctor"),
    )

    assert response.status_code == 200
    body = response.json()
    assert body["is_ready_for_inference"] is True
    assert len(body["vital_signs"]) == 2
    assert body["vital_signs"][0]["spo2"] == 91
    assert body["vital_signs"][1]["spo2"] == 94
    assert body["vital_signs"][1]["heart_rate"] == 115
    assert body["symptom_text"].startswith("Bệnh nhân đỡ")

    fetched = client.get(f"/api/v1/encounters/{encounter_id}", headers=auth("doctor"))
    assert fetched.json()["symptom_text"].startswith("Bệnh nhân đỡ")

    with session_factory() as db:
        audit_count = db.scalar(
            select(func.count()).select_from(AuditLog).where(
                AuditLog.entity_id == UUID(encounter_id)
            )
        )
        assert audit_count == 2


def test_get_returns_404_for_unknown_encounter(client: TestClient) -> None:
    response = client.get(f"/api/v1/encounters/{uuid4()}", headers=auth("doctor"))
    assert response.status_code == 404


def test_create_requires_nurse_or_admin_role(client: TestClient) -> None:
    forbidden = client.post(
        "/api/v1/encounters", json=encounter_payload(), headers=auth("doctor")
    )
    unauthenticated = client.post("/api/v1/encounters", json=encounter_payload())

    assert forbidden.status_code == 403
    assert unauthenticated.status_code == 401

    admin_payload = encounter_payload("MRN-ADMIN")
    allowed = client.post(
        "/api/v1/encounters", json=admin_payload, headers=auth("admin")
    )
    assert allowed.status_code == 201


def test_rejects_tampered_access_token(client: TestClient) -> None:
    token = create_access_token(NURSE_ID, "Nurse")
    header, payload, signature = token.split(".")
    changed_signature = f"{'A' if signature[0] != 'A' else 'B'}{signature[1:]}"
    tampered = f"{header}.{payload}.{changed_signature}"
    response = client.post(
        "/api/v1/encounters",
        json=encounter_payload(),
        headers={"Authorization": f"Bearer {tampered}"},
    )
    assert response.status_code == 401


def test_rejects_invalid_clinical_data(client: TestClient) -> None:
    payload = encounter_payload()
    payload["vital_signs"]["spo2"] = 40
    response = client.post("/api/v1/encounters", json=payload, headers=auth())
    assert response.status_code == 422


def test_completed_status_requires_disposition_workflow(client: TestClient) -> None:
    created = client.post("/api/v1/encounters", json=encounter_payload(), headers=auth())
    response = client.patch(
        f"/api/v1/encounters/{created.json()['id']}",
        json={"status": "completed"},
        headers=auth(),
    )
    assert response.status_code == 422


def test_put_updates_comorbidities_without_losing_encounter_data(client: TestClient) -> None:
    created = client.post("/api/v1/encounters", json=encounter_payload(), headers=auth())
    response = client.put(
        f"/api/v1/encounters/{created.json()['id']}",
        json={"chronic_comorbidities": "Tăng huyết áp, COPD, đái tháo đường"},
        headers=auth(),
    )

    assert response.status_code == 200
    assert "đái tháo đường" in response.json()["patient"]["chronic_comorbidities"]
    assert response.json()["chief_complaint"] == "Đau ngực và khó thở"
    assert len(response.json()["vital_signs"]) == 1
