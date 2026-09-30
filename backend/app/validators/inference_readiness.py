"""Inference-readiness validation for triage assessments.

The client may submit a readiness flag for backward compatibility, but the
backend is the source of truth. Readiness is derived from the assessment data
that will be used for AI inference.
"""

from dataclasses import dataclass

from app.schemas.emergency import TriageAssessmentCreate, VitalSignCreate


REQUIRED_VITAL_FIELDS = (
    "temperature_c",
    "heart_rate_bpm",
    "respiratory_rate_bpm",
    "spo2_percent",
    "systolic_bp_mmhg",
    "diastolic_bp_mmhg",
)


@dataclass(frozen=True)
class InferenceReadiness:
    ready: bool
    reasons: tuple[str, ...] = ()


def _latest_vital_sign(vitals: list[VitalSignCreate]) -> VitalSignCreate | None:
    if not vitals:
        return None
    return max(vitals, key=lambda vital: vital.measured_at)


def evaluate_inference_readiness(
    assessment: TriageAssessmentCreate,
) -> InferenceReadiness:
    """Return whether an assessment contains safe, complete inference input."""

    reasons: list[str] = []

    if not assessment.chief_complaint.strip():
        reasons.append("chief_complaint_missing")

    latest_vitals = _latest_vital_sign(assessment.vital_signs)
    if latest_vitals is None:
        reasons.append("vital_signs_missing")
        return InferenceReadiness(ready=False, reasons=tuple(reasons))

    if latest_vitals.validation_status in {"invalid", "incomplete"}:
        reasons.append(f"vital_signs_{latest_vitals.validation_status}")

    for field_name in REQUIRED_VITAL_FIELDS:
        if getattr(latest_vitals, field_name) is None:
            reasons.append(f"{field_name}_missing")

    # Pydantic validates numeric ranges and the systolic/diastolic
    # relationship before this function is called. The explicit readiness
    # check above handles records that are marked invalid/incomplete by a
    # clinician, device, or integration.
    return InferenceReadiness(
        ready=not reasons,
        reasons=tuple(reasons),
    )
