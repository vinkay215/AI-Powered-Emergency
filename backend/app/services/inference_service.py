"""Server-side ESI inference with a transparent, deterministic rule model.

The model is a rule ensemble over the latest vital signs, pain and
consciousness level, and the chief complaint. Every triggered rule
contributes a signed "urgency impact" (positive = more urgent). The sum of
impacts is the acuity score, which maps to the predicted ESI level; the
impacts themselves are returned as a SHAP-style waterfall explanation that
the frontend renders directly (base value 0, cumulative sum = total).

No ML runtime dependency is required: the rules are pure Python and fully
unit-tested. `settings.ai_model_path` remains the extension point for a
trained model artifact later.
"""

from dataclasses import dataclass
from decimal import Decimal
import logging
import math
import re
import time
from typing import Any

logger = logging.getLogger(__name__)

MODEL_NAME = "rule-based-esi-v1"

# A single term below makes the case ESI 1 regardless of other rules.
IMMEDIATE_TERMS: tuple[str, ...] = (
    "ngưng tim",
    "ngừng tim",
    "cardiac arrest",
    "ngưng thở",
    "ngừng thở",
    "không thở",
    "apnea",
    "mất ý thức",
    "bất tỉnh",
    "unconscious",
    "sốc phản vệ",
    "anaphylaxis",
    "co giật",
    "seizure",
    "đột quỵ",
    "stroke",
    "xuất huyết ồ ạt",
    "massive bleeding",
    "chấn thương nặng",
    "major trauma",
    "tự tử",
    "suicidal",
)

# High-risk symptoms that alone suggest ESI 2 (needs rapid intervention).
HIGH_RISK_TERMS: tuple[str, ...] = (
    "đau ngực",
    "chest pain",
    "khó thở",
    "shortness of breath",
    "dyspnea",
    "nói khó",
    "slurred speech",
    "liệt nửa người",
    "yếu nửa người",
    "hemiplegia",
    "đau đầu dữ dội",
    "worst headache",
    "đau bụng dữ dội",
    "severe abdominal pain",
    "nôn ra máu",
    "hematemesis",
    "ngộ độc",
    "poisoning",
    "gãy xương",
    "fracture",
    "bỏng",
    "burn",
    "đau dữ dội",
    "severe pain",
)

# Moderate symptoms suggesting ESI 3 (several resources needed).
MODERATE_TERMS: tuple[str, ...] = (
    "đau bụng",
    "abdominal pain",
    "nôn",
    "vomit",
    "sốt",
    "fever",
    "chóng mặt",
    "dizziness",
    "đau đầu",
    "headache",
    "đau lưng",
    "back pain",
)

# Mild symptoms suggesting ESI 4-5 (few or no resources needed).
MILD_TERMS: tuple[str, ...] = (
    "cảm",
    "cúm",
    "flu",
    "sổ mũi",
    "runny nose",
    "đau họng",
    "sore throat",
    "ho",
    "cough",
    "trầy xước",
    "minor cut",
)

_NEGATION_HINTS = ("no ", "not ", "không ", "không có ", "chưa ")
_NEGATION_WINDOW = 24


@dataclass(frozen=True)
class FeatureImpact:
    feature: str
    impact: float
    value: Any = None


@dataclass(frozen=True)
class InferenceResult:
    predicted_esi: int
    confidence: Decimal
    class_probabilities: dict[str, float]
    xai_explanation: dict[str, Any]
    input_snapshot: dict[str, Any]
    latency_ms: int


def _is_negated(text: str, match_start: int) -> bool:
    """Skip a match when a negation hint appears right before the term."""
    prefix = text[max(0, match_start - _NEGATION_WINDOW) : match_start]
    return any(prefix.endswith(hint) for hint in _NEGATION_HINTS)


def _match_any(text: str, terms: tuple[str, ...]) -> str | None:
    """Return the first non-negated matching term, or None."""
    lowered = text.lower()
    for term in terms:
        if term.isascii():
            for match in re.finditer(rf"\b{re.escape(term)}\b", lowered):
                if not _is_negated(lowered, match.start()):
                    return term
        elif term in lowered:
            start = lowered.find(term)
            if not _is_negated(lowered, start):
                return term
    return None


