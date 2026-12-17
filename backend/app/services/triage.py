from fastapi import HTTPException
from concurrent.futures import ThreadPoolExecutor, TimeoutError
from threading import BoundedSemaphore
from sqlalchemy import select
from app.core.config import settings
from app.models.entities import TriageAssessment, TriagePrediction
from app.schemas.contracts import VitalInput
from app.repositories.emergency import get_visit, audit, prediction_read, sync_critical_alert, sync_ai_review_alert
from app.services.realtime import queue_event
from app.services.ai_service import esi_service

workers = ThreadPoolExecutor(max_workers=2, thread_name_prefix="local-esi")
slots = BoundedSemaphore(2)


def bounded_prediction(adapter, snapshot):
    if not slots.acquire(blocking=False):
        raise HTTPException(503, "AI_BUSY")
    future = workers.submit(adapter.predict, snapshot)
    future.add_done_callback(lambda _: slots.release())
    try:
        return future.result(timeout=settings.inference_timeout_seconds)
    except TimeoutError:
        mark_error = getattr(adapter, "mark_error", None)
        if callable(mark_error):
            mark_error("AI_TIMEOUT")
        raise HTTPException(504, "AI_TIMEOUT") from None


def predict_assessment(db, actor, assessment_id, model=None):
    if not settings.ai_enabled:
        raise HTTPException(503, "AI_DISABLED_BY_POLICY")
    adapter = model or esi_service
    assessment = db.get(TriageAssessment, assessment_id)
    if assessment is None:
        raise HTTPException(404, "ASSESSMENT_NOT_FOUND")
    visit = get_visit(db, assessment.visit_id, True)
    if db.scalar(select(TriagePrediction.id).where(TriagePrediction.assessment_id == assessment_id)):
        raise HTTPException(409, "PREDICTION_ALREADY_EXISTS")
    valid = [v for v in assessment.vitals if VitalInput.model_validate(v).complete]
    if not assessment.ready_for_inference or not valid:
        raise HTTPException(422, "ASSESSMENT_NOT_READY")
    vital = valid[-1]
    snapshot = {
        "temperature_c": vital.temperature,
        "heart_rate_bpm": vital.heart_rate,
        "respiratory_rate_bpm": vital.respiratory_rate,
        "spo2_percent": vital.spo2,
        "systolic_bp_mmhg": vital.systolic_bp,
        "diastolic_bp_mmhg": vital.diastolic_bp,
        "pain_score": vital.pain_score,
        "chief_complaint": assessment.chief_complaint,
    }
    try:
        result = bounded_prediction(adapter, snapshot)
    except RuntimeError:
        raise HTTPException(503, "AI_SERVICE_UNAVAILABLE") from None
    prediction = TriagePrediction(
        visit_id=visit.id,
        assessment_id=assessment.id,
        predicted_esi=result["predicted_esi"],
        confidence_score=result["confidence"],
        class_probabilities=result["class_probabilities"],
        xai_explanation=result["xai_explanation"],
        latency_ms=result["latency_ms"],
        input_snapshot=snapshot,
        model_version=f"{adapter.metadata['model_name']}:{adapter.metadata['version']}",
        artifact_sha256=adapter.sha256,
    )
    db.add(prediction)
    db.flush()
    if visit.status == "intake":
        visit.status = "awaiting_review"
    audit(
        db,
        actor,
        "AI_PREDICTION",
        prediction.id,
        {"assessment_id": assessment.id, "predicted_esi": prediction.predicted_esi},
    )
    sync_ai_review_alert(db, visit, prediction.predicted_esi)
    sync_critical_alert(
        db,
        actor,
        visit,
        prediction.predicted_esi,
        f"AI gợi ý ESI {prediction.predicted_esi}; cần bác sĩ đánh giá lâm sàng.",
    )
    queue_event(db, "visit.updated", "visits", visit.id)
    return prediction_read(prediction)
