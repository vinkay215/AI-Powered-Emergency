from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

from app.schemas.emergency import TriageAssessmentCreate, VitalSignCreate
from app.validators.inference_readiness import evaluate_inference_readiness


NOW = datetime.now(timezone.utc)


def make_vitals(
    *,
    measured_at: datetime = NOW,
    validation_status: str = "valid",
    spo2_percent: Decimal | None = Decimal("98"),
) -> VitalSignCreate:
    return VitalSignCreate(
        measured_at=measured_at,
        temperature_c=Decimal("37.0"),
        heart_rate_bpm=82,
        respiratory_rate_bpm=18,
        spo2_percent=spo2_percent,
        systolic_bp_mmhg=120,
        diastolic_bp_mmhg=80,
        source="manual",
        validation_status=validation_status,
        recorded_by=uuid4(),
    )


def make_assessment(
    *,
    chief_complaint: str = "Chest pain",
    vitals: list[VitalSignCreate] | None = None,
    client_ready: bool = False,
) -> TriageAssessmentCreate:
    return TriageAssessmentCreate(
        assessed_at=NOW,
        chief_complaint=chief_complaint,
        pain_score=Decimal("5"),
        consciousness_level="alert",
        ready_for_inference=client_ready,
        recorded_by=uuid4(),
        vital_signs=vitals if vitals is not None else [make_vitals()],
    )


def test_complete_assessment_is_ready() -> None:
    result = evaluate_inference_readiness(make_assessment())

    assert result.ready is True
    assert result.reasons == ()


def test_client_ready_flag_does_not_override_missing_vitals() -> None:
    assessment = make_assessment(vitals=[], client_ready=True)

    result = evaluate_inference_readiness(assessment)

    assert result.ready is False
    assert "vital_signs_missing" in result.reasons


def test_latest_incomplete_vital_snapshot_is_not_ready() -> None:
    assessment = make_assessment(
        vitals=[
            make_vitals(measured_at=NOW - timedelta(minutes=5)),
            make_vitals(
                measured_at=NOW,
                validation_status="incomplete",
                spo2_percent=None,
            ),
        ]
    )

    result = evaluate_inference_readiness(assessment)

    assert result.ready is False
    assert "vital_signs_incomplete" in result.reasons
    assert "spo2_percent_missing" in result.reasons


def test_invalid_vital_snapshot_is_not_ready() -> None:
    assessment = make_assessment(
        vitals=[make_vitals(validation_status="invalid")]
    )

    result = evaluate_inference_readiness(assessment)

    assert result.ready is False
    assert result.reasons == ("vital_signs_invalid",)


def test_latest_valid_snapshot_can_restore_readiness() -> None:
    assessment = make_assessment(
        vitals=[
            make_vitals(
                measured_at=NOW - timedelta(minutes=5),
                validation_status="invalid",
            ),
            make_vitals(measured_at=NOW),
        ]
    )

    result = evaluate_inference_readiness(assessment)

    assert result.ready is True


def test_blank_chief_complaint_is_not_ready() -> None:
    assessment = make_assessment(chief_complaint="   ")

    result = evaluate_inference_readiness(assessment)

    assert result.ready is False
    assert "chief_complaint_missing" in result.reasons
