"""REST endpoints for the core emergency-department workflows."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.dependencies import get_current_user, get_repository, require_permissions, require_provisioning_key
from app.core.permissions import serialized_permission_catalog, serialized_role_matrix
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
    AuditEventRead,
    AuthenticatedUser,
    BedAssignmentCreate,
    BedAssignmentRead,
    BedAssignmentTransition,
    ClinicalReviewCreate,
    ClinicalReviewRead,
    DashboardMetrics,
    EdVisitCreate,
    EdVisitRead,
    EmergencyBedCreate,
    EmergencyBedRead,
    EmergencyBedUpdate,
    EmergencyContactCreate,
    EmergencyContactRead,
    EmergencyReceptionCreate,
    EmergencyReceptionRead,
    LoginRequest,
    LoginResponse,
    ModelVersionCreate,
    ModelVersionRead,
    NotificationCreate,
    NotificationRead,
    PatientCreate,
    PatientDuplicateCandidate,
    PatientRead,
    QueueEntryCreate,
    QueueEntryRead,
    QueueEntryUpdate,
    TriageAssessmentCreate,
    TriageAssessmentRead,
    UserAdminCreate,
    UserAdminRead,
    UserAdminUpdate,
    VitalSignRead,
    WaitTargetsResponse,
)
from app.schemas.ai_prediction import EsiPredictionResponse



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


@protected_router.post("/patients", response_model=PatientRead, status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_permissions("patient.create"))])
def create_patient(
    payload: PatientCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_patient(payload)


@protected_router.get("/patients", response_model=list[PatientRead], dependencies=[Depends(require_permissions("patient.view"))])
def list_patients(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    search: str | None = Query(default=None),
    repository: EmergencyRepository = Depends(get_repository),
):
    if search:
        return repository.list_patients(limit=limit, offset=offset, search=search)
    return repository.list_patients(limit=limit, offset=offset)


@protected_router.get(
    "/patients/duplicate-check",
    response_model=list[PatientDuplicateCandidate],
    dependencies=[Depends(require_permissions("patient.view"))],
)
def check_patient_duplicates(
    identity_document_number: str | None = Query(default=None, max_length=80),
    full_name: str | None = Query(default=None, max_length=150),
    date_of_birth: date | None = Query(default=None),
    phone: str | None = Query(default=None, max_length=30),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.find_patient_duplicates(
        identity_document_number=identity_document_number,
        full_name=full_name,
        date_of_birth=date_of_birth,
        phone=phone,
    )


@protected_router.get("/patients/{patient_id}", response_model=PatientRead, dependencies=[Depends(require_permissions("patient.view"))])
def get_patient(
    patient_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.get_patient(patient_id)


@protected_router.get(
    "/patients/{patient_id}/emergency-contacts",
    response_model=list[EmergencyContactRead],
    dependencies=[Depends(require_permissions("patient.view"))],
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
    dependencies=[Depends(require_permissions("patient.update"))],
)
def add_patient_contact(
    patient_id: UUID,
    payload: EmergencyContactCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.add_patient_contact(patient_id, payload)


@protected_router.post("/visits", response_model=EdVisitRead, status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_permissions("patient.create"))])
def create_visit(
    payload: EdVisitCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_visit(
        payload.model_copy(update={"created_by": current_user.user_id})
    )


@protected_router.post(
    "/emergency-receptions",
    response_model=EmergencyReceptionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_emergency_reception(
    payload: EmergencyReceptionCreate,
    current_user: AuthenticatedUser = Depends(require_permissions("patient.create")),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_emergency_reception(payload, current_user.user_id)


@protected_router.get("/visits/by-code/{visit_code}", response_model=EdVisitRead, dependencies=[Depends(require_permissions("patient.view"))])
def get_visit_by_code(
    visit_code: str,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.get_visit_by_code(visit_code)


@protected_router.get("/visits/{visit_id}", response_model=EdVisitRead, dependencies=[Depends(require_permissions("patient.view"))])
def get_visit(
    visit_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.get_visit(visit_id)


@protected_router.post(
    "/visits/{visit_id}/triage-assessments",
    response_model=TriageAssessmentRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions("triage.create"))],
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
    dependencies=[Depends(require_permissions("triage.view"))],
)
def list_visit_triage_assessments(
    visit_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_visit_assessments(visit_id)


@protected_router.get(
    "/triage-assessments/{assessment_id}",
    response_model=TriageAssessmentRead,
    dependencies=[Depends(require_permissions("triage.view"))],
)
def get_triage_assessment(
    assessment_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.get_assessment(assessment_id)


@protected_router.get(
    "/triage-assessments/{assessment_id}/vital-signs",
    response_model=list[VitalSignRead],
    dependencies=[Depends(require_permissions("triage.view"))],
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
    dependencies=[Depends(require_permissions("model.manage"))],
)
def create_model_version(
    payload: ModelVersionCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_model_version(payload)


@protected_router.post(
    "/triage-assessments/{assessment_id}/esi-prediction",
    response_model=EsiPredictionResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions("ai.infer"))],
)
def create_esi_prediction(
    assessment_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    if current_user.role not in ("nurse", "doctor"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Role không hợp lệ")
    return repository.create_esi_prediction(assessment_id)


@protected_router.post(
    "/triage-assessments/{assessment_id}/ai-predictions",
    response_model=EsiPredictionResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions("ai.infer"))],
    include_in_schema=False,
)
def create_ai_prediction_legacy(
    assessment_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    if current_user.role not in ("nurse", "doctor"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Role không hợp lệ")
    return repository.create_esi_prediction(assessment_id)


@protected_router.post(
    "/ai-predictions/{prediction_id}/clinical-review",
    response_model=ClinicalReviewRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions("ai.override"))],
)
def create_clinical_review(
    prediction_id: UUID,
    payload: ClinicalReviewCreate,
    current_user: AuthenticatedUser = Depends(require_permissions("ai.override")),
    repository: EmergencyRepository = Depends(get_repository),
):
    safe_payload = payload.model_copy(update={"doctor_id": current_user.user_id})
    return repository.create_review(prediction_id, safe_payload)


@protected_router.post(
    "/visits/{visit_id}/queue",
    response_model=QueueEntryRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions("queue.manage"))],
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


@protected_router.get("/queue", response_model=list[QueueEntryRead], dependencies=[Depends(require_permissions("queue.view"))])
def list_queue(
    limit: int = Query(default=100, ge=1, le=500),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_queue(limit=limit)


@protected_router.patch(
    "/queue/{queue_entry_id}",
    response_model=QueueEntryRead,
    dependencies=[Depends(require_permissions("queue.manage"))],
)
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


@protected_router.get("/beds", response_model=list[EmergencyBedRead], dependencies=[Depends(require_permissions("bed.view"))])
def list_beds(repository: EmergencyRepository = Depends(get_repository)):
    return repository.list_beds()


@protected_router.post(
    "/beds/{bed_id}/assignments",
    response_model=BedAssignmentRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions("bed.assign"))],
)
def assign_bed(
    bed_id: UUID,
    payload: BedAssignmentCreate,
    current_user: AuthenticatedUser = Depends(require_permissions("bed.assign")),
    repository: EmergencyRepository = Depends(get_repository),
):
    safe_payload = payload.model_copy(update={"assigned_by": current_user.user_id})
    return repository.assign_bed(bed_id, safe_payload)


@protected_router.patch(
    "/bed-assignments/{assignment_id}",
    response_model=BedAssignmentRead,
    dependencies=[Depends(require_permissions("bed.transition"))],
)
def transition_bed_assignment(
    assignment_id: UUID,
    payload: BedAssignmentTransition,
    current_user: AuthenticatedUser = Depends(require_permissions("bed.transition")),
    repository: EmergencyRepository = Depends(get_repository),
):
    safe_payload = payload.model_copy(update={"actor_id": current_user.user_id})
    return repository.transition_bed_assignment(assignment_id, safe_payload)


@protected_router.post("/alerts", response_model=AlertRead, status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_permissions("alert.manage"))])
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
    dependencies=[Depends(require_permissions("notification.manage"))],
)
def create_notification(
    payload: NotificationCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_notification(payload)


@protected_router.get(
    "/users",
    response_model=list[UserAdminRead],
    dependencies=[Depends(require_permissions("user.view"))],
)
def list_users(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_users(limit=limit, offset=offset)


@protected_router.post(
    "/users",
    response_model=UserAdminRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions("user.create"))],
)
def create_user(
    payload: UserAdminCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_user_by_admin(payload, admin_id=current_user.user_id)


@protected_router.patch(
    "/users/{user_id}",
    response_model=UserAdminRead,
    dependencies=[Depends(require_permissions("user.update"))],
)
def update_user(
    user_id: UUID,
    payload: UserAdminUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.update_user_by_admin(user_id, payload, admin_id=current_user.user_id)


@protected_router.post(
    "/beds",
    response_model=EmergencyBedRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions("resource.manage"))],
)
def create_bed(
    payload: EmergencyBedCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_bed(payload, admin_id=current_user.user_id)


@protected_router.patch(
    "/beds/{bed_id}",
    response_model=EmergencyBedRead,
    dependencies=[Depends(require_permissions("resource.manage"))],
)
def update_bed(
    bed_id: UUID,
    payload: EmergencyBedUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.update_bed(bed_id, payload, actor_id=current_user.user_id)


@protected_router.get(
    "/audit-events",
    response_model=list[AuditEventRead],
    dependencies=[Depends(require_permissions("audit.view"))],
)
def list_audit_events(
    actor_id: UUID | None = Query(default=None),
    action: str | None = Query(default=None),
    entity_type: str | None = Query(default=None),
    visit_id: UUID | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_audit_events(
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        visit_id=visit_id,
        limit=limit,
        offset=offset,
    )


@protected_router.get(
    "/dashboard/metrics",
    response_model=DashboardMetrics,
    dependencies=[Depends(require_permissions("dashboard.view"))],
)
def get_dashboard_metrics(
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.get_dashboard_metrics()


@protected_router.get(
    "/rbac/roles",
    dependencies=[Depends(require_permissions("rbac.view"))],
)
def list_rbac_roles():
    return serialized_role_matrix()


@protected_router.get(
    "/rbac/permissions",
    dependencies=[Depends(require_permissions("rbac.view"))],
)
def list_rbac_permissions():
    return serialized_permission_catalog()


router.include_router(protected_router)
