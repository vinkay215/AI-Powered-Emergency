"""Thin HTTP boundary for the new ED implementation."""

from uuid import UUID
from datetime import datetime, timedelta
import secrets
import smtplib
import hashlib
import json
import shutil
import tempfile
from pathlib import Path
from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, Response, UploadFile
from starlette.concurrency import run_in_threadpool
from sqlalchemy import select, func, update, or_, delete, case
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from typing import Literal
from pydantic import BaseModel, Field
from app.core.database import get_db, utcnow, aware
from app.core.config import settings
from app.core.security import (
    require,
    current_user,
    public_user,
    verify_password,
    hash_password,
    create_token,
    permissions_for,
)
from app.core.audit_errors import build_error_payload, extract_entity_id
from app.core.request_context import current_request_id
from app.models.entities import (
    Patient,
    EmergencyVisit,
    TriagePrediction,
    TriageDecision,
    Bed,
    User,
    Role,
    AuditLog,
    Notification,
    QueueEntry,
    AuthSession,
    AiModelSelection,
    PasswordResetChallenge,
    PasswordResetThrottle,
    EmailCampaign,
    EmailDelivery,
    OcrRequestEvent,
)
from app.schemas.contracts import (
    LoginRequest,
    PatientCreate,
    PatientUpdate,
    VisitCreate,
    ReceptionCreate,
    TriageCreate,
    ReviewCreate,
    BedAssign,
    BedTransfer,
    BedUpdate,
    CompleteVisit,
    UserCreate,
    UserUpdate,
    AiModelSelectionUpdate,
    ChangePasswordRequest,
    ResetEmailRequest,
    VerifyOtpRequest,
    CompleteResetRequest,
    IdentityDuplicateCheck,
)
from app.repositories import emergency as ed
from app.services.triage import predict_assessment
from app.services.ai_service import esi_service, ESIModelService, model_catalog, model_paths
from app.services.authentication import consume_login_attempt
from app.services.staff import CATALOG, staff_user, validate_profile, decode_avatar, next_employee_code
from app.services.account_security import temporary_password, deliver_email, secret_digest, equal_digest
from app.services.email_templates import (
    account_credentials_email,
    admin_password_reset_email,
    password_reset_email,
)
from app.services.realtime import queue_event
from app.services.staff_monitoring import summarize_user_agent
from app.services.email_management import sanitize_email_html
from app.services.patient_documents import identity_hash, decrypt_contact_identity_data, decrypt_identity_data
from app.services.patient_ocr import MAX_IMAGE_BYTES, recognize_document, compare_identity_documents

from app.schemas.responses import (
    LoginResponse,
    StaffRead,
    SessionRead,
    PatientRead,
    VisitRead,
    VisitDetail,
    ReceptionRead,
    AssessmentRead,
    PredictionRead,
    QueueRead,
    BedRead,
)

router = APIRouter(prefix="/api/v1")
dummy_hash = hash_password("constant-time-login-placeholder")


class EmailCampaignCreate(BaseModel):
    subject: str = Field(min_length=1, max_length=250)
    html_body: str = Field(min_length=1, max_length=100_000)
    recipient_ids: list[UUID] | None = Field(default=None, max_length=500)
    account_status: Literal["active", "locked", "pending"] | None = None
    created_after: datetime | None = None
    created_before: datetime | None = None


class EmailResend(BaseModel):
    campaign_id: UUID


def patient_read(patient):
    return {
        "id": patient.id,
        "patient_code": patient.patient_code,
        "full_name": patient.full_name,
        "age": patient.age,
        "gender": patient.gender,
        "date_of_birth": patient.date_of_birth,
        "phone": patient.phone,
        "address": patient.address,
        "identity_unknown": patient.identity_unknown,
        "contacts": [
            {"name": c.name, "phone": c.phone, "relationship_type": c.relationship_type} for c in patient.contacts
        ],
    }


@router.post("/auth/login", response_model=LoginResponse)
def login(request: Request, payload: LoginRequest, db=Depends(get_db, scope="function")):
    email = payload.username.strip().lower()
    consume_login_attempt(db, email)
    user = db.scalar(select(User).where(User.email == email))
    valid = verify_password(payload.password, user.password_hash if user else dummy_hash)
    if not user or not valid:
        raise HTTPException(401, "INVALID_CREDENTIALS")
    # Only disclose the administrative lock after the correct password was supplied.
    if user.account_status == "locked":
        raise HTTPException(403, "ACCOUNT_LOCKED")
    if not user.is_active:
        raise HTTPException(401, "INVALID_CREDENTIALS")
    now = utcnow()
    ed.audit(db, user, "LOGIN", user.id)
    session = AuthSession(
        user_id=user.id,
        expires_at=now + timedelta(minutes=settings.access_token_expire_minutes),
        last_heartbeat_at=now,
        last_activity_at=now,
        device_label=summarize_user_agent(request.headers.get("user-agent")),
    )
    db.add(session)
    db.flush()
    queue_event(db, "staff.online", "staff_monitoring", user.id)
    return {
        "access_token": create_token(user, session),
        "token_type": "bearer",
        "user": public_user(user),
        "expires_in": settings.access_token_expire_minutes * 60,
    }


@router.get("/auth/me", response_model=SessionRead)
def me(user=Depends(current_user)):
    return {**public_user(user), "permissions": sorted(permissions_for(user))}


@router.post("/auth/logout")
def logout(request: Request, db=Depends(get_db, scope="function"), user=Depends(current_user)):
    now = utcnow()
    session = db.get(AuthSession, request.state.auth_session_id)
    session.revoked_at = now
    session.disconnected_at = now
    ed.audit(db, user, "LOGOUT", session.id)
    queue_event(db, "staff.offline", "staff_monitoring", user.id)
    return {"status": "logged_out"}


def revoke_sessions(db, user):
    user.token_version += 1
    db.execute(
        update(AuthSession)
        .where(AuthSession.user_id == user.id, AuthSession.revoked_at.is_(None))
        .values(revoked_at=utcnow())
    )


@router.post("/auth/change-password")
def change_password(payload: ChangePasswordRequest, db=Depends(get_db, scope="function"), user=Depends(current_user)):
    consume_login_attempt(db, f"change-password:{user.id}")
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(400, "CURRENT_PASSWORD_INVALID")
    user.password_hash = hash_password(payload.new_password)
    user.must_change_password = False
    revoke_sessions(db, user)
    ed.audit(db, user, "CHANGE_PASSWORD", user.id)
    return {"status": "changed"}


