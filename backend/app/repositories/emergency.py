"""Read models and atomic ED actions. Caller owns the database transaction."""

from uuid import uuid4
from fastapi import HTTPException
from sqlalchemy import select, func, update
from app.core.database import utcnow, aware
from app.models.entities import (
    Patient,
    EmergencyContact,
    EmergencyVisit,
    TriageAssessment,
    VitalSign,
    TriagePrediction,
    TriageDecision,
    QueueEntry,
    Bed,
    BedAssignment,
    AuditLog,
    Notification,
    User,
)
from app.schemas.contracts import VitalInput
from app.services.patient import next_patient_code
from app.core.request_context import current_request_id
from app.services.realtime import queue_event
from app.services.patient_documents import encrypt_contact_identity_data, encrypt_identity_data, identity_hash


def code(prefix):
    return f"{prefix}-{utcnow():%y%m%d}-{uuid4().hex[:10].upper()}"


def audit(db, actor, action, entity_id, payload=None):
    db.add(
        AuditLog(
            user_id=actor.id,
            action=action,
            entity_id=entity_id,
            payload=payload or {},
            correlation_id=current_request_id(),
        )
    )


def get_visit(db, visit_id, active=False):
    visit = db.get(EmergencyVisit, visit_id)
    if visit is None:
        raise HTTPException(404, "VISIT_NOT_FOUND")
    if active and visit.status == "completed":
        raise HTTPException(409, "VISIT_ALREADY_COMPLETED")
    return visit


def new_patient(db, actor, payload):
    values = payload.model_dump(exclude={"contacts", "identity_documents"})
    identity_data = (
        payload.identity_documents.model_dump(mode="json", exclude_none=True) if payload.identity_documents else {}
    )
    national_hash = identity_hash(identity_data.get("national_id"), "national_id")
    insurance_hash = identity_hash(identity_data.get("insurance_id"), "insurance_id")
    if national_hash or insurance_hash:
        from sqlalchemy import or_

        duplicate = db.scalar(
            select(Patient.id)
            .where(
                or_(
                    Patient.national_id_hash == national_hash if national_hash else False,
                    Patient.insurance_id_hash == insurance_hash if insurance_hash else False,
                )
            )
            .limit(1)
        )
        if duplicate:
            raise HTTPException(409, "PATIENT_IDENTITY_DUPLICATE")
    encrypted = encrypt_identity_data(identity_data) if identity_data else None
    patient = Patient(
        patient_code=next_patient_code(db),
        identity_data_enc=encrypted,
        national_id_hash=national_hash,
        insurance_id_hash=insurance_hash,
        **values,
    )
    db.add(patient)
    db.flush()
    for contact in payload.contacts:
        contact_values = contact.model_dump(exclude={"national_id"})
        national_id = contact.national_id
        db.add(
            EmergencyContact(
                patient_id=patient.id,
                identity_data_enc=encrypt_contact_identity_data({"national_id": national_id}) if national_id else None,
                **contact_values,
            )
        )
    audit(db, actor, "CREATE_PATIENT", patient.id)
    return patient


def new_visit(db, actor, payload):
    if db.get(Patient, payload.patient_id) is None:
        raise HTTPException(404, "PATIENT_NOT_FOUND")
    visit = EmergencyVisit(visit_code=code("ED"), registered_by=actor.id, **payload.model_dump())
    db.add(visit)
    db.flush()
    db.add(QueueEntry(visit_id=visit.id))
    audit(db, actor, "CREATE_VISIT", visit.id)
    audit(db, actor, "QUEUE_ENTER", visit.id, {"status": visit.status})
    queue_event(db, "queue.updated", "queue", visit.id)
    return visit


def new_assessment(db, actor, visit_id, payload):
    get_visit(db, visit_id, True)
    assessment = TriageAssessment(
        visit_id=visit_id,
        assessed_by=actor.id,
        ready_for_inference=any(v.complete for v in payload.vital_signs),
        **payload.model_dump(exclude={"vital_signs"}),
    )
    db.add(assessment)
    db.flush()
    for vital in payload.vital_signs:
        db.add(VitalSign(assessment_id=assessment.id, recorded_by=actor.id, **vital.model_dump()))
    audit(db, actor, "CREATE_ASSESSMENT", assessment.id)
    queue_event(db, "visit.updated", "visits", visit_id)
    db.flush()
    return assessment


