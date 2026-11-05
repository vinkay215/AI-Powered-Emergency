import pytest
from pydantic import ValidationError
from app.schemas.contracts import LoginRequest, UserCreate, ChangePasswordRequest, TriageCreate


def test_password_whitespace_preserved():
    secret = "  LegitimatePassword  "
    assert LoginRequest(username=" nurse@triageflow.local ", password=secret).password == secret
    assert (
        ChangePasswordRequest(
            current_password=secret, new_password="StrongNew123!", confirm_password="StrongNew123!"
        ).current_password
        == secret
    )
    with pytest.raises(ValidationError):
        UserCreate(email="new@triageflow.local", full_name="Staff", role="nurse", password=secret)


def test_missing_observation_does_not_mean_alert():
    assessment = TriageCreate(chief_complaint="Observed complaint", vital_signs=[{}])
    assert assessment.consciousness_level == "unknown"
