import pytest
from pydantic import ValidationError

from app.schemas.encounter import VitalSignsCreate


VALID_VITALS = {
    "heart_rate": 75,
    "systolic_bp": 120,
    "diastolic_bp": 80,
    "respiratory_rate": 18,
    "spo2": 98,
    "temperature": 37.0,
    "pain_scale": 2,
}


def test_accepts_complete_valid_vital_signs() -> None:
    vital_signs = VitalSignsCreate(**VALID_VITALS)
    assert vital_signs.spo2 == 98


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("heart_rate", 29),
        ("heart_rate", 221),
        ("systolic_bp", 49),
        ("systolic_bp", 251),
        ("diastolic_bp", 29),
        ("diastolic_bp", 151),
        ("respiratory_rate", 7),
        ("respiratory_rate", 61),
        ("spo2", 49),
        ("spo2", 101),
        ("temperature", 31.9),
        ("temperature", 43.1),
        ("pain_scale", -1),
        ("pain_scale", 11),
        ("pain_scale", 2.5),
    ],
)
def test_rejects_values_outside_clinical_range(field: str, value: float) -> None:
    payload = {**VALID_VITALS, field: value}
    with pytest.raises(ValidationError):
        VitalSignsCreate(**payload)


def test_rejects_diastolic_pressure_not_below_systolic() -> None:
    with pytest.raises(ValidationError, match="tâm trương phải nhỏ hơn"):
        VitalSignsCreate(**{**VALID_VITALS, "diastolic_bp": 120})


def test_requires_all_seven_vital_signs() -> None:
    payload = {key: value for key, value in VALID_VITALS.items() if key != "spo2"}
    with pytest.raises(ValidationError):
        VitalSignsCreate(**payload)