def reset_throttled(db, key: str, limit: int) -> bool:
    digest = secret_digest(key)
    now = utcnow()
    cutoff = now - timedelta(hours=1)
    insert = pg_insert if db.bind.dialect.name == "postgresql" else sqlite_insert
    statement = insert(PasswordResetThrottle).values(key=digest, attempts=1, started_at=now)
    expired = PasswordResetThrottle.started_at <= cutoff
    statement = statement.on_conflict_do_update(
        index_elements=[PasswordResetThrottle.key],
        set_={
            "attempts": case((expired, 1), else_=PasswordResetThrottle.attempts + 1),
            "started_at": case((expired, now), else_=PasswordResetThrottle.started_at),
        },
    ).returning(PasswordResetThrottle.attempts)
    attempts = db.scalar(statement)
    db.execute(
        delete(PasswordResetThrottle)
        .where(PasswordResetThrottle.started_at < now - timedelta(days=2))
        .execution_options(synchronize_session=False)
    )
    # Keep the counter even if later validation or email delivery fails.
    db.commit()
    return attempts > limit


@router.post("/auth/password-reset/request")
def request_password_reset(payload: ResetEmailRequest, request: Request, db=Depends(get_db, scope="function")):
    generic = {"status": "accepted", "message": "Nếu email có tài khoản, mã xác thực sẽ được gửi đến hộp thư."}
    ip = request.client.host if request.client else "unknown"
    # Browser requests share the Next.js proxy's backend IP; keep this a coarse
    # system-wide guard, while the email-specific limit controls resends.
    if reset_throttled(db, "reset-ip:" + ip, 300) or reset_throttled(db, "reset-email:" + payload.email, 3):
        return generic
    user = db.scalar(select(User).where(User.email == payload.email, User.is_active.is_(True)))
    if user is None:
        return generic
    db.execute(delete(PasswordResetChallenge).where(PasswordResetChallenge.user_id == user.id))
    otp = f"{secrets.randbelow(1_000_000):06d}"
    challenge = PasswordResetChallenge(
        user_id=user.id,
        otp_hash=secret_digest(f"{user.id}:{otp}"),
        expires_at=utcnow() + timedelta(minutes=5),
        attempts=0,
    )
    db.add(challenge)
    db.flush()
    try:
        deliver_email(
            user.email,
            "Mã khôi phục mật khẩu · TriageFlow Khoa Cấp cứu",
            password_reset_email(otp),
        )
    except (OSError, RuntimeError, smtplib.SMTPException):
        # Keep any previously delivered OTP valid if the replacement email failed.
        db.rollback()
    return generic


@router.post("/auth/password-reset/verify")
def verify_reset_otp(payload: VerifyOtpRequest, db=Depends(get_db, scope="function")):
    user = db.scalar(select(User).where(User.email == payload.email, User.is_active.is_(True)))
    challenge = (
        db.scalar(
            select(PasswordResetChallenge)
            .where(PasswordResetChallenge.user_id == user.id)
            .order_by(PasswordResetChallenge.created_at.desc())
            .limit(1)
        )
        if user
        else None
    )
    if not challenge:
        raise HTTPException(400, "OTP_INVALID_OR_EXPIRED")
    attempts = db.scalar(
        update(PasswordResetChallenge)
        .where(
            PasswordResetChallenge.id == challenge.id,
            PasswordResetChallenge.expires_at > utcnow(),
            PasswordResetChallenge.attempts < 5,
            PasswordResetChallenge.verified_token_hash.is_(None),
        )
        .values(attempts=PasswordResetChallenge.attempts + 1)
        .execution_options(synchronize_session=False)
        .returning(PasswordResetChallenge.attempts)
    )
    if attempts is None:
        raise HTTPException(400, "OTP_INVALID_OR_EXPIRED")
    if not equal_digest(f"{user.id}:{payload.otp}", challenge.otp_hash):
        # Persist failed attempts despite the HTTP error response.
        db.commit()
        raise HTTPException(400, "OTP_INVALID_OR_EXPIRED")
    token = secrets.token_urlsafe(32)
    challenge.verified_token_hash = secret_digest(token)
    challenge.verified_until = utcnow() + timedelta(minutes=5)
    challenge.expires_at = utcnow()
    return {"reset_token": token}


@router.post("/auth/password-reset/complete")
def complete_password_reset(payload: CompleteResetRequest, db=Depends(get_db, scope="function")):
    user = db.scalar(select(User).where(User.email == payload.email, User.is_active.is_(True)))
    challenge = (
        db.scalar(
            select(PasswordResetChallenge)
            .where(PasswordResetChallenge.user_id == user.id)
            .order_by(PasswordResetChallenge.created_at.desc())
            .limit(1)
        )
        if user
        else None
    )
    if not challenge or not challenge.verified_token_hash or not challenge.verified_until:
        raise HTTPException(400, "RESET_TOKEN_INVALID_OR_EXPIRED")
    consumed = db.scalar(
        delete(PasswordResetChallenge)
        .where(
            PasswordResetChallenge.id == challenge.id,
            PasswordResetChallenge.verified_token_hash == secret_digest(payload.reset_token),
            PasswordResetChallenge.verified_until > utcnow(),
        )
        .execution_options(synchronize_session=False)
        .returning(PasswordResetChallenge.user_id)
    )
    if consumed is None:
        raise HTTPException(400, "RESET_TOKEN_INVALID_OR_EXPIRED")
    user.password_hash = hash_password(payload.new_password)
    user.must_change_password = False
    revoke_sessions(db, user)
    ed.audit(db, user, "RESET_PASSWORD_EMAIL", user.id)
    return {"status": "changed"}


@router.get("/patients", response_model=list[PatientRead])
def patients(
    search: str = "",
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db=Depends(get_db, scope="function"),
    user=Depends(require("read")),
):
    stmt = select(Patient).order_by(Patient.created_at.desc(), Patient.id).limit(limit).offset(offset)
    if search:
        term = f"%{search[:120]}%"
        stmt = stmt.where(or_(Patient.full_name.ilike(term), Patient.patient_code.ilike(term)))
    rows = [patient_read(p) for p in db.scalars(stmt)]
    ed.audit(db, user, "READ_PATIENT_LIST", user.id, {"limit": limit, "offset": offset, "result_count": len(rows)})
    return rows


@router.post("/patients", status_code=201, response_model=PatientRead)
def create_patient(payload: PatientCreate, db=Depends(get_db, scope="function"), user=Depends(require("intake"))):
    patient = ed.new_patient(db, user, payload)
    db.flush()
    db.refresh(patient)
    return patient_read(patient)


@router.get("/patients/by-code/{patient_code}", response_model=PatientRead)
def patient_by_code(patient_code: str, db=Depends(get_db, scope="function"), user=Depends(require("read"))):
    patient = db.scalar(select(Patient).where(Patient.patient_code == patient_code))
    if not patient:
        raise HTTPException(404, "PATIENT_NOT_FOUND")
    ed.audit(db, user, "READ_PATIENT", patient.id)
    return patient_read(patient)


@router.get("/patients/{patient_id}", response_model=PatientRead)
def patient(patient_id: UUID, db=Depends(get_db, scope="function"), user=Depends(require("read"))):
    patient = db.get(Patient, str(patient_id))
    if not patient:
        raise HTTPException(404, "PATIENT_NOT_FOUND")
    ed.audit(db, user, "READ_PATIENT", patient.id)
    return patient_read(patient)


