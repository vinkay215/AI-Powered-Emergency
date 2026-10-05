from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api.dependencies import get_current_user, get_repository
from app.main import app
from app.schemas.emergency import (
    AuthenticatedUser,
    EmergencyReceptionPatient,
)


def test_identified_patient_requires_name_and_date_of_birth() -> None:
    with pytest.raises(ValidationError):
        EmergencyReceptionPatient(is_unknown_identity=False)


def test_unknown_patient_accepts_estimated_age_without_demographics() -> None:
    patient = EmergencyReceptionPatient(is_unknown_identity=True, estimated_age=45)
    assert patient.full_name is None
    assert patient.estimated_age == 45


def test_reception_rejects_future_date_of_birth() -> None:
    with pytest.raises(ValidationError, match="Ngày sinh không thể ở trong tương lai"):
        EmergencyReceptionPatient(
            full_name="Nguyễn Văn An",
            date_of_birth=date.today() + timedelta(days=1),
        )


class ReceptionRepository:
    def __init__(self) -> None:
        self.actor_id = None
        self.payload = None

    def create_emergency_reception(self, payload, actor_id):
        self.payload = payload
        self.actor_id = actor_id
        now = datetime.now(timezone.utc)
        patient_id = uuid4()
        return {
            "patient": SimpleNamespace(
                patient_id=patient_id,
                patient_code="PAT-2026-000001",
                full_name="CHƯA XÁC ĐỊNH 000001",
                date_of_birth=None,
                biological_sex="unknown",
                phone=None,
                address=None,
                is_deidentified=False,
                is_unknown_identity=True,
                created_at=now,
            ),
            "encounter": SimpleNamespace(
                visit_id=uuid4(),
                visit_code="ED-20261004-000001",
                patient_id=patient_id,
                arrived_at=now,
                arrival_method="ambulance_115",
                status="waiting_triage",
                created_by=actor_id,
                received_by=actor_id,
                encounter_type="EMERGENCY",
                chief_complaint="Bất tỉnh",
                department_code="EMERGENCY",
                transfer_from_facility=None,
                transfer_from_department=None,
                departed_at=None,
                disposition=None,
                created_at=now,
                updated_at=now,
            ),
            "reused_existing_patient": False,
        }


def test_reception_endpoint_uses_authenticated_actor() -> None:
    actor_id = uuid4()
    repository = ReceptionRepository()
    app.dependency_overrides[get_repository] = lambda: repository
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=actor_id,
        username="nurse@local",
        display_name="Điều dưỡng",
        role="nurse",
    )
    client = TestClient(app)
    try:
        response = client.post(
            "/api/v1/emergency-receptions",
            json={
                "patient": {
                    "is_unknown_identity": True,
                    "estimated_age": 45,
                    "biological_sex": "unknown",
                },
                "encounter": {
                    "arrived_at": datetime.now(timezone.utc).isoformat(),
                    "arrival_method": "ambulance_115",
                    "chief_complaint": "Bất tỉnh",
                },
            },
        )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 201
    assert repository.actor_id == actor_id
    assert repository.payload.patient.is_unknown_identity is True
    assert response.json()["encounter"]["status"] == "waiting_triage"
