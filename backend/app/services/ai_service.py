"""Trusted local artifact adapter. Never substitutes rules or fake probabilities."""

import hashlib
import json
import logging
from pathlib import Path
from threading import RLock
from time import perf_counter
import numpy as np
import pandas as pd
import joblib
from app.core.config import ROOT, settings
from app.models.entities import AiModelSelection

logger = logging.getLogger(__name__)
FEATURES = [
    "temperature_c",
    "heart_rate_bpm",
    "respiratory_rate_bpm",
    "spo2_percent",
    "systolic_bp_mmhg",
    "diastolic_bp_mmhg",
    "pain_score",
    "chief_complaint",
]

# Only these bundled, hash-verified research artifacts can be activated in the UI.
MODEL_OPTIONS = {
    "full": ("Bản đầy đủ", "esi_model_full.joblib", "training_report_full.json"),
    "optimized": ("Bản tối ưu", "esi_model_optimized.joblib", "training_report_optimized.json"),
}
MODEL_DIRECTORY = ROOT / "ai" / "models"
# Set to False to restore unfiltered SHAP features (including absent TF-IDF/missing-indicator terms).
FILTER_ABSENT_TEXT_SHAP = True


def model_paths(key):
    _, artifact, report = MODEL_OPTIONS[key]
    return MODEL_DIRECTORY / artifact, MODEL_DIRECTORY / report


def model_catalog():
    return [{"key": key, "label": item[0]} for key, item in MODEL_OPTIONS.items()]