def assessment_read(assessment):
    return {
        "id": assessment.id,
        "visit_id": assessment.visit_id,
        "chief_complaint": assessment.chief_complaint,
        "medical_history": assessment.medical_history,
        "consciousness_level": assessment.consciousness_level,
        "symptoms": assessment.symptoms,
        "ready_for_inference": assessment.ready_for_inference,
        "assessed_at": aware(assessment.assessed_at).isoformat(),
        "vital_signs": [
            dict(id=v.id, recorded_at=aware(v.recorded_at).isoformat(), **VitalInput.model_validate(v).model_dump())
            for v in assessment.vitals
        ],
    }


def prediction_read(prediction):
    if prediction is None:
        return None
    return {
        "prediction_id": prediction.id,
        "assessment_id": prediction.assessment_id,
        "visit_id": prediction.visit_id,
        "predicted_esi": prediction.predicted_esi,
        "confidence": prediction.confidence_score,
        "model_version": prediction.model_version,
        "artifact_sha256": prediction.artifact_sha256,
        "class_probabilities": prediction.class_probabilities,
        "xai_explanation": prediction.xai_explanation,
        "input_snapshot": prediction.input_snapshot,
        "latency_ms": prediction.latency_ms,
        "predicted_at": aware(prediction.predicted_at).isoformat(),
        "research_only": True,
    }


def visit_rows(db, active_only=False, limit=200, offset=0, status=None):
    latest_pred = (
        select(TriagePrediction.predicted_esi)
        .where(TriagePrediction.visit_id == EmergencyVisit.id)
        .order_by(TriagePrediction.predicted_at.desc())
        .limit(1)
        .scalar_subquery()
    )
    latest_final = (
        select(TriageDecision.final_esi)
        .where(TriageDecision.visit_id == EmergencyVisit.id)
        .order_by(TriageDecision.decided_at.desc())
        .limit(1)
        .scalar_subquery()
    )
    statement = (
        select(EmergencyVisit, latest_pred.label("ai_esi"), latest_final.label("final_esi"))
        .order_by(EmergencyVisit.arrival_at.desc(), EmergencyVisit.id)
        .limit(limit)
        .offset(offset)
    )
    if active_only:
        statement = statement.where(EmergencyVisit.status != "completed")
    if status is not None:
        statement = statement.where(EmergencyVisit.status == status)
    beds = {b.current_visit_id: b.bed_code for b in db.scalars(select(Bed).where(Bed.current_visit_id.is_not(None)))}
    return [
        {
            "id": v.id,
            "visit_code": v.visit_code,
            "patient_id": v.patient_id,
            "patient_code": v.patient.patient_code,
            "patient_name": v.patient.full_name,
            "chief_complaint": v.chief_complaint,
            "medical_history": v.medical_history,
            "transport_mode": v.transport_mode,
            "status": v.status,
            "disposition": v.disposition,
            "arrival_at": aware(v.arrival_at).isoformat(),
            "departed_at": aware(v.departed_at).isoformat() if v.departed_at else None,
            "ai_esi": ai,
            "final_esi": final,
            "bed_code": beds.get(v.id),
        }
        for v, ai, final in db.execute(statement)
    ]


def detail(db, visit_id):
    visit = get_visit(db, visit_id)
    assessments = list(
        db.scalars(
            select(TriageAssessment)
            .where(TriageAssessment.visit_id == visit_id)
            .order_by(TriageAssessment.assessed_at.desc())
            .limit(100)
        )
    )
    predictions = list(
        db.scalars(
            select(TriagePrediction)
            .where(TriagePrediction.visit_id == visit_id)
            .order_by(TriagePrediction.predicted_at.desc())
            .limit(100)
        )
    )
    reviews = list(
        db.scalars(
            select(TriageDecision)
            .where(TriageDecision.visit_id == visit_id)
            .order_by(TriageDecision.decided_at.desc())
            .limit(100)
        )
    )
    reviewers = {
        user.id: user for user in db.scalars(select(User).where(User.id.in_({review.decided_by for review in reviews})))
    }
    bed = db.scalar(select(Bed).where(Bed.current_visit_id == visit_id))
    return {
        "id": visit.id,
        "visit_code": visit.visit_code,
        "patient_id": visit.patient_id,
        "patient_code": visit.patient.patient_code,
        "patient_name": visit.patient.full_name,
        "chief_complaint": visit.chief_complaint,
        "medical_history": visit.medical_history,
        "status": visit.status,
        "arrival_at": aware(visit.arrival_at).isoformat(),
        "disposition": visit.disposition,
        "bed_code": bed.bed_code if bed else None,
        "assessments": [assessment_read(a) for a in assessments],
        "predictions": [prediction_read(p) for p in predictions],
        "reviews": [
            {
                "id": r.id,
                "final_esi": r.final_esi,
                "reason": r.reason,
                "decision_type": r.decision_type,
                "decided_by": r.decided_by,
                "decided_by_name": reviewers[r.decided_by].full_name if r.decided_by in reviewers else "Không xác định",
                "decided_by_employee_code": reviewers[r.decided_by].employee_code
                if r.decided_by in reviewers
                else None,
                "decided_at": aware(r.decided_at).isoformat(),
            }
            for r in reviews
        ],
    }


