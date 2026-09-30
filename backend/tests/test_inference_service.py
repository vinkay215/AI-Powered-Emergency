"""Unit tests for the rule-based ESI inference service."""

from decimal import Decimal

import pytest

from app.services.inference_service import run_inference

NORMAL_VITALS = {
    "temperature_c": 37.0,
    "heart_rate_bpm": 78,
    "respiratory_rate_bpm": 16,
    "spo2_percent": 98.0,
    "systolic_bp_mmhg": 122,
    "diastolic_bp_mmhg": 78,
}


def _run(complaint="", vitals=NORMAL_VITALS, pain=None, consciousness=None):
    return run_inference(
        chief_complaint=complaint,
        vital_signs=vitals,
        pain_score=pain,
        consciousness_level=consciousness,
    )


class TestEsiLevels:
    def test_immediate_complaint_forces_esi_1(self):
        result = _run("bệnh nhân ngưng tim ngoại viện")
        assert result.predicted_esi == 1
        assert result.confidence == Decimal("0.97")
        assert result.class_probabilities["1"] == pytest.approx(0.97)

    def test_unstable_vitals_force_esi_1(self):
        result = _run(
            vitals={
                "temperature_c": 36.5,
                "heart_rate_bpm": 38,
                "respiratory_rate_bpm": 6,
                "spo2_percent": 82.0,
                "systolic_bp_mmhg": 65,
                "diastolic_bp_mmhg": 40,
            }
        )
        assert result.predicted_esi == 1

    def test_high_risk_complaint_is_esi_2(self):
        result = _run("đau ngực khi gắng sức")
        assert result.predicted_esi == 2

    def test_chest_pain_with_tachycardia_escalates_to_esi_1(self):
        result = _run(
            "đau ngực dữ dội kèm khó thở",
            vitals={**NORMAL_VITALS, "heart_rate_bpm": 128, "spo2_percent": 93.0},
        )
        assert result.predicted_esi == 1

    def test_normal_vitals_without_complaint_default_to_esi_3(self):
        result = _run()
        assert result.predicted_esi == 3
        assert 0.0 < result.confidence < Decimal("0.99")

    def test_moderate_complaint_is_esi_3(self):
        result = _run("đau bụng quanh rốn", pain=2)
        assert result.predicted_esi == 3

    def test_mild_complaint_is_esi_4(self):
        result = _run("sổ mũi, ho nhẹ")
        assert result.predicted_esi == 4

    def test_mild_complaint_without_pain_is_esi_5(self):
        result = _run("đau họng nhẹ", pain=0)
        assert result.predicted_esi == 5

    def test_unresponsive_consciousness_is_esi_1(self):
        result = _run(consciousness="unresponsive")
        assert result.predicted_esi == 1


class TestNegation:
    def test_negated_term_does_not_fire(self):
        result = _run("không đau ngực, chỉ ho nhẹ", pain=0)
        assert result.predicted_esi == 5

    def test_negated_english_term_does_not_fire(self):
        result = _run("no chest pain, mild cough", pain=0)
        assert result.predicted_esi == 5


class TestExplainability:
    def test_waterfall_impacts_sum_to_total(self):
        result = _run(
            "đau ngực",
            vitals={**NORMAL_VITALS, "heart_rate_bpm": 125, "spo2_percent": 94.0},
            pain=6,
        )
        features = result.xai_explanation["features"]
        assert features, "at least one feature must be explained"
        impact_sum = round(sum(item["impact"] for item in features), 6)
        assert impact_sum == result.xai_explanation["total"]
        assert result.xai_explanation["base_value"] == 0.0
        assert result.xai_explanation["predicted_esi"] == result.predicted_esi

    def test_probabilities_are_normalized(self):
        result = _run("đau bụng", pain=5)
        total = sum(result.class_probabilities.values())
        assert total == pytest.approx(1.0, abs=0.01)
        predicted = result.class_probabilities[str(result.predicted_esi)]
        assert predicted == pytest.approx(float(result.confidence))

    def test_snapshot_records_inputs(self):
        result = _run("đau đầu", pain=6, consciousness="alert")
        snapshot = result.input_snapshot
        assert snapshot["chief_complaint"] == "đau đầu"
        assert snapshot["pain_score"] == 6
        assert snapshot["consciousness_level"] == "alert"
        assert snapshot["vitals"]["heart_rate_bpm"] == 78