def _esi_from_acuity(acuity: float) -> int:
    """Map the acuity score to an ESI level using fixed, stable boundaries."""
    if acuity >= 1.5:
        return 1
    if acuity >= 0.5:
        return 2
    if acuity > -0.5:
        return 3
    if acuity > -1.5:
        return 4
    return 5


def _probability_table(acuity: float, immediate: bool) -> tuple[dict[str, float], float]:
    if immediate:
        return {"1": 0.97, "2": 0.02, "3": 0.01, "4": 0.0, "5": 0.0}, 0.97
    centers = {esi: 3.0 - esi for esi in range(1, 6)}
    weights = {esi: math.exp(-1.1 * abs(centers[esi] - acuity)) for esi in range(1, 6)}
    total = sum(weights.values())
    probabilities = {
        str(esi): round(weights[esi] / total, 4) for esi in range(1, 6)
    }
    predicted = _esi_from_acuity(acuity)
    return probabilities, probabilities[str(predicted)]


def _vital_rules(vitals: dict[str, float | int | None]) -> list[FeatureImpact]:
    rules: list[FeatureImpact] = []
    value = vitals.get("heart_rate_bpm")
    if value is not None:
        if value <= 40:
            rules.append(FeatureImpact("Mạch", 2.0, value))
        elif value <= 49:
            rules.append(FeatureImpact("Mạch", 1.0, value))
        elif value <= 59:
            rules.append(FeatureImpact("Mạch", 0.3, value))
        elif value >= 150:
            rules.append(FeatureImpact("Mạch", 1.8, value))
        elif value >= 120:
            rules.append(FeatureImpact("Mạch", 1.0, value))
        elif value >= 100:
            rules.append(FeatureImpact("Mạch", 0.4, value))

    value = vitals.get("respiratory_rate_bpm")
    if value is not None:
        if value <= 8:
            rules.append(FeatureImpact("Nhịp thở", 2.0, value))
        elif value <= 11:
            rules.append(FeatureImpact("Nhịp thở", 0.6, value))
        elif value >= 36:
            rules.append(FeatureImpact("Nhịp thở", 2.0, value))
        elif value >= 29:
            rules.append(FeatureImpact("Nhịp thở", 1.0, value))
        elif value >= 24:
            rules.append(FeatureImpact("Nhịp thở", 0.4, value))

    value = vitals.get("spo2_percent")
    if value is not None:
        if value < 85:
            rules.append(FeatureImpact("SpO₂", 2.0, value))
        elif value <= 88:
            rules.append(FeatureImpact("SpO₂", 1.5, value))
        elif value <= 91:
            rules.append(FeatureImpact("SpO₂", 1.0, value))
        elif value <= 94:
            rules.append(FeatureImpact("SpO₂", 0.4, value))

    value = vitals.get("systolic_bp_mmhg")
    if value is not None:
        if value < 70:
            rules.append(FeatureImpact("Huyết áp tâm thu", 2.5, value))
        elif value <= 79:
            rules.append(FeatureImpact("Huyết áp tâm thu", 2.0, value))
        elif value <= 89:
            rules.append(FeatureImpact("Huyết áp tâm thu", 1.2, value))
        elif value <= 99:
            rules.append(FeatureImpact("Huyết áp tâm thu", 0.5, value))
        elif value >= 180:
            rules.append(FeatureImpact("Huyết áp tâm thu", 0.8, value))
        elif value >= 160:
            rules.append(FeatureImpact("Huyết áp tâm thu", 0.4, value))

    value = vitals.get("temperature_c")
    if value is not None:
        if value < 32:
            rules.append(FeatureImpact("Nhiệt độ", 2.0, value))
        elif value <= 34.9:
            rules.append(FeatureImpact("Nhiệt độ", 1.0, value))
        elif value <= 35.9:
            rules.append(FeatureImpact("Nhiệt độ", 0.3, value))
        elif value >= 40:
            rules.append(FeatureImpact("Nhiệt độ", 1.6, value))
        elif value >= 39:
            rules.append(FeatureImpact("Nhiệt độ", 0.9, value))
        elif value >= 38:
            rules.append(FeatureImpact("Nhiệt độ", 0.4, value))

    return rules


