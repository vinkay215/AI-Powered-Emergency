from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

from fastapi.testclient import TestClient

from app.api.dependencies import get_repository
from app.main import app


class FakeEmergencyRepository:
    def __init__(self):
        self.patient = None
        self.visit = None
        self.assessment = None
        self.vital_signs = []

    def create_patient(self, payload):
        self.patient = SimpleNamespace(
            patient_id=uuid4(),
            created_at=datetime.now(timezone.utc),
            **payload.model_dump(exclude={"emergency_contacts"}),
        )
        return self.patient

    def create_visit(self, payload):
        assert self.patient is not None
        assert payload.patient_id == self.patient.patient_id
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
        assert self.visit is not None
        assert visit_id == self.visit.visit_id
        self.vital_signs = payload.vital_signs
        self.assessment = SimpleNamespace(
            assessment_id=uuid4(),
            visit_id=visit_id,
            assessment_number=payload.assessment_number or 1,
            created_at=datetime.now(timezone.utc),
            **payload.model_dump(exclude={"vital_signs", "assessment_number"}),
        )
        return self.assessment


def test_create_patient_visit_and_triage_assessment_flow():
    from app.api.dependencies import get_current_user
    from app.schemas.emergency import AuthenticatedUser
    repository = FakeEmergencyRepository()
    app.dependency_overrides[get_repository] = lambda: repository
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=uuid4(), username="test@local", display_name="Test", role="nurse"
    )
    client = TestClient(app)
    now = datetime.now(timezone.utc).isoformat()
    recorder_id = str(uuid4())

    patient_response = client.post(
        "/api/v1/patients",
        json={
            "patient_code": "TEST-PATIENT-001",
            "date_of_birth": "1985-04-20",
            "biological_sex": "female",
            "phone": "0900000000",
            "emergency_contacts": [
                {
                    "full_name": "Emergency Contact",
                    "phone": "0911111111",
                    "relationship": "family",
                    "is_primary": True,
                }
            ],
        },
    )
    assert patient_response.status_code == 201
    patient_id = patient_response.json()["patient_id"]

    visit_response = client.post(
        "/api/v1/visits",
        json={
            "visit_code": "TEST-VISIT-001",
            "patient_id": patient_id,
            "arrived_at": now,
            "arrival_method": "walk_in",
        },
    )
    assert visit_response.status_code == 201
    visit_id = visit_response.json()["visit_id"]

    assessment_response = client.post(
        f"/api/v1/visits/{visit_id}/triage-assessments",
        json={
            "assessed_at": now,
            "chief_complaint": "Chest pain",
            "pain_score": 8,
            "consciousness_level": "alert",
            "initial_esi": 2,
            "ready_for_inference": True,
            "recorded_by": recorder_id,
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
                    "recorded_by": recorder_id,
                }
            ],
        },
    )
    assert assessment_response.status_code == 201
    assert assessment_response.json()["visit_id"] == visit_id
    assert assessment_response.json()["assessment_number"] == 1
    assert len(repository.vital_signs) == 1
    assert repository.vital_signs[0].heart_rate_bpm == 112