@router.put("/patients/{patient_id}", response_model=PatientRead)
def update_patient(
    patient_id: UUID, payload: PatientUpdate, db=Depends(get_db, scope="function"), user=Depends(require("intake"))
):
    patient = db.get(Patient, str(patient_id))
    if patient is None:
        raise HTTPException(404, "PATIENT_NOT_FOUND")
    values = payload.model_dump(exclude_unset=True)
    if payload.identity_unknown is False and patient.identity_unknown:
        proposed_name = values.get("full_name")
        if not proposed_name or proposed_name == "Chưa xác định danh tính":
            raise HTTPException(422, "PATIENT_NAME_REQUIRED_TO_IDENTIFY")
    if payload.identity_unknown is True:
        values.update(
            {
                "full_name": "Chưa xác định danh tính",
                "gender": "unknown",
                "date_of_birth": None,
                "phone": None,
                "address": None,
            }
        )

    changes = {}
    for field, value in values.items():
        if field == "identity_unknown" and value is None:
            continue
        if field in {"full_name", "age", "gender"} and value is None:
            raise HTTPException(422, "PATIENT_REQUIRED_FIELD")
        before_value = getattr(patient, field)
        if field == "date_of_birth":
            before_serialized = before_value.isoformat() if before_value else None
            after_serialized = value.isoformat() if value else None
        else:
            before_serialized = before_value
            after_serialized = value
        if before_serialized != after_serialized:
            changes[field] = {
                "before": before_serialized,
                "after": after_serialized,
            }
            setattr(patient, field, value)
    if changes:
        ed.audit(db, user, "UPDATE_PATIENT", patient.id, {"changes": changes})
    db.flush()
    db.refresh(patient)
    return patient_read(patient)


@router.get("/patients/{patient_id}/edit-history")
def patient_edit_history(
    patient_id: UUID,
    limit: int = Query(50, ge=1, le=100),
    db=Depends(get_db, scope="function"),
    user=Depends(require("read")),
):
    patient = db.get(Patient, str(patient_id))
    if patient is None:
        raise HTTPException(404, "PATIENT_NOT_FOUND")
    events = list(
        db.scalars(
            select(AuditLog)
            .where(AuditLog.entity_id == patient.id, AuditLog.action == "UPDATE_PATIENT")
            .order_by(AuditLog.created_at.desc(), AuditLog.id)
            .limit(limit)
        )
    )
    actors = {
        actor.id: actor for actor in db.scalars(select(User).where(User.id.in_({event.user_id for event in events})))
    }
    ed.audit(db, user, "READ_PATIENT_EDIT_HISTORY", patient.id, {"result_count": len(events)})
    return [
        {
            "id": event.id,
            "user_id": event.user_id,
            "user_name": actors[event.user_id].full_name if event.user_id in actors else "Không xác định",
            "user_role": actors[event.user_id].role if event.user_id in actors else None,
            "changes": event.payload.get("changes", {}),
            "created_at": aware(event.created_at).isoformat(),
        }
        for event in events
    ]


def consume_patient_document_request(db, user):
    cutoff = utcnow() - timedelta(hours=1)
    db.execute(delete(OcrRequestEvent).where(OcrRequestEvent.created_at < cutoff))
    count = db.scalar(
        select(func.count())
        .select_from(OcrRequestEvent)
        .where(OcrRequestEvent.user_id == user.id, OcrRequestEvent.created_at >= cutoff)
    )
    if count >= 20:
        raise HTTPException(429, "PATIENT_DOCUMENT_RATE_LIMITED")
    db.add(OcrRequestEvent(user_id=user.id))
    db.flush()


@router.post("/patients/identity-ocr")
async def patient_identity_ocr(
    id_front: UploadFile | None = File(None),
    id_back: UploadFile | None = File(None),
    health_insurance: UploadFile | None = File(None),
    db=Depends(get_db, scope="function"),
    user=Depends(require("intake")),
):
    uploads = [("identity", item) for item in (id_front, id_back) if item] + (
        [("insurance", health_insurance)] if health_insurance else []
    )
    if not uploads:
        raise HTTPException(422, "DOCUMENT_IMAGE_REQUIRED")
    consume_patient_document_request(db, user)
    results = {"identity": [], "insurance": []}
    for expected_type, upload in uploads:
        data = await upload.read(MAX_IMAGE_BYTES + 1)
        try:
            document = await run_in_threadpool(recognize_document, data, expected_type)
        except ValueError as error:
            raise HTTPException(422, str(error)) from None
        except RuntimeError as error:
            detail = str(error)
            status = 503 if detail.startswith("OCR_") else 422
            raise HTTPException(status, detail) from None
        results[expected_type].append(document)
    insurance = max(results["insurance"], key=lambda item: item["confidence"], default=None)
    merged_identity = {}
    for document in sorted(results["identity"], key=lambda item: item["confidence"], reverse=True):
        for key, value in document["fields"].items():
            merged_identity.setdefault(key, value)
    warnings = compare_identity_documents(
        {"fields": merged_identity} if merged_identity else None,
        insurance,
    )
    for item in results["identity"] + results["insurance"]:
        if item["type_mismatch"]:
            warnings.append("Hệ thống nhận diện loại giấy tờ khác với mục tải lên.")
    return {
        "identity": merged_identity,
        "insurance": insurance["fields"] if insurance else {},
        "documents": [
            {
                "document_type": d["document_type"],
                "detected_type": d["detected_type"],
                "confidence": d["confidence"],
                "low_confidence_fields": d["low_confidence_fields"],
                "qr_read": d["qr_read"],
            }
            for group in results.values()
            for d in group
        ],
        "low_confidence_fields": list(
            dict.fromkeys([field for group in results.values() for d in group for field in d["low_confidence_fields"]])
        ),
        "warnings": list(dict.fromkeys(warnings)),
    }


@router.post("/patients/identity-duplicate-check")
def patient_identity_duplicate_check(
    payload: IdentityDuplicateCheck, db=Depends(get_db, scope="function"), user=Depends(require("intake"))
):
    consume_patient_document_request(db, user)
    national_hash = identity_hash(payload.national_id, "national_id")
    insurance_hash = identity_hash(payload.insurance_id, "insurance_id")
    if not national_hash and not insurance_hash:
        return {"duplicate_exists": False}
    duplicate_filters = []
    if national_hash:
        duplicate_filters.append(Patient.national_id_hash == national_hash)
    if insurance_hash:
        duplicate_filters.append(Patient.insurance_id_hash == insurance_hash)
    duplicate = db.scalar(select(Patient.id).where(or_(*duplicate_filters)).limit(1))
    return {"duplicate_exists": duplicate is not None}