def _complaint_rules(chief_complaint: str) -> list[FeatureImpact]:
    complaint = (chief_complaint or "").strip()
    if not complaint:
        return []
    matched = _match_any(complaint, IMMEDIATE_TERMS)
    if matched is not None:
        return [FeatureImpact(f"Dấu hiệu nguy kịch ({matched})", 2.5, matched)]
    matched = _match_any(complaint, HIGH_RISK_TERMS)
    if matched is not None:
        return [FeatureImpact(f"Triệu chứng nguy cơ ({matched})", 1.2, matched)]
    matched = _match_any(complaint, MODERATE_TERMS)
    if matched is not None:
        return [FeatureImpact(f"Triệu chứng ({matched})", 0.4, matched)]
    matched = _match_any(complaint, MILD_TERMS)
    if matched is not None:
        return [FeatureImpact(f"Triệu chứng nhẹ ({matched})", -1.0, matched)]
    return []


def _pain_rules(pain_score: float | int | None) -> list[FeatureImpact]:
    if pain_score is None:
        return []
    if pain_score >= 9:
        return [FeatureImpact("Điểm đau", 1.0, pain_score)]
    if pain_score >= 7:
        return [FeatureImpact("Điểm đau", 0.7, pain_score)]
    if pain_score >= 4:
        return [FeatureImpact("Điểm đau", 0.3, pain_score)]
    if pain_score >= 1:
        return [FeatureImpact("Điểm đau", -0.3, pain_score)]
    return [FeatureImpact("Điểm đau", -0.8, pain_score)]


def _consciousness_rules(consciousness_level: str | None) -> list[FeatureImpact]:
    if not consciousness_level:
        return []
    level = consciousness_level.strip().lower()
    if level in {"unresponsive", "coma", "không đáp ứng", "hôn mê"}:
        return [FeatureImpact("Ý thức", 2.5, consciousness_level)]
    if level in {"confused", "altered", "lú lẫn", "kích thích"}:
        return [FeatureImpact("Ý thức", 1.0, consciousness_level)]
    if level in {"drowsy", "lethargic", "lơ mơ"}:
        return [FeatureImpact("Ý thức", 0.6, consciousness_level)]
    return []


def run_inference(
    *,
    chief_complaint: str,
    vital_signs: dict[str, float | int | None],
    pain_score: float | int | None = None,
    consciousness_level: str | None = None,
) -> InferenceResult:
    """Score a triage snapshot and explain the prediction.

    `vital_signs` keys: temperature_c, heart_rate_bpm, respiratory_rate_bpm,
    spo2_percent, systolic_bp_mmhg, diastolic_bp_mmhg.
    """
    started = time.perf_counter()
    impacts = (
        _vital_rules(vital_signs)
        + _complaint_rules(chief_complaint)
        + _pain_rules(pain_score)
        + _consciousness_rules(consciousness_level)
    )

    acuity = round(sum(item.impact for item in impacts), 6)
    immediate = any(item.impact >= 2.5 for item in impacts)
    if immediate:
        acuity = max(acuity, 2.5)

    predicted_esi = 1 if immediate else _esi_from_acuity(acuity)
    probabilities, confidence = _probability_table(acuity, immediate)

    input_snapshot: dict[str, Any] = {
        "model": MODEL_NAME,
        "chief_complaint": chief_complaint or None,
        "pain_score": pain_score,
        "consciousness_level": consciousness_level,
        "vitals": vital_signs,
    }
    xai_explanation: dict[str, Any] = {
        "base_value": 0.0,
        "total": acuity,
        "predicted_esi": predicted_esi,
        "features": [
            {
                "feature": item.feature,
                "value": item.value,
                "impact": item.impact,
            }
            for item in impacts
        ],
    }
    latency_ms = int((time.perf_counter() - started) * 1000)

    logger.info(
        "Inference completed: esi=%s confidence=%s latency_ms=%s",
        predicted_esi,
        confidence,
        latency_ms,
    )
    return InferenceResult(
        predicted_esi=predicted_esi,
        confidence=Decimal(str(confidence)),
        class_probabilities=probabilities,
        xai_explanation=xai_explanation,
        input_snapshot=input_snapshot,
        latency_ms=latency_ms,
    )
