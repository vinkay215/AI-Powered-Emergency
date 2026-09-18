from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.schemas.emergency import AiPredictionCreate, TriageAssessmentCreate, VitalSignCreate
from app.models import TriageAssessment
from app.repositories.emergency import EmergencyRepository, InvalidStateError


NOW = datetime(2026, 9, 18, tzinfo=timezone.utc)


def complete_vitals(**overrides: object) -> VitalSignCreate:
    values: dict[str, object] = {
        "measured_at": NOW,
        "temperature_c": 37.2,
        "heart_rate_bpm": 88,
        "respiratory_rate_bpm": 18,
        "spo2_percent": 98,
        "systolic_bp_mmhg": 120,
        "diastolic_bp_mmhg": 80,
        "source": "manual",
    }
    values.update(overrides)
    return VitalSignCreate(**values)


def assessment(vitals: list[VitalSignCreate], *, client_hint: bool = False) -> TriageAssessmentCreate:
    return TriageAssessmentCreate(
        assessed_at=NOW,
        chief_complaint="Chest pain",
        recorded_by=uuid4(),
        ready_for_inference=client_hint,
        vital_signs=vitals,
    )


def test_complete_valid_vital_snapshot_is_ready_for_inference() -> None:
    assert complete_vitals().is_complete_for_inference is True
    assert assessment([complete_vitals()]).is_ready_for_inference is True


def test_client_cannot_make_partial_snapshot_ready_for_inference() -> None:
    partial = complete_vitals(spo2_percent=None)
    assert partial.is_complete_for_inference is False
    assert assessment([partial], client_hint=True).is_ready_for_inference is False


def test_invalid_snapshot_is_not_ready_for_inference() -> None:
    invalid = complete_vitals(validation_status="invalid")
    assert invalid.is_complete_for_inference is False
    assert assessment([invalid]).is_ready_for_inference is False


def test_rejects_diastolic_pressure_greater_than_systolic() -> None:
    with pytest.raises(ValidationError, match="Systolic blood pressure"):
        complete_vitals(systolic_bp_mmhg=70, diastolic_bp_mmhg=80)


def test_ai_prediction_requires_an_input_snapshot() -> None:
    with pytest.raises(ValidationError, match="input snapshot"):
        AiPredictionCreate(
            model_version_id=uuid4(),
            predicted_esi=2,
            confidence=0.9,
            input_snapshot={},
        )


def test_repository_rejects_prediction_for_an_assessment_not_ready_for_inference() -> None:
    class InferenceGateDatabase:
        def get(self, model, _identifier):
            if model is TriageAssessment:
                return SimpleNamespace(ready_for_inference=False)
            raise AssertionError("The model version must not be queried before readiness")

    repository = EmergencyRepository(InferenceGateDatabase())
    payload = AiPredictionCreate(
        model_version_id=uuid4(),
        predicted_esi=2,
        confidence=0.9,
        input_snapshot={"heart_rate_bpm": 88},
    )

    with pytest.raises(InvalidStateError, match="complete, valid vital-sign"):
        repository.create_prediction(uuid4(), payload)
