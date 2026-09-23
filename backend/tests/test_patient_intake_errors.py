import pytest
from fastapi.testclient import TestClient
from uuid import uuid4
from datetime import datetime, date, timedelta, timezone
from app.main import app
from app.api.dependencies import get_repository
from app.repositories.emergency import ConflictError
from app.schemas.emergency import PatientCreate, EdVisitCreate
from pydantic import ValidationError

USER_ID = uuid4()
FAKE_PATIENT_ID = uuid4()

class FakeEmergencyRepository:
    def create_patient(self, payload: PatientCreate):
        if payload.patient_code == "EXISTING_CODE":
            raise ConflictError("Mã bệnh nhân/CCCD 'EXISTING_CODE' đã tồn tại trong hệ thống")
        return {
            "patient_id": FAKE_PATIENT_ID,
            "patient_code": payload.patient_code,
            "date_of_birth": payload.date_of_birth,
            "biological_sex": payload.biological_sex,
            "phone": payload.phone,
            "address": payload.address,
            "is_deidentified": payload.is_deidentified,
            "created_at": datetime.now(timezone.utc)
        }

    def create_visit(self, payload: EdVisitCreate):
        if payload.visit_code == "EXISTING_VISIT":
            raise ConflictError("Mã hồ sơ 'EXISTING_VISIT' đã tồn tại trong hệ thống")
        return {
            "visit_id": uuid4(),
            "visit_code": payload.visit_code,
            "patient_id": payload.patient_id,
            "arrived_at": payload.arrived_at,
            "arrival_method": payload.arrival_method,
            "status": payload.status,
            "created_by": payload.created_by,
            "departed_at": None,
            "disposition": None,
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc)
        }
        
    def authenticate(self, *args, **kwargs):
        pass

@pytest.fixture()
def api_client():
    repository = FakeEmergencyRepository()
    app.dependency_overrides[get_repository] = lambda: repository
    
    # We must mock get_current_user since these are protected endpoints
    # But wait, we can just override get_current_user directly:
    from app.api.dependencies import get_current_user
    from app.schemas.emergency import AuthenticatedUser
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=USER_ID, username="nurse@local", display_name="Nurse", role="nurse"
    )
    
    yield TestClient(app)
    app.dependency_overrides.clear()

def test_validation_error_future_dob(api_client):
    future_date = (date.today() + timedelta(days=1)).isoformat()
    response = api_client.post("/api/v1/patients", json={
        "patient_code": "NEW_CODE",
        "date_of_birth": future_date,
        "is_deidentified": False,
    })
    
    assert response.status_code == 422
    body = response.json()
    assert body["success"] is False
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert any("Ngày sinh không thể ở trong tương lai" in detail["message"] for detail in body["error"]["details"])

def test_validation_error_multiple_primary_contacts(api_client):
    response = api_client.post("/api/v1/patients", json={
        "patient_code": "NEW_CODE",
        "emergency_contacts": [
            {"full_name": "Nguyễn Văn A", "phone": "0912345678", "is_primary": True},
            {"full_name": "Nguyễn Văn B", "phone": "0987654321", "is_primary": True}
        ]
    })
    
    assert response.status_code == 422
    body = response.json()
    assert body["success"] is False
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert any("Bệnh nhân chỉ có thể có tối đa một người liên hệ khẩn cấp chính" in detail["message"] for detail in body["error"]["details"])

def test_conflict_error_duplicate_patient_code(api_client):
    response = api_client.post("/api/v1/patients", json={
        "patient_code": "EXISTING_CODE",
        "is_deidentified": False,
    })
    
    assert response.status_code == 409
    body = response.json()
    assert body["success"] is False
    assert body["error"]["code"] == "CONFLICT"
    assert "tồn tại trong hệ thống" in body["error"]["message"]

def test_conflict_error_duplicate_visit_code(api_client):
    response = api_client.post("/api/v1/visits", json={
        "visit_code": "EXISTING_VISIT",
        "patient_id": str(FAKE_PATIENT_ID),
        "arrived_at": datetime.now(timezone.utc).isoformat()
    })
    
    assert response.status_code == 409
    body = response.json()
    assert body["success"] is False
    assert body["error"]["code"] == "CONFLICT"
    assert "tồn tại trong hệ thống" in body["error"]["message"]

def test_success_patient_creation(api_client):
    response = api_client.post("/api/v1/patients", json={
        "patient_code": "NEW_CODE",
        "date_of_birth": "1990-01-01",
        "is_deidentified": False,
    })
    
    assert response.status_code == 201
    body = response.json()
    assert body["patient_code"] == "NEW_CODE"