def queue_rows(db, limit=200):
    # SQL rank expressions ensure bounded results are chosen after priority sorting.
    final = (
        select(TriageDecision.final_esi)
        .where(TriageDecision.visit_id == EmergencyVisit.id)
        .order_by(TriageDecision.decided_at.desc())
        .limit(1)
        .scalar_subquery()
    )
    bed_code = (
        select(Bed.bed_code)
        .where(Bed.current_visit_id == EmergencyVisit.id)
        .limit(1)
        .scalar_subquery()
    )
    # Research predictions never determine operational care priority.
    # Null is explicitly untriaged, not ESI-5. This is a worklist, not a clinical protocol.
    effective = func.coalesce(final, 6)
    statement = (
        select(EmergencyVisit, QueueEntry, final, bed_code)
        .join(QueueEntry, QueueEntry.visit_id == EmergencyVisit.id)
        .where(QueueEntry.status.in_(("waiting", "called")), EmergencyVisit.status != "completed")
        .order_by(effective, QueueEntry.enqueued_at, EmergencyVisit.id)
        .limit(limit)
    )
    result = []
    for position, (visit, q, confirmed, assigned_bed) in enumerate(db.execute(statement), 1):
        minutes = max(0, int((utcnow() - aware(q.enqueued_at)).total_seconds() / 60))
        esi = confirmed
        result.append(
            {
                "id": q.id,
                "visit_id": visit.id,
                "visit_code": visit.visit_code,
                "patient_code": visit.patient.patient_code,
                "patient_name": visit.patient.full_name,
                "esi": esi,
                "esi_source": "clinical_review" if confirmed else "unassessed",
                "priority_score": (esi or 6) * 100 - min(minutes, 99),
                "queue_position": position,
                "waiting_minutes": minutes,
                "status": q.status,
                "bed_code": assigned_bed,
            }
        )
    return result


def review(db, actor, visit_id, payload, prediction=None):
    visit = get_visit(db, visit_id, True)
    latest = db.scalar(
        select(TriagePrediction)
        .where(TriagePrediction.visit_id == visit_id)
        .order_by(TriagePrediction.predicted_at.desc())
        .limit(1)
    )
    if prediction and latest and prediction.id != latest.id:
        raise HTTPException(409, "STALE_PREDICTION")
    decision = TriageDecision(
        visit_id=visit.id,
        prediction_id=prediction.id if prediction else None,
        decided_by=actor.id,
        final_esi=payload.final_esi,
        reason=payload.reason,
        decision_type="manual"
        if prediction is None
        else "confirm"
        if payload.final_esi == prediction.predicted_esi
        else "override",
    )
    db.add(decision)
    db.flush()
    visit.status = (
        "in_treatment" if db.scalar(select(Bed.id).where(Bed.current_visit_id == visit_id)) else "awaiting_review"
    )
    audit(
        db,
        actor,
        "CLINICAL_REVIEW",
        decision.id,
        {"visit_id": visit.id, "final_esi": decision.final_esi, "decision_type": decision.decision_type},
    )
    audit(db, actor, "QUEUE_REORDER", visit.id, {"final_esi": decision.final_esi, "status": visit.status})
    sync_critical_alert(db, actor, visit, decision.final_esi, decision.reason)
    sync_nurse_review_alert(db, actor, visit, decision)
    queue_event(db, "queue.updated", "queue", visit.id)
    queue_event(db, "visit.updated", "visits", visit.id)
    return {
        "id": decision.id,
        "visit_id": visit.id,
        "final_esi": decision.final_esi,
        "reason": decision.reason,
        "decision_type": decision.decision_type,
    }


