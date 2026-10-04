"""Validated API contracts for ED workflows."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, SecretStr, model_validator


class OrmModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


BiologicalSex = Literal["female", "male", "other", "unknown"]
ArrivalMethod = Literal["walk_in", "ambulance", "referral", "other", "unknown"]
VisitStatus = Literal[
    "registered",
    "triage_in_progress",
    "awaiting_review",
    "queued",
    "in_treatment",
    "discharged",
    "admitted",
    "left",
    "cancelled",
]


class AccountCreate(BaseModel):
    role_code: Literal["administrator", "doctor", "ed_manager", "nurse"]
    display_name: str = Field(min_length=1, max_length=150)
    username: str = Field(min_length=3, max_length=80)
    password: SecretStr = Field(min_length=8)


class AccountRead(OrmModel):
    account_id: UUID
    user_id: UUID
    username: str
    status: str
    last_login_at: datetime | None
    created_at: datetime
    updated_at: datetime


class LoginRequest(BaseModel):
    username: str | None = Field(default=None, max_length=150)
    email: str | None = Field(default=None, max_length=150)
    password: SecretStr = Field(min_length=1)

    @model_validator(mode="after")
    def validate_identifier(self) -> "LoginRequest":
        username = (self.username or "").strip()
        email = (self.email or "").strip()
        if not username and not email:
            raise ValueError("Username or email is required")
        if username and email and username.casefold() != email.casefold():
            raise ValueError("Provide either username or email, not two different identifiers")
        self.username = username or None
        self.email = email or None
        return self

    @property
    def identifier(self) -> str:
        return self.username or self.email or ""


class AuthenticatedUser(BaseModel):
    user_id: UUID
    username: str
    display_name: str
    role: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int = Field(gt=0)
    user: AuthenticatedUser


class EmergencyContactCreate(BaseModel):
    full_name: str = Field(min_length=1, max_length=150)
    relationship: str | None = Field(default=None, max_length=80)
    phone: str = Field(min_length=1, max_length=30)
    address: str | None = None
    is_primary: bool = False


class EmergencyContactRead(EmergencyContactCreate, OrmModel):
    emergency_contact_id: UUID
    patient_id: UUID
    created_at: datetime


class PatientCreate(BaseModel):
    patient_code: str = Field(min_length=1, max_length=40)
    date_of_birth: date | None = None
    biological_sex: BiologicalSex | None = None
    phone: str | None = Field(default=None, max_length=30)
    address: str | None = None
    is_deidentified: bool = False
    emergency_contacts: list[EmergencyContactCreate] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_patient(self) -> "PatientCreate":
        if self.date_of_birth and self.date_of_birth > date.today():
            raise ValueError("Ngày sinh không thể ở trong tương lai")
        if sum(contact.is_primary for contact in self.emergency_contacts) > 1:
            raise ValueError("Bệnh nhân chỉ có thể có tối đa một người liên hệ khẩn cấp chính")
        return self


class PatientRead(OrmModel):
    patient_id: UUID
    patient_code: str
    date_of_birth: date | None
    biological_sex: str | None
    phone: str | None
    address: str | None
    is_deidentified: bool
    created_at: datetime


class EdVisitCreate(BaseModel):
    visit_code: str = Field(min_length=1, max_length=40)
    patient_id: UUID
    arrived_at: datetime
    arrival_method: ArrivalMethod | None = None
    status: VisitStatus = "registered"
    created_by: UUID | None = None


class EdVisitRead(EdVisitCreate, OrmModel):
    visit_id: UUID
    departed_at: datetime | None
    disposition: str | None
    created_at: datetime
    updated_at: datetime


class VitalSignCreate(BaseModel):
    measured_at: datetime
    temperature_c: Decimal | None = Field(default=None, ge=20, le=50)
    heart_rate_bpm: int | None = Field(default=None, ge=0, le=350)
    respiratory_rate_bpm: int | None = Field(default=None, ge=0, le=120)
    spo2_percent: Decimal | None = Field(default=None, ge=0, le=100)
    systolic_bp_mmhg: int | None = Field(default=None, ge=0, le=350)
    diastolic_bp_mmhg: int | None = Field(default=None, ge=0, le=250)
    source: Literal["manual", "device", "integration"] = "manual"
    validation_status: Literal[
        "valid", "confirmed_outlier", "invalid", "incomplete"
    ] = "valid"
    recorded_by: UUID | None = None

    @model_validator(mode="after")
    def validate_blood_pressure(self) -> "VitalSignCreate":
        if (
            self.systolic_bp_mmhg is not None
            and self.diastolic_bp_mmhg is not None
            and self.systolic_bp_mmhg < self.diastolic_bp_mmhg
        ):
            raise ValueError("Huyết áp tâm thu phải lớn hơn hoặc bằng huyết áp tâm trương")
        return self

    @property
    def is_complete_for_inference(self) -> bool:
        """Whether this measured snapshot is safe to send to the current model.

        An assessment may keep partial or explicitly invalid observations for
        clinical history.  They must not make an assessment AI-ready.
        """

        return self.validation_status == "valid" and all(
            value is not None
            for value in (
                self.temperature_c,
                self.heart_rate_bpm,
                self.respiratory_rate_bpm,
                self.spo2_percent,
                self.systolic_bp_mmhg,
                self.diastolic_bp_mmhg,
            )
        )


class VitalSignRead(VitalSignCreate, OrmModel):
    vital_sign_id: int
    assessment_id: UUID


class TriageAssessmentCreate(BaseModel):
    assessment_number: int | None = Field(default=None, gt=0)
    assessed_at: datetime
    chief_complaint: str = Field(min_length=1)
    symptom_description: str | None = None
    medical_history: str | None = None
    pain_score: Decimal | None = Field(default=None, ge=0, le=10)
    consciousness_level: Literal[
        "alert", "voice", "pain", "unresponsive", "unknown"
    ] | None = None
    initial_esi: int | None = Field(default=None, ge=1, le=5)
    ready_for_inference: bool = Field(
        default=False,
        description=(
            "Deprecated client hint. The server derives the stored value from "
            "complete, valid vital-sign snapshots."
        ),
    )
    recorded_by: UUID
    vital_signs: list[VitalSignCreate] = Field(default_factory=list)

    @property
    def is_ready_for_inference(self) -> bool:
        """Return the server-side readiness decision for this assessment."""

        return any(vital.is_complete_for_inference for vital in self.vital_signs)


class TriageAssessmentRead(OrmModel):
    assessment_id: UUID
    visit_id: UUID
    assessment_number: int
    assessed_at: datetime
    chief_complaint: str
    symptom_description: str | None
    medical_history: str | None
    pain_score: Decimal | None
    consciousness_level: str | None
    initial_esi: int | None
    ready_for_inference: bool
    recorded_by: UUID
    created_at: datetime


class ModelVersionCreate(BaseModel):
    model_name: str = Field(min_length=1, max_length=120)
    version: str = Field(min_length=1, max_length=50)
    algorithm: str = Field(min_length=1, max_length=80)
    training_dataset: str = Field(min_length=1, max_length=150)
    dataset_version: str | None = Field(default=None, max_length=50)
    artifact_uri: str = Field(min_length=1)
    artifact_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    status: Literal["draft", "validated", "active", "retired", "failed"] = "draft"
    activated_at: datetime | None = None


class ModelVersionRead(ModelVersionCreate, OrmModel):
    model_version_id: UUID
    created_at: datetime


class AiPredictionCreate(BaseModel):
    model_version_id: UUID
    predicted_esi: int = Field(ge=1, le=5)
    confidence: Decimal = Field(ge=0, le=1)
    input_snapshot: dict[str, Any]
    class_probabilities: dict[str, Any] | None = None
    xai_explanation: dict[str, Any] | None = None
    latency_ms: int | None = Field(default=None, ge=0)
    completed_at: datetime | None = None

    @model_validator(mode="after")
    def require_input_snapshot(self) -> "AiPredictionCreate":
        if not self.input_snapshot:
            raise ValueError("Dự đoán AI yêu cầu bản ghi dữ liệu đầu vào không được rỗng")
        return self


class AiPredictionRead(OrmModel):
    prediction_id: UUID
    assessment_id: UUID
    model_version_id: UUID
    status: str
    requested_at: datetime
    completed_at: datetime | None
    predicted_esi: int | None
    confidence: Decimal | None
    input_snapshot: dict[str, Any]
    class_probabilities: dict[str, Any] | None
    xai_explanation: dict[str, Any] | None
    latency_ms: int | None
    error_code: str | None
    error_message: str | None


class ClinicalReviewCreate(BaseModel):
    doctor_id: UUID
    decision: Literal["confirmed", "overridden"]
    final_esi: int = Field(ge=1, le=5)
    override_reason: str | None = None

    @model_validator(mode="after")
    def validate_override(self) -> "ClinicalReviewCreate":
        reason = (self.override_reason or "").strip()
        if self.decision == "overridden" and len(reason) < 5:
            raise ValueError("Lý do thay đổi kết quả (override) phải có ít nhất 5 ký tự")
        if self.decision == "confirmed" and self.override_reason is not None:
            raise ValueError("Không thể kèm lý do thay đổi khi đã xác nhận kết quả")
        return self


class ClinicalReviewRead(ClinicalReviewCreate, OrmModel):
    review_id: UUID
    prediction_id: UUID
    reviewed_at: datetime


class QueueEntryCreate(BaseModel):
    policy_id: UUID | None = None
    effective_esi: int = Field(ge=1, le=5)
    waiting_seconds: int = Field(default=0, ge=0)
    priority_score: Decimal | None = None
    reassessment_due_at: datetime | None = None


class QueueEntryUpdate(BaseModel):
    status: Literal["waiting", "called", "paused", "in_treatment", "closed", "exception"]
    waiting_seconds: int | None = Field(default=None, ge=0)


class QueueEntryRead(OrmModel):
    queue_entry_id: UUID
    visit_id: UUID
    policy_id: UUID
    effective_esi: int | None
    priority_score: Decimal | None
    waiting_seconds: int
    status: str
    entered_at: datetime
    closed_at: datetime | None
    reassessment_due_at: datetime | None


class BedAssignmentCreate(BaseModel):
    visit_id: UUID
    assigned_by: UUID
    status: Literal["reserved", "occupied"] = "reserved"


class BedAssignmentTransition(BaseModel):
    status: Literal["occupied", "released", "cancelled"]
    actor_id: UUID
    release_note: str | None = None


class EmergencyBedRead(OrmModel):
    bed_id: UUID
    bed_number: str
    area: str | None
    status: str
    is_active: bool
    created_at: datetime
    updated_at: datetime


class BedAssignmentRead(OrmModel):
    assignment_id: UUID
    bed_id: UUID
    visit_id: UUID
    status: str
    assigned_at: datetime
    patient_entered_at: datetime | None
    patient_left_at: datetime | None
    assigned_by: UUID
    released_by: UUID | None
    release_note: str | None


class AlertCreate(BaseModel):
    visit_id: UUID
    prediction_id: UUID | None = None
    alert_key: str = Field(min_length=1, max_length=120)
    alert_type: str = Field(min_length=1, max_length=60)
    severity: Literal["critical", "high", "warning", "info"]
    esi_level: int | None = Field(default=None, ge=1, le=5)
    reason: str = Field(min_length=1)


class AlertRead(AlertCreate, OrmModel):
    alert_id: UUID
    status: str
    created_at: datetime
    acknowledged_by: UUID | None
    acknowledged_at: datetime | None


class NotificationCreate(BaseModel):
    user_id: UUID
    alert_id: UUID | None = None
    visit_id: UUID | None = None
    notification_type: str = Field(min_length=1, max_length=60)
    title: str = Field(min_length=1, max_length=200)
    message: str = Field(min_length=1)
    channel: Literal["websocket", "in_app", "email", "sms"] = "in_app"


class NotificationRead(NotificationCreate, OrmModel):
    notification_id: UUID
    status: str
    created_at: datetime
    delivered_at: datetime | None
    read_at: datetime | None


class UserAdminRead(OrmModel):
    user_id: UUID
    role_id: int
    role_code: str
    display_name: str
    username: str
    status: str
    last_login_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class UserAdminCreate(BaseModel):
    role_code: Literal["administrator", "doctor", "ed_manager", "nurse"]
    display_name: str = Field(min_length=1, max_length=150)
    username: str = Field(min_length=3, max_length=80)
    password: SecretStr = Field(min_length=8)


class UserAdminUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=150)
    role_code: Literal["administrator", "doctor", "ed_manager", "nurse"] | None = None
    status: Literal["active", "disabled"] | None = None
    password: SecretStr | None = Field(default=None, min_length=8)


class EmergencyBedCreate(BaseModel):
    bed_number: str = Field(min_length=1, max_length=30)
    area: str | None = Field(default=None, max_length=80)
    status: Literal["available", "reserved", "occupied", "cleaning", "maintenance", "out_of_service"] = "available"
    is_active: bool = True


class EmergencyBedUpdate(BaseModel):
    bed_number: str | None = Field(default=None, min_length=1, max_length=30)
    area: str | None = Field(default=None, max_length=80)
    status: Literal["available", "reserved", "occupied", "cleaning", "maintenance", "out_of_service"] | None = None
    is_active: bool | None = None


class AuditEventRead(OrmModel):
    audit_event_id: int
    occurred_at: datetime
    actor_id: UUID | None
    action: str
    entity_type: str
    entity_id: str | None
    visit_id: UUID | None
    before_state: dict[str, Any] | None
    after_state: dict[str, Any] | None


class DashboardMetrics(BaseModel):
    total_active_patients: int
    waiting_patients: int
    in_treatment_patients: int
    critical_cases: int
    available_beds: int
    occupied_beds: int
    cleaning_beds: int
    maintenance_beds: int
    total_beds: int
    bed_occupancy_rate: float
    average_waiting_seconds: int
    esi_distribution: dict[int, int]

