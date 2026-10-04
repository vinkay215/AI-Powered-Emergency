"""Regression tests for the operational patient-intake API surface."""

from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

from fastapi.testclient import TestClient

from app.api.dependencies import get_repository
from app.main import app


class CaptureRepository:
    def __init__(self) -> None:
        self.patient = None
        self.visit = None
        self.assessment = None

    def create_patient(self, payload):
        self.patient = SimpleNamespace(
            patient_id=uuid4(),
            created_at=datetime.now(timezone.utc),
            **payload.model_dump(exclude={"emergency_contacts"}),
        )
        return self.patient

    def create_visit(self, payload):
        now = datetime.now(timezone.utc)
        self.visit = SimpleNamespace(
            visit_id=uuid4(),
            departed_at=None,
            disposition=None,
            created_at=now,
            updated_at=now,
            **payload.model_dump(),
        )
        return self.visit

    def create_assessment(self, visit_id, payload):
        now = datetime.now(timezone.utc)
        self.assessment = SimpleNamespace(
            assessment_id=uuid4(),
            visit_id=visit_id,
            assessment_number=1,
            created_at=now,
            ready_for_inference=payload.is_ready_for_inference,
            **payload.model_dump(
                exclude={"vital_signs", "assessment_number", "ready_for_inference"}
            ),
        )
        return self.assessment


def test_patient_visit_assessment_route_derives_inference_readiness() -> None:
    from app.api.dependencies import get_current_user
    from app.schemas.emergency import AuthenticatedUser
    repository = CaptureRepository()
    app.dependency_overrides[get_repository] = lambda: repository
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=uuid4(), username="test@local", display_name="Test", role="nurse"
    )
    client = TestClient(app)
    now = datetime.now(timezone.utc).isoformat()

    patient = client.post("/api/v1/patients", json={"patient_code": "TEST-PATIENT-READY"})
    assert patient.status_code == 201
    visit = client.post(
        "/api/v1/visits",
        json={
            "visit_code": "TEST-VISIT-READY",
            "patient_id": patient.json()["patient_id"],
            "arrived_at": now,
        },
    )
    assert visit.status_code == 201

    response = client.post(
        f"/api/v1/visits/{visit.json()['visit_id']}/triage-assessments",
        json={
            "assessed_at": now,
            "chief_complaint": "Chest pain",
            "recorded_by": str(uuid4()),
            "ready_for_inference": False,
            "vital_signs": [
                {
                    "measured_at": now,
                    "temperature_c": 37.0,
                    "heart_rate_bpm": 90,
                    "respiratory_rate_bpm": 18,
                    "spo2_percent": 98,
                    "systolic_bp_mmhg": 120,
                    "diastolic_bp_mmhg": 80,
                }
            ],
        },
    )

    assert response.status_code == 201
    assert response.json()["ready_for_inference"] is True