def assign_bed(db, actor, bed_id, visit_id):
    visit = db.scalar(select(EmergencyVisit).where(EmergencyVisit.id == visit_id).with_for_update(of=EmergencyVisit))
    if not visit or visit.status == "completed":
        raise HTTPException(409, "ACTIVE_VISIT_REQUIRED")
    if db.scalar(select(Bed.id).where(Bed.current_visit_id == visit_id)):
        raise HTTPException(409, "VISIT_ALREADY_HAS_BED")
    changed = db.execute(
        update(Bed)
        .where(Bed.id == bed_id, Bed.status == "available", Bed.current_visit_id.is_(None))
        .values(status="occupied", current_visit_id=visit_id)
    )
    if changed.rowcount != 1:
        raise HTTPException(409, "BED_NOT_AVAILABLE")
    assignment = BedAssignment(bed_id=bed_id, visit_id=visit_id, assigned_by=actor.id)
    db.add(assignment)
    visit.status = "in_treatment"
    q = db.scalar(select(QueueEntry).where(QueueEntry.visit_id == visit_id))
    if q:
        q.status = "called"
    db.flush()
    audit(db, actor, "ASSIGN_BED", assignment.id, {"visit_id": visit_id, "bed_id": bed_id})
    queue_event(db, "beds.updated", "beds", bed_id)
    queue_event(db, "queue.updated", "queue", visit_id)
    return {"id": assignment.id, "visit_id": visit_id, "bed_id": bed_id}


def release_bed(db, actor, bed_id):
    bed = db.scalar(select(Bed).where(Bed.id == bed_id).with_for_update())
    if bed is None:
        raise HTTPException(404, "BED_NOT_FOUND")
    if bed.current_visit_id is None:
        raise HTTPException(409, "BED_NOT_OCCUPIED")
    visit_id = bed.current_visit_id
    assignment = db.scalar(
        select(BedAssignment).where(BedAssignment.bed_id == bed_id, BedAssignment.released_at.is_(None))
    )
    if assignment:
        assignment.released_at = utcnow()
    bed.current_visit_id = None
    bed.status = "available"
    visit = db.get(EmergencyVisit, visit_id)
    q = db.scalar(select(QueueEntry).where(QueueEntry.visit_id == visit_id))
    if visit.status != "completed":
        visit.status = "awaiting_review"
        q.status = "waiting"
    audit(db, actor, "RELEASE_BED", bed_id, {"visit_id": visit_id})
    queue_event(db, "beds.updated", "beds", bed_id)
    queue_event(db, "queue.updated", "queue", visit_id)
    db.flush()
    return {"status": "available", "id": bed_id}


def transfer_bed(db, actor, target_bed_id, visit_id, reason):
    visit = db.scalar(select(EmergencyVisit).where(EmergencyVisit.id == visit_id).with_for_update(of=EmergencyVisit))
    if visit is None or visit.status == "completed":
        raise HTTPException(409, "ACTIVE_VISIT_REQUIRED")
    source = db.scalar(select(Bed).where(Bed.current_visit_id == visit_id).with_for_update())
    if source is None:
        raise HTTPException(409, "VISIT_HAS_NO_BED")
    if source.id == target_bed_id:
        raise HTTPException(409, "TARGET_BED_MUST_DIFFER")
    previous = db.scalar(
        select(BedAssignment).where(BedAssignment.visit_id == visit_id, BedAssignment.released_at.is_(None))
    )
    if previous:
        previous.released_at = utcnow()
    source.current_visit_id = None
    source.status = "available"
    db.flush()
    changed = db.execute(
        update(Bed)
        .where(Bed.id == target_bed_id, Bed.status == "available", Bed.current_visit_id.is_(None))
        .values(status="occupied", current_visit_id=visit_id)
    )
    if changed.rowcount != 1:
        raise HTTPException(409, "BED_NOT_AVAILABLE")
    assignment = BedAssignment(bed_id=target_bed_id, visit_id=visit_id, assigned_by=actor.id)
    db.add(assignment)
    db.flush()
    audit(
        db,
        actor,
        "TRANSFER_BED",
        assignment.id,
        {"visit_id": visit_id, "from_bed_id": source.id, "to_bed_id": target_bed_id, "reason": reason},
    )
    queue_event(db, "beds.updated", "beds", target_bed_id)
    queue_event(db, "visit.updated", "visits", visit_id)
    return {"id": assignment.id, "visit_id": visit_id, "bed_id": target_bed_id, "previous_bed_id": source.id}


