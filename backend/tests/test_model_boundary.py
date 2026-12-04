import time
import pytest
from fastapi import HTTPException
from app.core.config import settings
from app.services.triage import bounded_prediction
from app.services.ai_service import ESIModelService, FEATURES


def test_slow_inference_deadline(monkeypatch):
    class SlowAdapter:
        def predict(self, snapshot):
            time.sleep(0.1)
            raise RuntimeError("deliberate dependency failure")

    monkeypatch.setattr(settings, "inference_timeout_seconds", 0.01)
    start = time.monotonic()
    with pytest.raises(HTTPException) as result:
        bounded_prediction(SlowAdapter(), {})
    assert result.value.status_code == 504
    assert time.monotonic() - start < 0.08
    time.sleep(0.12)


def test_invalid_model_probabilities_rejected():
    with pytest.raises(ValueError):
        ESIModelService._validate([0.1, 0.2, float("nan"), 0.4, 0.1])


def test_ai_health_reports_timeout_and_recovers():
    adapter = ESIModelService()
    adapter.model = object()
    adapter.error = None
    adapter.last_error = None

    adapter.mark_error("AI_TIMEOUT")
    assert adapter.health()["status"] == "degraded"
    assert adapter.health()["load_error"] == "AI_TIMEOUT"

    adapter.mark_healthy()
    assert adapter.health()["status"] == "ok"
    assert adapter.health()["load_error"] is None


def test_model_inputs_only_pretriage():
    assert set(FEATURES) == {
        "temperature_c",
        "heart_rate_bpm",
        "respiratory_rate_bpm",
        "spo2_percent",
        "systolic_bp_mmhg",
        "diastolic_bp_mmhg",
        "pain_score",
        "chief_complaint",
    }
    assert "disposition" not in FEATURES


@pytest.mark.parametrize("complaint", [None, "", "   "])
def test_missing_complaint_uses_empty_text_without_breaking_inference(local_model, complaint):
    # Other API tests intentionally degrade the shared service. Keep this
    # boundary test independent of their model-selection/error state.
    adapter = ESIModelService()
    adapter.load()
    assert adapter.model is not None, adapter.health()
    snapshot = {
        "temperature_c": 37.2,
        "heart_rate_bpm": 88,
        "respiratory_rate_bpm": 19,
        "spo2_percent": 97,
        "systolic_bp_mmhg": 122,
        "diastolic_bp_mmhg": 78,
        "pain_score": 3,
        "chief_complaint": complaint,
    }
    result = adapter.predict(snapshot)
    repeated = adapter.predict(snapshot)
    assert 1 <= result["predicted_esi"] <= 5
    assert len(result["class_probabilities"]) == 5
    assert repeated["class_probabilities"] == result["class_probabilities"]
