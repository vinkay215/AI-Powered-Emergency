"""REST endpoints for the core emergency-department workflows."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.dependencies import get_repository, require_provisioning_key
from app.repositories import EmergencyRepository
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
)


router = APIRouter(prefix="/api/v1")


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
    return repository.create_account(payload)


@router.post("/auth/login", response_model=AuthenticatedUser)
def login(
    payload: LoginRequest,
    repository: EmergencyRepository = Depends(get_repository),
):
    user = repository.authenticate(
        payload.username, payload.password.get_secret_value()
    )
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )
    return user


@router.post("/patients", response_model=PatientRead, status_code=status.HTTP_201_CREATED)
def create_patient(
    payload: PatientCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_patient(payload)


@router.get("/patients", response_model=list[PatientRead])
def list_patients(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_patients(limit=limit, offset=offset)


@router.get("/patients/{patient_id}", response_model=PatientRead)
def get_patient(
    patient_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.get_patient(patient_id)


@router.get(
    "/patients/{patient_id}/emergency-contacts",
    response_model=list[EmergencyContactRead],
)
def list_patient_contacts(
    patient_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_patient_contacts(patient_id)


@router.post(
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


@router.post("/visits", response_model=EdVisitRead, status_code=status.HTTP_201_CREATED)
def create_visit(
    payload: EdVisitCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_visit(payload)


@router.get("/visits/{visit_id}", response_model=EdVisitRead)
def get_visit(
    visit_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.get_visit(visit_id)


@router.post(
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


@router.get(
    "/triage-assessments/{assessment_id}/vital-signs",
    response_model=list[VitalSignRead],
)
def list_assessment_vitals(
    assessment_id: UUID,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_assessment_vitals(assessment_id)


@router.post(
    "/model-versions",
    response_model=ModelVersionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_model_version(
    payload: ModelVersionCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_model_version(payload)


@router.post(
    "/triage-assessments/{assessment_id}/ai-predictions",
    response_model=AiPredictionRead,
    status_code=status.HTTP_201_CREATED,
)
def create_ai_prediction(
    assessment_id: UUID,
    payload: AiPredictionCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_prediction(assessment_id, payload)


@router.post(
    "/ai-predictions/{prediction_id}/clinical-review",
    response_model=ClinicalReviewRead,
    status_code=status.HTTP_201_CREATED,
)
def create_clinical_review(
    prediction_id: UUID,
    payload: ClinicalReviewCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_review(prediction_id, payload)


@router.post(
    "/visits/{visit_id}/queue",
    response_model=QueueEntryRead,
    status_code=status.HTTP_201_CREATED,
)
def create_queue_entry(
    visit_id: UUID,
    payload: QueueEntryCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_queue_entry(visit_id, payload)


@router.get("/queue", response_model=list[QueueEntryRead])
def list_queue(
    limit: int = Query(default=100, ge=1, le=500),
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.list_queue(limit=limit)


@router.patch("/queue/{queue_entry_id}", response_model=QueueEntryRead)
def update_queue_entry(
    queue_entry_id: UUID,
    payload: QueueEntryUpdate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.update_queue_entry(queue_entry_id, payload)


@router.get("/beds", response_model=list[EmergencyBedRead])
def list_beds(repository: EmergencyRepository = Depends(get_repository)):
    return repository.list_beds()


@router.post(
    "/beds/{bed_id}/assignments",
    response_model=BedAssignmentRead,
    status_code=status.HTTP_201_CREATED,
)
def assign_bed(
    bed_id: UUID,
    payload: BedAssignmentCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.assign_bed(bed_id, payload)


@router.patch(
    "/bed-assignments/{assignment_id}", response_model=BedAssignmentRead
)
def transition_bed_assignment(
    assignment_id: UUID,
    payload: BedAssignmentTransition,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.transition_bed_assignment(assignment_id, payload)


@router.post("/alerts", response_model=AlertRead, status_code=status.HTTP_201_CREATED)
def create_alert(
    payload: AlertCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_alert(payload)


@router.post(
    "/notifications",
    response_model=NotificationRead,
    status_code=status.HTTP_201_CREATED,
)
def create_notification(
    payload: NotificationCreate,
    repository: EmergencyRepository = Depends(get_repository),
):
    return repository.create_notification(payload)