def upsert_notification(db, visit_id, event_key, title, esi, reason):
    """Create or reactivate a deduplicated notification by event_key."""
    notification = db.scalar(select(Notification).where(Notification.event_key == event_key))
    now = utcnow()
    if notification is None:
        notification = Notification(
            visit_id=visit_id,
            event_key=event_key,
            title=title,
            esi=esi,
            reason=reason,
            status="active",
            created_at=now,
            updated_at=now,
        )
        db.add(notification)
        db.flush()
        return notification, True
    notification.title = title
    notification.esi = esi
    notification.reason = reason
    notification.status = "active"
    notification.is_read = False
    notification.created_at = now
    notification.updated_at = now
    notification.read_at = None
    notification.resolved_at = None
    return notification, False


def sync_ai_review_alert(db, visit, predicted_esi):
    """Notify doctors when AI suggests an ESI level awaiting clinical review."""
    event_key = f"ai-review:{visit.id}"
    title = f"{visit.visit_code}: AI gợi ý ESI {predicted_esi} — chờ bác sĩ đánh giá"
    reason = f"AI gợi ý ESI {predicted_esi}; cần bác sĩ đánh giá lâm sàng."
    upsert_notification(db, visit.id, event_key, title, predicted_esi, reason)
    queue_event(db, "alerts.updated", "alerts", visit.id)


def sync_nurse_review_alert(db, actor, visit, decision):
    """Resolve pending AI review alert and notify nurses when a doctor evaluates ESI."""
    now = utcnow()
    ai_note = db.scalar(select(Notification).where(Notification.event_key == f"ai-review:{visit.id}"))
    if ai_note is not None and ai_note.status != "resolved":
        ai_note.status = "resolved"
        ai_note.is_read = True
        ai_note.read_at = ai_note.read_at or now
        ai_note.resolved_at = now
        ai_note.updated_at = now
    event_key = f"nurse-review:{visit.id}"
    title = f"{visit.visit_code}: Bác sĩ {actor.full_name} đã đánh giá ESI {decision.final_esi}"
    upsert_notification(db, visit.id, event_key, title, decision.final_esi, decision.reason)
    queue_event(db, "alerts.updated", "alerts", visit.id)


def sync_critical_alert(db, actor, visit, esi, reason):
    event_key = f"critical:{visit.id}"
    now = utcnow()
    if esi <= 2:
        title = f"{visit.visit_code}: ESI {esi} cần ưu tiên xử lý"
        notification, created = upsert_notification(db, visit.id, event_key, title, esi, reason)
        if created:
            audit(db, actor, "CREATE_CRITICAL_ALERT", notification.id, {"visit_id": visit.id, "esi": esi})
    else:
        notification = db.scalar(select(Notification).where(Notification.event_key == event_key))
        if notification is not None and notification.status != "resolved":
            notification.status = "resolved"
            notification.resolved_at = now
            notification.updated_at = now
            audit(db, actor, "RESOLVE_CRITICAL_ALERT", notification.id, {"visit_id": visit.id, "esi": esi})
    queue_event(db, "alerts.updated", "alerts", visit.id)


def complete(db, actor, visit_id, disposition):
    visit = db.scalar(select(EmergencyVisit).where(EmergencyVisit.id == visit_id).with_for_update(of=EmergencyVisit))
    if visit is None:
        raise HTTPException(404, "VISIT_NOT_FOUND")
    if visit.status == "completed":
        raise HTTPException(409, "VISIT_ALREADY_COMPLETED")
    bed = db.scalar(select(Bed).where(Bed.current_visit_id == visit_id))
    if bed:
        release_bed(db, actor, bed.id)
    visit.status, visit.disposition, visit.departed_at = "completed", disposition, utcnow()
    queue = db.scalar(select(QueueEntry).where(QueueEntry.visit_id == visit_id))
    queue.status = "completed"
    now = utcnow()
    db.execute(
        update(Notification)
        .where(Notification.visit_id == visit_id)
        .values(is_read=True, status="resolved", read_at=now, resolved_at=now, updated_at=now)
    )
    audit(db, actor, "COMPLETE_VISIT", visit.id, {"disposition": disposition})
    audit(db, actor, "QUEUE_EXIT", visit.id, {"status": visit.status, "disposition": disposition})
    queue_event(db, "visits.updated", "visits", visit.id)
    queue_event(db, "queue.updated", "queue", visit.id)
    queue_event(db, "beds.updated", "beds", bed.id if bed else None)
    queue_event(db, "alerts.updated", "alerts", visit.id)
    return {"id": visit.id, "status": visit.status, "disposition": disposition}