@router.get("/patients/{patient_id}/identity-documents")
def patient_identity_documents(
    patient_id: UUID, db=Depends(get_db, scope="function"), user=Depends(require("patient.documents.read"))
):
    patient = db.get(Patient, str(patient_id))
    if patient is None:
        raise HTTPException(404, "PATIENT_NOT_FOUND")
    ed.audit(db, user, "READ_PATIENT_IDENTITY_DOCUMENTS", patient.id)
    return {"identity_documents": decrypt_identity_data(patient.identity_data_enc) if patient.identity_data_enc else {}}


@router.get("/patients/{patient_id}/contact-identities")
def patient_contact_identities(
    patient_id: UUID, db=Depends(get_db, scope="function"), user=Depends(require("patient.documents.read"))
):
    patient = db.get(Patient, str(patient_id))
    if patient is None:
        raise HTTPException(404, "PATIENT_NOT_FOUND")
    ed.audit(db, user, "READ_PATIENT_CONTACT_IDENTITIES", patient.id)
    return {
        "contacts": [
            {
                "name": contact.name,
                "relationship_type": contact.relationship_type,
                "national_id": decrypt_contact_identity_data(contact.identity_data_enc).get("national_id"),
            }
            for contact in patient.contacts
            if contact.identity_data_enc
        ]
    }


@router.post("/emergency-receptions", status_code=201, response_model=ReceptionRead)
def reception(payload: ReceptionCreate, db=Depends(get_db, scope="function"), user=Depends(require("intake"))):
    patient = ed.new_patient(db, user, payload.patient)
    visit = ed.new_visit(
        db,
        user,
        VisitCreate(
            patient_id=patient.id,
            chief_complaint=payload.chief_complaint,
            medical_history=payload.medical_history,
            transport_mode=payload.transport_mode,
        ),
    )
    return {"patient": patient_read(patient), "visit": ed.detail(db, visit.id)}


@router.post("/visits", status_code=201, response_model=VisitDetail)
def create_visit(payload: VisitCreate, db=Depends(get_db, scope="function"), user=Depends(require("intake"))):
    visit = ed.new_visit(db, user, payload)
    return ed.detail(db, visit.id)


@router.get("/visits", response_model=list[VisitRead])
def visits(
    active: bool = False,
    status: Literal["intake", "awaiting_review", "in_treatment", "completed"] | None = None,
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db=Depends(get_db, scope="function"),
    _=Depends(require("read")),
):
    return ed.visit_rows(db, active, limit, offset, status=status)


@router.get("/visits/status-counts", response_model=dict[str, int])
def visit_status_counts(db=Depends(get_db, scope="function"), _=Depends(require("read"))):
    counts = {status: 0 for status in ("intake", "awaiting_review", "in_treatment", "completed")}
    for status, count in db.execute(select(EmergencyVisit.status, func.count()).group_by(EmergencyVisit.status)):
        counts[status] = count
    return counts


@router.get("/visits/by-code/{visit_code}", response_model=VisitDetail)
def visit_by_code(visit_code: str, db=Depends(get_db, scope="function"), user=Depends(require("read"))):
    id = db.scalar(select(EmergencyVisit.id).where(EmergencyVisit.visit_code == visit_code))
    if not id:
        id = db.scalar(
            select(EmergencyVisit.id)
            .join(Patient, EmergencyVisit.patient_id == Patient.id)
            .where(Patient.patient_code == visit_code)
            .order_by(EmergencyVisit.arrival_at.desc())
        )
    if not id:
        raise HTTPException(404, "VISIT_NOT_FOUND")
    result = ed.detail(db, id)
    ed.audit(db, user, "READ_VISIT", id)
    return result


@router.get("/visits/{visit_id}", response_model=VisitDetail)
def visit_detail(visit_id: UUID, db=Depends(get_db, scope="function"), user=Depends(require("read"))):
    result = ed.detail(db, str(visit_id))
    ed.audit(db, user, "READ_VISIT", str(visit_id))
    return result


@router.get("/visits/{visit_id}/triage-assessments", response_model=list[AssessmentRead])
def assessments(visit_id: UUID, db=Depends(get_db, scope="function"), user=Depends(require("read"))):
    result = ed.detail(db, str(visit_id))["assessments"]
    ed.audit(db, user, "READ_ASSESSMENTS", str(visit_id))
    return result


@router.post("/visits/{visit_id}/triage-assessments", status_code=201, response_model=AssessmentRead)
def assessment(
    visit_id: UUID, payload: TriageCreate, db=Depends(get_db, scope="function"), user=Depends(require("triage"))
):
    return ed.assessment_read(ed.new_assessment(db, user, str(visit_id), payload))


@router.post("/triage-assessments/{assessment_id}/esi-prediction", status_code=201, response_model=PredictionRead)
def prediction(assessment_id: UUID, db=Depends(get_db, scope="function"), user=Depends(require("predict"))):
    esi_service.ensure_selected(db)
    return predict_assessment(db, user, str(assessment_id), model=esi_service.snapshot())


@router.post("/ai-predictions/{prediction_id}/clinical-review", status_code=201)
def review_prediction(
    prediction_id: UUID, payload: ReviewCreate, db=Depends(get_db, scope="function"), user=Depends(require("review"))
):
    prediction = db.get(TriagePrediction, str(prediction_id))
    if prediction is None:
        raise HTTPException(404, "PREDICTION_NOT_FOUND")
    return ed.review(db, user, prediction.visit_id, payload, prediction)


@router.post("/visits/{visit_id}/clinical-review", status_code=201)
def manual_review(
    visit_id: UUID, payload: ReviewCreate, db=Depends(get_db, scope="function"), user=Depends(require("review"))
):
    return ed.review(db, user, str(visit_id), payload)


@router.get("/queue", response_model=list[QueueRead])
def queue(limit: int = Query(200, ge=1, le=200), db=Depends(get_db, scope="function"), _=Depends(require("read"))):
    return ed.queue_rows(db, limit)


@router.get("/beds", response_model=list[BedRead])
def beds(db=Depends(get_db, scope="function"), _=Depends(require("read"))):
    latest_esi = (
        select(TriageDecision.final_esi)
        .where(TriageDecision.visit_id == Bed.current_visit_id)
        .order_by(TriageDecision.decided_at.desc(), TriageDecision.id.desc())
        .limit(1)
        .scalar_subquery()
    )
    rows = db.execute(
        select(Bed, EmergencyVisit.visit_code, Patient.full_name, Patient.patient_code, latest_esi)
        .outerjoin(EmergencyVisit, EmergencyVisit.id == Bed.current_visit_id)
        .outerjoin(Patient, Patient.id == EmergencyVisit.patient_id)
        .order_by(Bed.bed_code)
    )
    return [
        {
            "id": b.id,
            "bed_code": b.bed_code,
            "zone": b.zone,
            "resource_type": b.resource_type,
            "status": b.status,
            "visit_id": b.current_visit_id,
            "visit_code": visit_code,
            "patient_name": patient_name,
            "patient_code": patient_code,
            "esi": esi,
        }
        for b, visit_code, patient_name, patient_code, esi in rows
    ]


