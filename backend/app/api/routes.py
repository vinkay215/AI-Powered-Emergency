"""REST endpoints for the core emergency-department workflows."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.dependencies import (
    get_current_user,
    get_repository,
    require_doctor,
    require_provisioning_key,
)
from app.core.security import SecurityConfigurationError, create_access_token
from app.realtime import events as realtime_events
from app.realtime.manager import emit_event
from app.repositories import (
    ConflictError,
    EmergencyRepository,
    InvalidStateError,
    ResourceNotFoundError,
)
from app.schemas.emergency import (
    AccountCreate,
    AccountRead,
    AiPredictionCreate,
    AiPredictionRead,
    AlertCreate,
    AlertRead,
    AuthenticatedUser,
    BedAssignmentCreate,
    BedAssignmentRead,
    BedAssignmentTransition,
    ClinicalReviewCreate,
    ClinicalReviewRead,
    EdVisitCreate,
    EdVisitRead,
    EmergencyBedRead,
    EmergencyContactCreate,
    EmergencyContactRead,
    LoginRequest,
    LoginResponse,
    ModelVersionCreate,
    ModelVersionRead,
    NotificationCreate,
    NotificationRead,
    PatientCreate,
    PatientRead,
    QueueEntryCreate,
    QueueEntryRead,
    QueueEntryUpdate,
    TriageAssessmentCreate,
    TriageAssessmentRead,
    VitalSignRead,
    WaitTargetsResponse,
)
from app.services.inference_service import run_inference
from app.services.wait_targets import wait_targets_table


def _number(value) -> float | None:
    return float(value) if value is not None else None


router = APIRouter(prefix="/api/v1")
protected_router = APIRouter(dependencies=[Depends(get_current_user)])


@router.post(
    "/accounts",
    response_model=AccountRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_provisioning_key)],
)
def create_account(
    payload: AccountCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    try:
        return repository.create_account(payload)
    except ResourceNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except ConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Account already exists",
        ) from exc


@router.post("/auth/login", response_model=LoginResponse)
def login(
    payload: LoginRequest,
    repository: EmergencyRepository = Depends(get_repository),
):
    user_data = repository.authenticate(
        payload.identifier, payload.password.get_secret_value()
    )
    if user_data is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Tên đăng nhập/email hoặc mật khẩu không đúng",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = AuthenticatedUser.model_validate(user_data)
    try:
        access_token, expires_in = create_access_token(
            user_id=user.user_id,
            username=user.username,
            role=user.role,
            display_name=user.display_name,
        )
    except SecurityConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="JWT authentication is not configured",
        ) from exc

    return LoginResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=user,
    )


@protected_router.get("/auth/me", response_model=AuthenticatedUser)
def get_authenticated_profile(
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    return current_user


@protected_router.post("/patients", response_model=PatientRead, status_code=status.HTTP_201_CREATED)
def create_patient(
    payload: PatientCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_patient(payload)


@protected_router.get("/patients", response_model=list[PatientRead])
def list_patients(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_patients(limit=limit, offset=offset)


@protected_router.get("/patients/{patient_id}", response_model=PatientRead)
def get_patient(
    patient_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.get_patient(patient_id)


@protected_router.get(
    "/patients/{patient_id}/emergency-contacts",
    response_model=list[EmergencyContactRead],
)
def list_patient_contacts(
    patient_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_patient_contacts(patient_id)


@protected_router.post(
    "/patients/{patient_id}/emergency-contacts",
    response_model=EmergencyContactRead,
    status_code=status.HTTP_201_CREATED,
)
def add_patient_contact(
    patient_id: UUID,
    payload: EmergencyContactCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.add_patient_contact(patient_id, payload)


@protected_router.post("/visits", response_model=EdVisitRead, status_code=status.HTTP_201_CREATED)
def create_visit(
    payload: EdVisitCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_visit(payload)


@protected_router.get("/visits/{visit_id}", response_model=EdVisitRead)
def get_visit(
    visit_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.get_visit(visit_id)


@protected_router.post(
    "/visits/{visit_id}/triage-assessments",
    response_model=TriageAssessmentRead,
    status_code=status.HTTP_201_CREATED,
)
def create_triage_assessment(
    visit_id: UUID,
    payload: TriageAssessmentCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_assessment(visit_id, payload)


@protected_router.get(
    "/visits/{visit_id}/triage-assessments",
    response_model=list[TriageAssessmentRead],
)
def list_visit_triage_assessments(
    visit_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_visit_assessments(visit_id)


@protected_router.get(
    "/triage-assessments/{assessment_id}",
    response_model=TriageAssessmentRead,
)
def get_triage_assessment(
    assessment_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.get_assessment(assessment_id)


@protected_router.get(
    "/triage-assessments/{assessment_id}/vital-signs",
    response_model=list[VitalSignRead],
)
def list_assessment_vitals(
    assessment_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_assessment_vitals(assessment_id)


@protected_router.post(
    "/model-versions",
    response_model=ModelVersionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_model_version(
    payload: ModelVersionCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_model_version(payload)


@protected_router.post(
    "/triage-assessments/{assessment_id}/ai-predictions",
    response_model=AiPredictionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_ai_prediction(
    assessment_id: UUID,
    payload: AiPredictionCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    prediction = repository.create_prediction(assessment_id, payload)
    assessment = repository.get_assessment(assessment_id)
    emit_event(
        realtime_events.PREDICTION_READY,
        realtime_events.prediction_ready_payload(
            visit_id=assessment.visit_id,
            esi=prediction.predicted_esi,
            confidence=prediction.confidence,
            assessment_id=assessment_id,
            prediction_id=prediction.prediction_id,
        ),
    )
    return prediction


@protected_router.post(
    "/triage-assessments/{assessment_id}/infer",
    response_model=AiPredictionRead,
    status_code=status.HTTP_201_CREATED,
)
def infer_esi(
    assessment_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    """Run server-side ESI inference and persist the AI prediction."""
    assessment, vitals = repository.get_assessment_with_vitals(assessment_id)
    if not assessment.ready_for_inference:
        raise InvalidStateError(
            "A complete, valid vital-sign snapshot is required before AI inference"
        )
    if not vitals:
        raise InvalidStateError("No vital signs were recorded for this assessment")

    latest = max(vitals, key=lambda vital: vital.measured_at)
    model_version = repository.get_latest_active_model_version()
    result = run_inference(
        chief_complaint=assessment.chief_complaint,
        vital_signs={
            "temperature_c": _number(latest.temperature_c),
            "heart_rate_bpm": latest.heart_rate_bpm,
            "respiratory_rate_bpm": latest.respiratory_rate_bpm,
            "spo2_percent": _number(latest.spo2_percent),
            "systolic_bp_mmhg": latest.systolic_bp_mmhg,
            "diastolic_bp_mmhg": latest.diastolic_bp_mmhg,
        },
        pain_score=_number(assessment.pain_score),
        consciousness_level=assessment.consciousness_level,
    )
    prediction = repository.create_prediction(
        assessment_id,
        AiPredictionCreate(
            model_version_id=model_version.model_version_id,
            predicted_esi=result.predicted_esi,
            confidence=result.confidence,
            input_snapshot=result.input_snapshot,
            class_probabilities=result.class_probabilities,
            xai_explanation=result.xai_explanation,
            latency_ms=result.latency_ms,
        ),
    )
    emit_event(
        realtime_events.PREDICTION_READY,
        realtime_events.prediction_ready_payload(
            visit_id=assessment.visit_id,
            esi=prediction.predicted_esi,
            confidence=prediction.confidence,
            assessment_id=assessment_id,
            prediction_id=prediction.prediction_id,
        ),
    )
    return prediction


@protected_router.post(
    "/ai-predictions/{prediction_id}/clinical-review",
    response_model=ClinicalReviewRead,
    status_code=status.HTTP_201_CREATED,
)
def create_clinical_review(
    prediction_id: UUID,
    payload: ClinicalReviewCreate,
    current_user: AuthenticatedUser = Depends(require_doctor),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_review(prediction_id, payload)


@protected_router.post(
    "/visits/{visit_id}/queue",
    response_model=QueueEntryRead,
    status_code=status.HTTP_201_CREATED,
)
def create_queue_entry(
    visit_id: UUID,
    payload: QueueEntryCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    entry = repository.create_queue_entry(visit_id, payload)
    emit_event(
        realtime_events.QUEUE_UPDATED,
        realtime_events.queue_updated_payload(visit_id=entry.visit_id),
    )
    return entry


@protected_router.get("/queue/wait-targets", response_model=WaitTargetsResponse)
def get_queue_wait_targets():
    """Per-ESI wait-time targets and the at-risk threshold."""
    return wait_targets_table()


@protected_router.get("/queue", response_model=list[QueueEntryRead])
def list_queue(
    limit: int = Query(default=100, ge=1, le=500),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_queue(limit=limit)


@protected_router.patch("/queue/{queue_entry_id}", response_model=QueueEntryRead)
def update_queue_entry(
    queue_entry_id: UUID,
    payload: QueueEntryUpdate,
    repository: EmergencyRepository = Depends(get_repository),
):
    entry = repository.update_queue_entry(queue_entry_id, payload)
    emit_event(
        realtime_events.QUEUE_UPDATED,
        realtime_events.queue_updated_payload(visit_id=entry.visit_id),
    )
    return entry


@protected_router.get("/beds", response_model=list[EmergencyBedRead])
def list_beds(repository: EmergencyRepository = Depends(get_repository)):
    return repository.list_beds()


@protected_router.post(
    "/beds/{bed_id}/assignments",
    response_model=BedAssignmentRead,
    status_code=status.HTTP_201_CREATED,
)
def assign_bed(
    bed_id: UUID,
    payload: BedAssignmentCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    assignment = repository.assign_bed(bed_id, payload)
    emit_event(
        realtime_events.BED_UPDATED,
        realtime_events.bed_updated_payload(
            bed_id=assignment.bed_id, visit_id=assignment.visit_id
        ),
    )
    return assignment


@protected_router.patch(
    "/bed-assignments/{assignment_id}", response_model=BedAssignmentRead
)
def transition_bed_assignment(
    assignment_id: UUID,
    payload: BedAssignmentTransition,
    repository: EmergencyRepository = Depends(get_repository),
):
    assignment = repository.transition_bed_assignment(assignment_id, payload)
    emit_event(
        realtime_events.BED_UPDATED,
        realtime_events.bed_updated_payload(
            bed_id=assignment.bed_id, visit_id=assignment.visit_id
        ),
    )
    return assignment


@protected_router.post("/alerts", response_model=AlertRead, status_code=status.HTTP_201_CREATED)
def create_alert(
    payload: AlertCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    alert = repository.create_alert(payload)
    emit_event(
        realtime_events.ALERT_NEW,
        realtime_events.alert_payload(
            visit_id=alert.visit_id,
            esi=alert.esi_level,
            severity=alert.severity,
            title=alert.alert_type,
            message=alert.reason,
        ),
    )
    return alert


@protected_router.post(
    "/notifications",
    response_model=NotificationRead,
    status_code=status.HTTP_201_CREATED,
)
def create_notification(
    payload: NotificationCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_notification(payload)


router.include_router(protected_router)
