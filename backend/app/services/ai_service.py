"""Mock AI Triage Engine service."""

import random
from datetime import datetime, timezone
from decimal import Decimal

from app.schemas.ai_prediction import (
    EsiClassProbabilities,
    EsiPredictionInput,
    ShapFeatureContribution,
    XaiExplanation,
)


class MockAiTriageEngine:
    """Mock service giả lập mô hình AI dự đoán ESI."""

    def predict(self, input_data: EsiPredictionInput) -> tuple[int, Decimal, EsiClassProbabilities, XaiExplanation, int]:
        """
        Giả lập quá trình inference.
        Trả về tuple: (predicted_esi, confidence, probabilities, xai_explanation, latency_ms)
        """
        # Giả lập latency
        latency_ms = random.randint(30, 150)

        # Giả lập prediction ngẫu nhiên
        predicted_esi = random.randint(1, 5)
        
        # Tạo xác suất hợp lệ (tổng = 1.0, max = predicted_esi's prob)
        base_probs = [0.05, 0.1, 0.15, 0.2, 0.5]
        random.shuffle(base_probs)
        # Gán xác suất cao nhất cho predicted_esi
        max_prob = max(base_probs)
        base_probs.remove(max_prob)
        
        probs = [0.0] * 5
        probs[predicted_esi - 1] = max_prob
        
        # Điền các xác suất còn lại
        idx = 0
        for i in range(5):
            if i != (predicted_esi - 1):
                probs[i] = base_probs[idx]
                idx += 1

        probabilities = EsiClassProbabilities(
            esi_1=Decimal(str(probs[0])),
            esi_2=Decimal(str(probs[1])),
            esi_3=Decimal(str(probs[2])),
            esi_4=Decimal(str(probs[3])),
            esi_5=Decimal(str(probs[4])),
        )
        
        confidence = Decimal(str(max_prob))

        # Giả lập SHAP values
        shap_values_dict = {
            "heart_rate_bpm": Decimal(str(round(random.uniform(-0.5, 0.5), 3))),
            "spo2_percent": Decimal(str(round(random.uniform(-0.5, 0.5), 3))),
            "systolic_bp_mmhg": Decimal(str(round(random.uniform(-0.5, 0.5), 3))),
            "respiratory_rate_bpm": Decimal(str(round(random.uniform(-0.5, 0.5), 3))),
            "temperature_c": Decimal(str(round(random.uniform(-0.5, 0.5), 3))),
            "diastolic_bp_mmhg": Decimal(str(round(random.uniform(-0.5, 0.5), 3))),
            "age": Decimal(str(round(random.uniform(-0.5, 0.5), 3))),
            "biological_sex": Decimal(str(round(random.uniform(-0.1, 0.1), 3))),
        }
        
        for sym in input_data.processed_symptoms:
            shap_values_dict[f"symptom_{sym}"] = Decimal(str(round(random.uniform(-0.4, 0.4), 3)))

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
                feature_value=feature_values[fname],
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

        return predicted_esi, confidence, probabilities, xai_explanation, latency_ms