@router.patch("/beds/{bed_id}")
def bed_status(
    bed_id: UUID, payload: BedUpdate, db=Depends(get_db, scope="function"), user=Depends(require("bed.manage"))
):
    result = db.execute(
        update(Bed).where(Bed.id == str(bed_id), Bed.current_visit_id.is_(None)).values(status=payload.status)
    )
    if result.rowcount != 1:
        raise HTTPException(409, "EMPTY_BED_REQUIRED")
    ed.audit(db, user, "BED_STATUS", str(bed_id), payload.model_dump())
    queue_event(db, "beds.updated", "beds", str(bed_id))
    return {"id": str(bed_id), "status": payload.status}


@router.post("/beds/{bed_id}/assignments", status_code=201)
def assign(bed_id: UUID, payload: BedAssign, db=Depends(get_db, scope="function"), user=Depends(require("bed.assign"))):
    return ed.assign_bed(db, user, str(bed_id), payload.visit_id)


@router.post("/beds/{bed_id}/release")
def release(bed_id: UUID, db=Depends(get_db, scope="function"), user=Depends(require("bed.assign"))):
    return ed.release_bed(db, user, str(bed_id))


@router.post("/beds/{bed_id}/transfer")
def transfer(
    bed_id: UUID,
    payload: BedTransfer,
    db=Depends(get_db, scope="function"),
    user=Depends(require("bed.assign")),
):
    return ed.transfer_bed(db, user, str(bed_id), payload.visit_id, payload.reason)


@router.post("/visits/{visit_id}/complete")
def complete(
    visit_id: UUID,
    payload: CompleteVisit,
    db=Depends(get_db, scope="function"),
    user=Depends(require("visit.complete")),
):
    return ed.complete(db, user, str(visit_id), payload.disposition)


@router.get("/dashboard/metrics")
def metrics(db=Depends(get_db, scope="function"), _=Depends(require("read"))):
    esi_service.ensure_selected(db)
    effective = (
        select(TriageDecision.final_esi)
        .where(TriageDecision.visit_id == EmergencyVisit.id)
        .order_by(TriageDecision.decided_at.desc())
        .limit(1)
        .scalar_subquery()
    )
    distribution = {
        str(k): int(v)
        for k, v in db.execute(
            select(effective, func.count(EmergencyVisit.id))
            .where(EmergencyVisit.status != "completed")
            .group_by(effective)
        )
    }
    queue_times = list(db.scalars(select(QueueEntry.enqueued_at).where(QueueEntry.status == "waiting")))
    waits = [max(0, (utcnow() - aware(t)).total_seconds() / 60) for t in queue_times]
    return {
        "active_visits": db.scalar(
            select(func.count()).select_from(EmergencyVisit).where(EmergencyVisit.status != "completed")
        ),
        "completed_visits": db.scalar(
            select(func.count()).select_from(EmergencyVisit).where(EmergencyVisit.status == "completed")
        ),
        "waiting_queue": len(waits),
        "average_waiting_minutes": round(sum(waits) / len(waits), 1) if waits else 0,
        "available_beds": db.scalar(
            select(func.count()).select_from(Bed).where(Bed.resource_type == "bed", Bed.status == "available")
        ),
        "total_beds": db.scalar(select(func.count()).select_from(Bed).where(Bed.resource_type == "bed")),
        "staff_count": db.scalar(select(func.count()).select_from(User).where(User.is_active.is_(True))),
        "esi_distribution": {str(i): distribution.get(str(i), 0) for i in range(1, 6)},
        "unassessed": distribution.get("None", 0),
        "ai": esi_service.health(),
    }


@router.get("/users", response_model=list[StaffRead])
def users(db=Depends(get_db, scope="function"), _=Depends(require("users.read"))):
    return [staff_user(u) for u in db.scalars(select(User).order_by(User.full_name).limit(200))]


@router.get("/users/catalog")
def staff_catalog(_=Depends(require("users.read"))):
    return CATALOG


@router.get("/users/directory")
def staff_directory(
    q: str = Query("", max_length=120),
    group: str | None = Query(None, max_length=40),
    department: str | None = Query(None, max_length=120),
    profession: str | None = Query(None, max_length=40),
    status: Literal["active", "locked", "pending"] | None = None,
    sort: Literal["asc", "desc"] = "asc",
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db=Depends(get_db, scope="function"),
    _=Depends(require("users.read")),
):
    filters = []
    if q.strip():
        needle = "%" + q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        filters.append(
            or_(
                *[
                    field.ilike(needle, escape="\\")
                    for field in (User.full_name, User.email, User.employee_code, User.phone)
                ]
            )
        )
    if group:
        filters.append(User.professional_role == group if group in ("doctor", "nurse") else User.role == group)
    if profession:
        filters.append(User.professional_role == profession)
    if department:
        filters.append(User.department == department)
    if status:
        filters.append(User.account_status == status)
    total = db.scalar(select(func.count()).select_from(User).where(*filters))
    order = User.full_name.asc() if sort == "asc" else User.full_name.desc()
    rows = db.scalars(select(User).where(*filters).order_by(order, User.id).limit(limit).offset(offset))
    counts = dict(db.execute(select(User.professional_role, func.count()).group_by(User.professional_role)).all())
    system_counts = dict(db.execute(select(User.role, func.count()).group_by(User.role)).all())
    return {
        "items": [staff_user(u) for u in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
        "counts": {
            "doctor": counts.get("doctor", 0),
            "nurse": counts.get("nurse", 0),
            "manager": system_counts.get("manager", 0),
            "admin": system_counts.get("admin", 0),
        },
    }


@router.get("/users/{user_id}", response_model=StaffRead)
def staff_detail(user_id: UUID, db=Depends(get_db, scope="function"), actor=Depends(require("users.read"))):
    user = db.get(User, str(user_id))
    if user is None:
        raise HTTPException(404, "USER_NOT_FOUND")
    ed.audit(db, actor, "READ_STAFF_PROFILE", user.id)
    return staff_user(user, avatar=True)


@router.get("/users/{user_id}/avatar")
def staff_avatar(user_id: UUID, db=Depends(get_db, scope="function"), _=Depends(require("users.read"))):
    value = db.scalar(select(User.avatar_data).where(User.id == str(user_id)))
    if not value:
        raise HTTPException(404, "AVATAR_NOT_FOUND")
    content, mime = decode_avatar(value)
    return Response(
        content, media_type=mime, headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}
    )


