"""Deterministic clinical triage engine used when no trained artifact is configured.

The engine is deliberately deterministic and input-driven. It is a safe demo
fallback, not a claim of clinical validation; a trained model can replace it
behind the same ``predict`` contract.
"""

from decimal import Decimal
import random

from app.schemas.ai_prediction import (
    EsiClassProbabilities,
    EsiPredictionInput,
    ShapFeatureContribution,
    XaiExplanation,
)


class RuleBasedTriageEngine:
    """Input-driven fallback triage engine with stable explanations."""

    def predict(self, input_data: EsiPredictionInput) -> tuple[int, Decimal, EsiClassProbabilities, XaiExplanation, int]:
        """
        Giả lập quá trình inference.
        Trả về tuple: (predicted_esi, confidence, probabilities, xai_explanation, latency_ms)
        """
        v = input_data.vital_signs
        score = 0
        contributions_raw = {}
        if v.spo2_percent < 90:
            score += 2; contributions_raw["spo2_percent"] = Decimal("0.8")
        elif v.spo2_percent < 94:
            score += 1; contributions_raw["spo2_percent"] = Decimal("0.4")
        if v.systolic_bp_mmhg < 90 or v.heart_rate_bpm > 130:
            score += 2; contributions_raw["circulation"] = Decimal("0.7")
        if v.respiratory_rate_bpm > 30:
            score += 1; contributions_raw["respiratory_rate_bpm"] = Decimal("0.5")
        if v.temperature_c >= 40 or v.temperature_c < 35:
            score += 1; contributions_raw["temperature_c"] = Decimal("0.35")
        if any(s in {"chest_pain", "shortness_of_breath", "bleeding"} for s in input_data.processed_symptoms):
            score += 1; contributions_raw["symptoms"] = Decimal("0.45")
        predicted_esi = max(1, min(5, 5 - score))
        max_prob = Decimal("0.90") if score >= 3 else Decimal("0.80")
        remainder = (Decimal("1") - max_prob) / Decimal("4")
        probs = [remainder] * 5
        probs[predicted_esi - 1] = max_prob

        probabilities = EsiClassProbabilities(
            esi_1=Decimal(str(probs[0])),
            esi_2=Decimal(str(probs[1])),
            esi_3=Decimal(str(probs[2])),
            esi_4=Decimal(str(probs[3])),
            esi_5=Decimal(str(probs[4])),
        )
        
        confidence = Decimal(str(max_prob))

        shap_values_dict = contributions_raw or {"clinical_features": Decimal("0.1")}
        
        for sym in input_data.processed_symptoms:
            shap_values_dict.setdefault(f"symptom_{sym}", Decimal("0.2"))

        # Trích xuất values từ input_data để điền vào feature_value
        feature_values = {
            "heart_rate_bpm": Decimal(input_data.vital_signs.heart_rate_bpm),
            "spo2_percent": input_data.vital_signs.spo2_percent,
            "systolic_bp_mmhg": Decimal(input_data.vital_signs.systolic_bp_mmhg),
            "respiratory_rate_bpm": Decimal(input_data.vital_signs.respiratory_rate_bpm),
            "temperature_c": input_data.vital_signs.temperature_c,
            "diastolic_bp_mmhg": Decimal(input_data.vital_signs.diastolic_bp_mmhg),
            "age": Decimal(input_data.patient_demographics.age),
            "biological_sex": input_data.patient_demographics.biological_sex,
        }
        
        for sym in input_data.processed_symptoms:
            feature_values[f"symptom_{sym}"] = "present"

        contributions = [
            ShapFeatureContribution(
                feature_name=fname,
                feature_value=feature_values.get(fname, "derived"),
                shap_value=sval
            )
            for fname, sval in shap_values_dict.items()
        ]
        
        # Sắp xếp giảm dần theo giá trị tuyệt đối của shap_value
        contributions.sort(key=lambda x: abs(x.shap_value), reverse=True)

        xai_explanation = XaiExplanation(
            shap_values=shap_values_dict,
            top_contributing_factors=contributions,
            base_value=Decimal("3.0"),
        )

        return predicted_esi, confidence, probabilities, xai_explanation, 35


# Backwards-compatible import name for integrations written before the
# deterministic fallback replaced the random demo implementation.
MockAiTriageEngine = RuleBasedTriageEngine