class ESIModelService:
    def __init__(self, path: Path | None = None, report_path: Path | None = None, key: str | None = None):
        self.path = path or settings.model_file
        self.report_path = report_path or next(
            (MODEL_DIRECTORY / spec[2] for spec in MODEL_OPTIONS.values() if self.path == MODEL_DIRECTORY / spec[1]),
            self.path.with_name("training_report_full.json"),
        )
        self.active_key = key or next(
            (name for name, spec in MODEL_OPTIONS.items() if self.path == MODEL_DIRECTORY / spec[1]), None
        )
        self._lock = RLock()
        self._parent = None
        self.model = None
        self.explainer = None
        self.metadata = {}
        self.report = {}
        self.sha256 = None
        self.error = "NOT_LOADED"
        self.last_error = "NOT_LOADED"

    def load(self):
        self.model = None
        if not settings.ai_enabled:
            self.explainer, self.metadata, self.report, self.sha256 = None, {}, {}, None
            self.error = "DISABLED_BY_POLICY"
            self.last_error = self.error
            return
        try:
            if not self.path.is_file():
                raise FileNotFoundError(f"MODEL_ARTIFACT_MISSING:{self.path.name}")
            if not self.report_path.is_file():
                raise FileNotFoundError(f"MODEL_REPORT_MISSING:{self.report_path.name}")
            self.sha256 = hashlib.sha256(self.path.read_bytes()).hexdigest()
            self.report = json.loads(self.report_path.read_text(encoding="utf-8"))
            if self.report.get("artifact_sha256") != self.sha256:
                raise ValueError("ARTIFACT_HASH_MISMATCH")
            artifact = joblib.load(self.path)
            model = artifact["model"]
            metadata = artifact["metadata"]
            if metadata.get("features") != FEATURES or set(map(int, model.classes_)) != {1, 2, 3, 4, 5}:
                raise ValueError("MODEL_CONTRACT_MISMATCH")
            probe = pd.DataFrame([[37, 80, 18, 98, 120, 80, 0, "chest pain"]], columns=FEATURES)
            self._validate(model.predict_proba(probe)[0])
            self.metadata, self.model = metadata, model
            self.explainer = artifact.get("shap_explainer")
            self.error = None
            self.last_error = None
        except Exception as exc:
            self.model, self.explainer, self.metadata, self.report, self.sha256 = None, None, {}, {}, None
            self.error = (
                str(exc)
                if str(exc).startswith(("MODEL_ARTIFACT_MISSING:", "MODEL_REPORT_MISSING:"))
                or str(exc)
                in {
                    "ARTIFACT_HASH_MISMATCH",
                    "MODEL_CONTRACT_MISMATCH",
                }
                else type(exc).__name__
            )
            self.last_error = self.error
            logger.warning("Local model unavailable (%s)", self.error)

    def activate(self, candidate):
        with self._lock:
            self.path, self.report_path, self.active_key = candidate.path, candidate.report_path, candidate.active_key
            self.metadata, self.report, self.sha256 = candidate.metadata, candidate.report, candidate.sha256
            self.explainer, self.error = candidate.explainer, candidate.error
            self.last_error = candidate.last_error
            self.model = candidate.model

    def snapshot(self):
        with self._lock:
            adapter = ESIModelService(self.path, self.report_path, self.active_key)
            adapter.metadata, adapter.report, adapter.sha256 = self.metadata, self.report, self.sha256
            adapter.model, adapter.explainer, adapter.error = self.model, self.explainer, self.error
            adapter.last_error = self.last_error
            adapter._parent = self
            return adapter

    def ensure_selected(self, db):
        if not settings.ai_enabled:
            if self.model is not None or self.error != "DISABLED_BY_POLICY":
                self.load()
            return
        selection = db.get(AiModelSelection, "active")
        desired = selection.model_key if selection else None
        if desired is None:
            if self.path != settings.model_file or self.error == "NOT_LOADED":
                candidate = ESIModelService()
                candidate.load()
                self.activate(candidate)
            return
        if desired == self.active_key and self.error != "NOT_LOADED":
            return
        if desired not in MODEL_OPTIONS:
            candidate = ESIModelService(key=desired)
            candidate.error = "MODEL_SELECTION_INVALID"
            self.activate(candidate)
            return
        path, report = model_paths(desired)
        candidate = ESIModelService(path, report, desired)
        candidate.load()
        self.activate(candidate)

    def invalidate_if_current(self, model):
        with self._lock:
            if self.model is model:
                self.model = None
                self.error = "INFERENCE_FAILED"
                self.last_error = self.error

    def mark_error(self, code):
        with self._lock:
            self.last_error = code
        if self._parent is not None:
            self._parent.mark_error(code)

    def mark_healthy(self):
        with self._lock:
            if self.model is not None:
                self.last_error = None

    @staticmethod
    def _validate(values):
        if (
            len(values) != 5
            or not np.all(np.isfinite(values))
            or np.any(values < 0)
            or not np.isclose(np.sum(values), 1)
        ):
            raise ValueError("INVALID_MODEL_OUTPUT")

    def health(self):
        with self._lock:
            selected = self.report.get("selected_model")
            metrics = self.report.get("comparison", {}).get(selected, {})
            return {
                "status": "disabled"
                if not settings.ai_enabled
                else "ok"
                if self.model is not None and self.last_error is None
                else "degraded",
                "mode": "disabled"
                if not settings.ai_enabled
                else "trained_model"
                if self.model is not None
                else "unavailable",
                "model_name": self.metadata.get("model_name"),
                "model_key": self.active_key,
                "artifact_file": self.path.name,
                "report_file": self.report_path.name,
                "version": self.metadata.get("version"),
                "artifact_sha256": self.sha256,
                "features": FEATURES,
                "load_error": self.last_error or self.error,
                "research_only": True,
                "limitations": self.metadata.get("limitations", []),
                "evaluation": {key: metrics.get(key) for key in ("accuracy", "macro_f1", "esi_1_2_recall")},
            }

    def predict(self, snapshot):
        if self.model is None:
            raise RuntimeError("AI_SERVICE_UNAVAILABLE")
        start = perf_counter()
        frame = pd.DataFrame(
            [
                {
                    key: (snapshot.get(key) if snapshot.get(key) is not None else np.nan)
                    if key != "chief_complaint"
                    else str(snapshot.get(key) or "")
                    for key in FEATURES
                }
            ]
        )
        try:
            raw = self.model.predict_proba(frame)[0]
            self._validate(raw)
            probabilities = {f"esi_{int(cls)}": float(value) for cls, value in zip(self.model.classes_, raw)}
            esi = int(self.model.predict(frame)[0])
        except Exception:
            failed_model = self.model
            self.error = "INFERENCE_FAILED"
            self.last_error = self.error
            self.model = None
            if self._parent is not None:
                self._parent.invalidate_if_current(failed_model)
            raise RuntimeError("AI_SERVICE_UNAVAILABLE") from None
        explanation = self.explain(frame, esi)
        if self._parent is not None:
            self._parent.mark_healthy()
        else:
            self.mark_healthy()
        return {
            "predicted_esi": esi,
            "confidence": probabilities[f"esi_{esi}"],
            "class_probabilities": probabilities,
            "xai_explanation": explanation,
            "latency_ms": round((perf_counter() - start) * 1000),
        }

    def explain(self, frame, esi):
        unavailable = {"available": False, "error_code": "SHAP_UNAVAILABLE", "top_contributing_factors": []}
        if self.explainer is None:
            return unavailable
        try:
            transformed = self.model.named_steps["features"].transform(frame)
            explanation = self.explainer(transformed)
            index = list(self.model.classes_).index(esi)
            values = explanation.values[0, :, index]
            base = np.asarray(explanation.base_values)
            baseline = float(base[0, index] if base.ndim == 2 else base[index])
            names = self.model.named_steps["features"].get_feature_names_out()
            if FILTER_ABSENT_TEXT_SHAP:
                row = transformed.toarray()[0] if hasattr(transformed, "toarray") else np.asarray(transformed)[0]
                eligible = [
                    i
                    for i, name in enumerate(names)
                    if not str(name).startswith(("text__", "numeric__missingindicator_")) or float(row[i]) > 0.0
                ]
                ranked = sorted(eligible, key=lambda i: abs(float(values[i])), reverse=True)[:10]
            else:
                ranked = np.argsort(np.abs(values))[-10:][::-1]
            factors = [{"feature_name": str(names[i]), "shap_value": float(values[i])} for i in ranked]
            return {
                "available": True,
                "method": "shap.LinearExplainer",
                "output_unit": "class log-odds",
                "explained_class": esi,
                "base_value": baseline,
                "top_contributing_factors": factors,
            }
        except Exception:
            logger.warning("SHAP explanation unavailable")
            return unavailable


esi_service = ESIModelService()