@router.post("/users", status_code=201, response_model=StaffRead)
def create_user(payload: UserCreate, db=Depends(get_db, scope="function"), user=Depends(require("users.write"))):
    values = payload.model_dump(exclude_none=True)
    values["email"] = values["email"].lower()
    values.setdefault("professional_role", payload.role if payload.role in ("doctor", "nurse") else "administration")
    values.setdefault("account_status", "active")
    values["employee_code"] = next_employee_code(db)
    password = temporary_password()
    account = User(**validate_profile(values), password_hash=hash_password(password), must_change_password=True)
    db.add(account)
    db.flush()
    try:
        deliver_email(
            account.email,
            "Tài khoản nhân sự · TriageFlow Khoa Cấp cứu",
            account_credentials_email(account.email, password),
        )
    except (OSError, RuntimeError, smtplib.SMTPException):
        raise HTTPException(503, "EMAIL_DELIVERY_FAILED") from None
    ed.audit(db, user, "CREATE_USER", account.id)
    return staff_user(account)


@router.patch("/users/{user_id}", response_model=StaffRead)
def update_user(
    user_id: UUID, payload: UserUpdate, db=Depends(get_db, scope="function"), actor=Depends(require("users.write"))
):
    user = db.get(User, str(user_id))
    if user is None:
        raise HTTPException(404, "USER_NOT_FOUND")
    changes = payload.model_dump(exclude_unset=True)
    if any(
        changes.get(key, "unchanged") is None
        for key in ("full_name", "role", "email", "is_active", "employment_status", "account_status")
    ):
        raise HTTPException(422, "Trường tài khoản bắt buộc không được bỏ trống.")
    changes = validate_profile(changes, user)
    if user.id == actor.id and (changes.get("is_active") is False or changes.get("role", "admin") != "admin"):
        raise HTTPException(409, "CANNOT_REMOVE_OWN_ADMIN_ACCESS")
    if "email" in changes:
        changes["email"] = changes["email"].lower()
    for key, value in changes.items():
        setattr(user, key, value)
    if any(key in changes for key in ("role", "is_active", "account_status", "email")):
        revoke_sessions(db, user)
    ed.audit(db, actor, "UPDATE_USER", user.id, {"fields": sorted(changes)})
    return staff_user(user)


@router.post("/users/{user_id}/reset-password")
def admin_reset_password(user_id: UUID, db=Depends(get_db, scope="function"), actor=Depends(require("users.write"))):
    user = db.get(User, str(user_id))
    if user is None:
        raise HTTPException(404, "USER_NOT_FOUND")
    if user.id == actor.id:
        raise HTTPException(409, "CANNOT_RESET_OWN_PASSWORD")
    password = temporary_password()
    user.password_hash = hash_password(password)
    user.must_change_password = True
    revoke_sessions(db, user)
    db.execute(delete(PasswordResetChallenge).where(PasswordResetChallenge.user_id == user.id))
    try:
        deliver_email(
            user.email,
            "Mật khẩu tạm thời · TriageFlow Khoa Cấp cứu",
            admin_password_reset_email(user.email, password),
        )
    except (OSError, RuntimeError, smtplib.SMTPException):
        raise HTTPException(503, "EMAIL_DELIVERY_FAILED") from None
    ed.audit(db, actor, "ADMIN_RESET_PASSWORD", user.id)
    return {"status": "sent"}


def email_campaign_read(db, campaign):
    counts = dict(
        db.execute(
            select(EmailDelivery.status, func.count())
            .where(EmailDelivery.campaign_id == campaign.id)
            .group_by(EmailDelivery.status)
        ).all()
    )
    return {
        "id": campaign.id,
        "subject": campaign.subject,
        "html_body": campaign.html_body,
        "created_by": db.scalar(select(User.full_name).where(User.id == campaign.created_by)) or "Admin",
        "created_at": campaign.created_at,
        "queued": counts.get("queued", 0),
        "sending": counts.get("sending", 0),
        "sent": counts.get("sent", 0),
        "failed": counts.get("failed", 0),
        "recipients": [
            {
                "id": row.recipient_id,
                "delivery_id": row.id,
                "email": row.recipient_email,
                "status": row.status,
                "error": row.error,
                "queued_at": row.queued_at,
                "sent_at": row.sent_at,
            }
            for row in db.scalars(
                select(EmailDelivery).where(EmailDelivery.campaign_id == campaign.id).order_by(EmailDelivery.queued_at)
            )
        ],
    }


@router.get("/email-campaigns/recipient-count")
def email_recipient_count(
    account_status: Literal["active", "locked", "pending"] | None = None,
    created_after: datetime | None = None,
    created_before: datetime | None = None,
    db=Depends(get_db, scope="function"),
    _=Depends(require("email.manage")),
):
    filters = []
    if account_status:
        filters.append(User.account_status == account_status)
    if created_after:
        filters.append(User.created_at >= created_after)
    if created_before:
        filters.append(User.created_at <= created_before)
    return {"count": db.scalar(select(func.count()).select_from(User).where(*filters))}


@router.post("/email-campaigns", status_code=202)
def create_email_campaign(
    payload: EmailCampaignCreate, db=Depends(get_db, scope="function"), actor=Depends(require("email.manage"))
):
    import re

    if any(character in payload.subject for character in "\r\n\x00"):
        raise HTTPException(422, "INVALID_EMAIL_SUBJECT")
    body = sanitize_email_html(payload.html_body)
    if not body.strip():
        raise HTTPException(422, "EMAIL_BODY_REQUIRED")
    if re.search(r"mật\s*khẩu|password|passcode|otp|mã\s*xác\s*thực", body, re.I):
        raise HTTPException(422, "PASSWORDS_AND_AUTH_CODES_MUST_NOT_BE_SENT_BY_CAMPAIGN")
    if payload.created_after and payload.created_before and payload.created_after > payload.created_before:
        raise HTTPException(422, "INVALID_RECIPIENT_DATE_RANGE")
    if payload.recipient_ids is not None:
        ids = list(dict.fromkeys(str(value) for value in payload.recipient_ids))
        recipients = list(db.scalars(select(User).where(User.id.in_(ids)))) if ids else []
    else:
        filters = []
        if payload.account_status:
            filters.append(User.account_status == payload.account_status)
        if payload.created_after:
            filters.append(User.created_at >= payload.created_after)
        if payload.created_before:
            filters.append(User.created_at <= payload.created_before)
        recipients = list(db.scalars(select(User).where(*filters).order_by(User.email).limit(501)))
    if len(recipients) > 500:
        raise HTTPException(422, "RECIPIENT_LIMIT_EXCEEDED")
    if not recipients:
        raise HTTPException(422, "NO_EMAIL_RECIPIENTS")
    if payload.recipient_ids is not None and len(recipients) != len(ids):
        raise HTTPException(422, "RECIPIENT_NOT_FOUND")
    campaign = EmailCampaign(subject=payload.subject.strip(), html_body=body, created_by=actor.id)
    db.add(campaign)
    db.flush()
    db.add_all(
        [EmailDelivery(campaign_id=campaign.id, recipient_id=row.id, recipient_email=row.email) for row in recipients]
    )
    ed.audit(db, actor, "EMAIL_CAMPAIGN_QUEUED", campaign.id, {"recipient_count": len(recipients)})
    return {"id": campaign.id, "recipient_count": len(recipients), "status": "queued"}


