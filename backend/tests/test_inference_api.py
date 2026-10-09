import pytest
from uuid import uuid4
from datetime import datetime, timezone
from fastapi.testclient import TestClient

from app.main import app
from app.api.dependencies import get_repository, get_current_user
from app.schemas.emergency import AuthenticatedUser
from app.repositories import (
    PredictionPreconditionError,
    ConflictError,
    NlpProcessingError,
    AiServiceError,
    AiTimeoutError,
)

class FakeEmergencyRepository:
    def __init__(self):
        self.scenario = "valid"
    
    def create_esi_prediction(self, assessment_id):
        if self.scenario == "valid":
            return {
                "prediction_id": uuid4(),
                "assessment_id": assessment_id,
                "model_version_id": uuid4(),
                "model_version": "rf-v1",
                "status": "succeeded",
                "predicted_esi": 2,
                "confidence": "0.85",
                "requested_at": datetime.now(timezone.utc),
                "completed_at": datetime.now(timezone.utc),
                "predicted_at": datetime.now(timezone.utc),
                "input_snapshot": {
                    "assessment_id": str(assessment_id),
                    "chief_complaint": "chest pain",
                    "processed_symptoms": ["chest_pain"],
                    "patient_demographics": {"age": 45, "biological_sex": "male"},
                    "vital_signs": {
                        "temperature_c": 37.0,
                        "heart_rate_bpm": 80,
                        "respiratory_rate_bpm": 18,
                        "spo2_percent": 98,
                        "systolic_bp_mmhg": 120,
                        "diastolic_bp_mmhg": 80
                    }
                },
                "class_probabilities": {"esi_1": "0.05", "esi_2": "0.85", "esi_3": "0.05", "esi_4": "0.05", "esi_5": "0"},
                "xai_explanation": {"base_value": "3.0", "shap_values": {"feature": 0.1}, "top_contributing_factors": []},
                "latency_ms": 100
            }
        elif self.scenario == "missing_vitals":
            raise PredictionPreconditionError("ASSESSMENT_NOT_READY", "Dữ liệu sinh hiệu chưa đầy đủ")
        elif self.scenario == "empty_symptom":
            return {
                "prediction_id": uuid4(),
                "assessment_id": assessment_id,
                "model_version_id": uuid4(),
                "model_version": "rf-v1",
                "predicted_esi": 3,
                "confidence": "0.60",
                "predicted_at": datetime.now(timezone.utc),
                "input_snapshot": {
                    "assessment_id": str(assessment_id),
                    "chief_complaint": "chest pain",
                    "processed_symptoms": [],
                    "patient_demographics": {"age": 45, "biological_sex": "male"},
                    "vital_signs": {
                        "temperature_c": 37.0,
                        "heart_rate_bpm": 80,
                        "respiratory_rate_bpm": 18,
                        "spo2_percent": 98,
                        "systolic_bp_mmhg": 120,
                        "diastolic_bp_mmhg": 80
                    }
                },
                "class_probabilities": {"esi_1": "0.05", "esi_2": "0.1", "esi_3": "0.60", "esi_4": "0.2", "esi_5": "0.05"},
                "xai_explanation": {"base_value": "3.0", "shap_values": {}, "top_contributing_factors": []},
                "latency_ms": 100
            }
        elif self.scenario == "model_load_error":
            raise PredictionPreconditionError("NO_ACTIVE_MODEL", "Không có model AI nào ở trạng thái active")
        elif self.scenario == "prediction_error":
            raise AiServiceError("Mô hình AI gặp lỗi khi dự đoán: Runtime exception")
        elif self.scenario == "rerun_inference":
            raise ConflictError("Assessment này đã có kết quả dự đoán AI", code="PREDICTION_ALREADY_EXISTS")
        elif self.scenario == "nlp_error":
            raise NlpProcessingError("Quá trình trích xuất triệu chứng NLP thất bại")
        elif self.scenario == "timeout_error":
            raise AiTimeoutError("Mô hình AI phản hồi quá chậm (vượt quá 5 giây)")

@pytest.fixture
def fake_repo():
    repo = FakeEmergencyRepository()
    app.dependency_overrides[get_repository] = lambda: repo
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=uuid4(), username="test@local", display_name="Test", role="nurse"
    )
    yield repo
    app.dependency_overrides.clear()

@pytest.fixture
def client():
    return TestClient(app)

def test_inference_valid_data(client, fake_repo):
    fake_repo.scenario = "valid"
    response = client.post(f"/api/v1/triage-assessments/{uuid4()}/esi-prediction")
    assert response.status_code == 201
    data = response.json()
    assert data["predicted_esi"] == 2

def test_inference_missing_vitals(client, fake_repo):
    fake_repo.scenario = "missing_vitals"
    response = client.post(f"/api/v1/triage-assessments/{uuid4()}/esi-prediction")
    assert response.status_code == 422
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "ASSESSMENT_NOT_READY"

def test_inference_empty_symptom(client, fake_repo):
    fake_repo.scenario = "empty_symptom"
    response = client.post(f"/api/v1/triage-assessments/{uuid4()}/esi-prediction")
    assert response.status_code == 201
    data = response.json()
    assert len(data["input_snapshot"]["processed_symptoms"]) == 0

def test_inference_model_load_error(client, fake_repo):
    fake_repo.scenario = "model_load_error"
    response = client.post(f"/api/v1/triage-assessments/{uuid4()}/esi-prediction")
    assert response.status_code == 422
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "NO_ACTIVE_MODEL"

def test_inference_prediction_error(client, fake_repo):
    fake_repo.scenario = "prediction_error"
    response = client.post(f"/api/v1/triage-assessments/{uuid4()}/esi-prediction")
    assert response.status_code == 503
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "AI_SERVICE_FAILED"

def test_inference_rerun(client, fake_repo):
    fake_repo.scenario = "rerun_inference"
    response = client.post(f"/api/v1/triage-assessments/{uuid4()}/esi-prediction")
    assert response.status_code == 409
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "PREDICTION_ALREADY_EXISTS"

def test_inference_nlp_error(client, fake_repo):
    fake_repo.scenario = "nlp_error"
    response = client.post(f"/api/v1/triage-assessments/{uuid4()}/esi-prediction")
    assert response.status_code == 422
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "NLP_PROCESSING_FAILED"

def test_inference_timeout_error(client, fake_repo):
    fake_repo.scenario = "timeout_error"
    response = client.post(f"/api/v1/triage-assessments/{uuid4()}/esi-prediction")
    assert response.status_code == 504
    data = response.json()
    assert data["success"] is False
    assert data["error"]["code"] == "TIMEOUT"