@router.get("/email-campaigns")
def list_email_campaigns(
    q: str = Query("", max_length=120),
    status: Literal["queued", "sending", "sent", "failed"] | None = None,
    from_at: datetime | None = None,
    to_at: datetime | None = None,
    limit: int = Query(30, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db=Depends(get_db, scope="function"),
    _=Depends(require("email.manage")),
):
    stmt = select(EmailCampaign)
    if q.strip():
        stmt = stmt.where(EmailCampaign.subject.ilike(f"%{q.strip()}%"))
    if status:
        stmt = stmt.where(EmailCampaign.id.in_(select(EmailDelivery.campaign_id).where(EmailDelivery.status == status)))
    if from_at:
        stmt = stmt.where(EmailCampaign.created_at >= from_at)
    if to_at:
        stmt = stmt.where(EmailCampaign.created_at <= to_at)
    rows = db.scalars(stmt.order_by(EmailCampaign.created_at.desc()).limit(limit).offset(offset))
    return [email_campaign_read(db, row) for row in rows]


@router.get("/email-campaigns/{campaign_id}")
def get_email_campaign(campaign_id: UUID, db=Depends(get_db, scope="function"), _=Depends(require("email.manage"))):
    campaign = db.get(EmailCampaign, str(campaign_id))
    if campaign is None:
        raise HTTPException(404, "EMAIL_CAMPAIGN_NOT_FOUND")
    return email_campaign_read(db, campaign)


@router.post("/email-campaigns/{campaign_id}/retry-failed", status_code=202)
def retry_failed_email_deliveries(
    campaign_id: UUID, db=Depends(get_db, scope="function"), actor=Depends(require("email.manage"))
):
    campaign = db.get(EmailCampaign, str(campaign_id))
    if campaign is None:
        raise HTTPException(404, "EMAIL_CAMPAIGN_NOT_FOUND")
    result = db.execute(
        update(EmailDelivery)
        .where(EmailDelivery.campaign_id == campaign.id, EmailDelivery.status == "failed")
        .values(status="queued", error=None, queued_at=utcnow())
    )
    ed.audit(db, actor, "EMAIL_CAMPAIGN_RETRY", campaign.id, {"recipient_count": result.rowcount})
    return {"queued": result.rowcount}


@router.get("/users/{user_id}/email-deliveries")
def user_email_deliveries(user_id: UUID, db=Depends(get_db, scope="function"), _=Depends(require("email.manage"))):
    user = db.get(User, str(user_id))
    if user is None:
        raise HTTPException(404, "USER_NOT_FOUND")
    rows = db.execute(
        select(EmailCampaign, EmailDelivery)
        .join(EmailDelivery, EmailDelivery.campaign_id == EmailCampaign.id)
        .where(EmailDelivery.recipient_id == user.id)
        .order_by(EmailDelivery.queued_at.desc())
        .limit(30)
    )
    return [{"campaign_id": c.id, "subject": c.subject, "created_at": d.queued_at, "status": d.status} for c, d in rows]


@router.post("/users/{user_id}/email-deliveries/{campaign_id}/resend", status_code=202)
def resend_email_to_user(
    user_id: UUID, campaign_id: UUID, db=Depends(get_db, scope="function"), actor=Depends(require("email.manage"))
):
    user = db.get(User, str(user_id))
    campaign = db.get(EmailCampaign, str(campaign_id))
    exists = db.scalar(
        select(EmailDelivery.id).where(
            EmailDelivery.campaign_id == str(campaign_id), EmailDelivery.recipient_id == str(user_id)
        )
    )
    if user is None or campaign is None or not exists:
        raise HTTPException(404, "EMAIL_HISTORY_NOT_FOUND")
    clone = EmailCampaign(subject=campaign.subject, html_body=campaign.html_body, created_by=actor.id)
    db.add(clone)
    db.flush()
    db.add(EmailDelivery(campaign_id=clone.id, recipient_id=user.id, recipient_email=user.email))
    ed.audit(db, actor, "EMAIL_RESENT_TO_USER", clone.id, {"recipient_id": user.id})
    return {"id": clone.id, "recipient_count": 1, "status": "queued"}


@router.get("/audit-events")
def audit_events(
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
    user_id: str | None = Query(None, max_length=36),
    actor: str | None = Query(None, max_length=120),
    action: str | None = Query(None, max_length=60),
    entity_id: str | None = Query(None, max_length=36),
    correlation_id: str | None = Query(None, max_length=36),
    from_at: datetime | None = None,
    to_at: datetime | None = None,
    db=Depends(get_db, scope="function"),
    _=Depends(require("audit")),
):
    filters = []
    if user_id:
        filters.append(AuditLog.user_id == user_id)
    if actor:
        actor_term = f"%{actor}%"
        matching_users = select(User.id).where(or_(User.full_name.ilike(actor_term), User.email.ilike(actor_term)))
        filters.append(AuditLog.user_id.in_(matching_users))
    if action:
        filters.append(AuditLog.action.ilike(f"%{action}%"))
    if entity_id:
        filters.append(AuditLog.entity_id == entity_id)
    if correlation_id:
        filters.append(AuditLog.correlation_id == correlation_id)
    if from_at:
        filters.append(AuditLog.created_at >= from_at)
    if to_at:
        filters.append(AuditLog.created_at <= to_at)
    rows = list(
        db.scalars(
            select(AuditLog)
            .where(*filters)
            .order_by(AuditLog.created_at.desc(), AuditLog.id)
            .limit(limit)
            .offset(offset)
        )
    )
    actors = {
        user.id: user.full_name for user in db.scalars(select(User).where(User.id.in_({row.user_id for row in rows})))
    }
    return [
        {
            "id": a.id,
            "action": a.action,
            "entity_id": a.entity_id,
            "user_id": a.user_id,
            "user_name": actors.get(a.user_id, "Không xác định"),
            "payload": a.payload,
            "correlation_id": a.correlation_id,
            "created_at": aware(a.created_at).isoformat(),
        }
        for a in rows
    ]


class ClientErrorReport(BaseModel):
    action: Literal["CONNECTION_ERROR", "CLIENT_TIMEOUT", "API_ERROR"] = "API_ERROR"
    error_code: str = Field(default="BACKEND_UNAVAILABLE", min_length=1, max_length=80)
    status_code: int = Field(default=0, ge=0, le=599)
    method: str = Field(default="GET", min_length=1, max_length=16)
    path: str = Field(default="/", min_length=1, max_length=240)
    message: str = Field(default="", max_length=400)
    technical_detail: str | None = Field(default=None, max_length=400)
    occurred_at: str | None = Field(default=None, max_length=40)


class ClientErrorReportBatch(BaseModel):
    items: list[ClientErrorReport] = Field(min_length=1, max_length=50)


@router.post("/audit-events/client-errors", status_code=201)
def record_client_errors(
    body: ClientErrorReportBatch,
    db=Depends(get_db, scope="function"),
    user=Depends(current_user),
):
    correlation_id = current_request_id()
    for item in body.items:
        payload = build_error_payload(
            method=item.method,
            path=item.path,
            status_code=item.status_code,
            error_code=item.error_code,
            description=item.message or None,
            technical_detail=item.technical_detail,
            source="client",
            occurred_at=item.occurred_at,
        )
        db.add(
            AuditLog(
                user_id=user.id,
                action=item.action,
                entity_id=extract_entity_id(item.path, user.id),
                payload=payload,
                correlation_id=correlation_id,
            )
        )
    return {"recorded": len(body.items)}


@router.get("/notifications")
def notifications(db=Depends(get_db, scope="function"), user=Depends(require("read"))):
    rows = list(db.scalars(select(Notification).order_by(Notification.created_at.desc()).limit(100)))
    if user.role == "doctor":
        ai_active_visits = {
            row.visit_id for row in rows if row.event_key.startswith("ai-review:") and row.status != "resolved"
        }
        rows = [
            row
            for row in rows
            if not row.event_key.startswith("nurse-review:")
            and not (row.event_key.startswith("critical:") and row.visit_id in ai_active_visits)
        ]
    elif user.role == "nurse":
        nurse_review_visits = {row.visit_id for row in rows if row.event_key.startswith("nurse-review:")}
        rows = [
            row
            for row in rows
            if not row.event_key.startswith("ai-review:")
            and not (row.event_key.startswith("critical:") and row.visit_id in nurse_review_visits)
        ]
    visit_ids = {row.visit_id for row in rows}
    visit_details = {
        visit.id: {
            "visit_code": visit.visit_code,
            "patient_name": visit.patient.full_name,
            "patient_code": visit.patient.patient_code,
        }
        for visit in db.scalars(select(EmergencyVisit).where(EmergencyVisit.id.in_(visit_ids)))
    }
    return [
        {
            "id": n.id,
            "title": n.title,
            "visit_id": n.visit_id,
            "visit_code": visit_details.get(n.visit_id, {}).get("visit_code"),
            "patient_name": visit_details.get(n.visit_id, {}).get("patient_name"),
            "patient_code": visit_details.get(n.visit_id, {}).get("patient_code"),
            "event_key": n.event_key,
            "esi": n.esi,
            "reason": n.reason,
            "status": n.status,
            "is_read": n.is_read,
            "created_at": aware(n.created_at).isoformat(),
            "updated_at": aware(n.updated_at).isoformat(),
            "read_at": aware(n.read_at).isoformat() if n.read_at else None,
            "resolved_at": aware(n.resolved_at).isoformat() if n.resolved_at else None,
        }
        for n in rows
    ]


@router.patch("/notifications/{notification_id}/read")
def notification_read(
    notification_id: UUID, db=Depends(get_db, scope="function"), user=Depends(require("notifications.acknowledge"))
):
    note = db.get(Notification, str(notification_id))
    if note is None:
        raise HTTPException(404, "NOTIFICATION_NOT_FOUND")
    note.is_read = True
    note.read_at = utcnow()
    note.updated_at = note.read_at
    if note.status == "active":
        note.status = "read"
    ed.audit(db, user, "READ_NOTIFICATION", note.id)
    queue_event(db, "alerts.updated", "alerts", note.visit_id)
    return {"is_read": True, "status": note.status}


@router.get("/rbac/roles")
def roles(db=Depends(get_db, scope="function"), _=Depends(require("users.read"))):
    return [
        {"code": r.code, "name": r.name, "permissions": sorted(permissions_for(r.code))}
        for r in db.scalars(select(Role))
    ]


@router.get("/health/ai")
def ai_health(db=Depends(get_db, scope="function"), _=Depends(require("read"))):
    esi_service.ensure_selected(db)
    return esi_service.health()


@router.get("/ai/models")
def available_ai_models(db=Depends(get_db, scope="function"), _=Depends(require("model.manage"))):
    esi_service.ensure_selected(db)
    return {"models": model_catalog(), "active_key": esi_service.active_key, "enabled": settings.ai_enabled}


@router.post("/ai/models/upload")
def upload_ai_model(
    file: UploadFile = File(...),
    db=Depends(get_db, scope="function"),
    user=Depends(require("model.manage")),
):
    allowed = {"esi_model_full.joblib": "full", "esi_model_optimized.joblib": "optimized"}
    filename = Path(file.filename or "").name
    model_key = allowed.get(filename)
    if model_key is None:
        raise HTTPException(400, "MODEL_FILE_NAME_INVALID")

    model_path, report_path = model_paths(model_key)
    try:
        report = json.loads(report_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        raise HTTPException(503, "MODEL_REPORT_MISSING") from None

    model_path.parent.mkdir(parents=True, exist_ok=True)
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(
            dir=model_path.parent, prefix=f".{filename}.", suffix=".upload", delete=False
        ) as temp:
            temp_path = Path(temp.name)
            shutil.copyfileobj(file.file, temp, length=1024 * 1024)

        digest = hashlib.sha256(temp_path.read_bytes()).hexdigest()
        if digest != report.get("artifact_sha256"):
            raise HTTPException(400, "MODEL_HASH_MISMATCH")

        temp_path.replace(model_path)
        candidate = ESIModelService(model_path, report_path, model_key)
        candidate.load()
        if candidate.model is None:
            raise HTTPException(400, f"MODEL_INVALID:{candidate.error}")

        esi_service.activate(candidate)
        ed.audit(db, user, "AI_MODEL_UPLOAD", user.id, {"model_key": model_key, "filename": filename, "sha256": digest})
        return {"status": "ready", "model_key": model_key, "health": esi_service.health()}
    finally:
        if temp_path and temp_path.exists():
            temp_path.unlink(missing_ok=True)


@router.patch("/ai/models/active")
def select_ai_model(
    payload: AiModelSelectionUpdate,
    db=Depends(get_db, scope="function"),
    user=Depends(require("model.manage")),
):
    if not settings.ai_enabled:
        raise HTTPException(409, "AI_DISABLED_BY_POLICY")
    esi_service.ensure_selected(db)
    path, report = model_paths(payload.model_key)
    candidate = ESIModelService(path, report, payload.model_key)
    candidate.load()
    if candidate.model is None:
        raise HTTPException(503, f"MODEL_ARTIFACT_UNAVAILABLE:{candidate.error}")
    previous = esi_service.active_key
    selection = db.get(AiModelSelection, "active")
    if selection is None:
        selection = AiModelSelection(id="active", model_key=payload.model_key)
        db.add(selection)
    selection.model_key = payload.model_key
    selection.changed_at = utcnow()
    selection.changed_by = user.id
    if previous != payload.model_key:
        ed.audit(db, user, "AI_MODEL_SWITCH", user.id, {"from": previous, "to": payload.model_key})
    db.commit()
    esi_service.activate(candidate)
    return {"active_key": payload.model_key, "health": esi_service.health()}
