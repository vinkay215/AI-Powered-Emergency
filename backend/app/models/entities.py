"""New ED schema derived from business documents, not the former implementation."""

from uuid import uuid4
from datetime import datetime, date
from sqlalchemy import (
    String,
    Text,
    Integer,
    BigInteger,
    Float,
    Boolean,
    DateTime,
    Date,
    ForeignKey,
    JSON,
    CheckConstraint,
    Index,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base, utcnow


def uid():
    return str(uuid4())


class Entity:
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)


class Role(Base):
    __tablename__ = "roles"
    code: Mapped[str] = mapped_column(String(20), primary_key=True)
    name: Mapped[str] = mapped_column(String(80))


class AiModelSelection(Base):
    __tablename__ = "ai_model_selection"
    id: Mapped[str] = mapped_column(String(16), primary_key=True)
    model_key: Mapped[str] = mapped_column(String(30))
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    changed_by: Mapped[str | None] = mapped_column(ForeignKey("users.id"))


class User(Entity, Base):
    __tablename__ = "users"
    __table_args__ = (Index("uq_users_email_lower", text("lower(email)"), unique=True),)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    full_name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(ForeignKey("roles.code"), index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    token_version: Mapped[int] = mapped_column(Integer, default=0)
    must_change_password: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    employee_code: Mapped[str | None] = mapped_column(String(40), nullable=True, unique=True, index=True)
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    gender: Mapped[str | None] = mapped_column(String(20))
    phone: Mapped[str | None] = mapped_column(String(30))
    country: Mapped[str | None] = mapped_column(String(80))
    address: Mapped[str | None] = mapped_column(String(500))
    department: Mapped[str | None] = mapped_column(String(120), index=True)
    professional_role: Mapped[str | None] = mapped_column(String(40), index=True)
    specialty: Mapped[str | None] = mapped_column(String(120))
    job_title: Mapped[str | None] = mapped_column(String(120))
    employment_status: Mapped[str] = mapped_column(String(20), default="working")
    start_date: Mapped[date | None] = mapped_column(Date)
    account_status: Mapped[str] = mapped_column(String(20), default="active")
    avatar_data: Mapped[str | None] = mapped_column(Text)


class Patient(Entity, Base):
    __tablename__ = "patients"
    __table_args__ = (
        CheckConstraint("age >= 0 AND age <= 130"),
        Index(
            "uq_patient_national_id_hash",
            "national_id_hash",
            unique=True,
            sqlite_where=text("national_id_hash IS NOT NULL"),
            postgresql_where=text("national_id_hash IS NOT NULL"),
        ),
        Index(
            "uq_patient_insurance_id_hash",
            "insurance_id_hash",
            unique=True,
            sqlite_where=text("insurance_id_hash IS NOT NULL"),
            postgresql_where=text("insurance_id_hash IS NOT NULL"),
        ),
    )
    patient_code: Mapped[str] = mapped_column(String(30), unique=True)
    full_name: Mapped[str] = mapped_column(String(120), index=True)
    age: Mapped[int] = mapped_column(Integer)
    gender: Mapped[str] = mapped_column(String(10))
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    phone: Mapped[str | None] = mapped_column(String(30))
    address: Mapped[str | None] = mapped_column(String(500))
    identity_unknown: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    identity_data_enc: Mapped[str | None] = mapped_column(Text)
    national_id_hash: Mapped[str | None] = mapped_column(String(64))
    insurance_id_hash: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    contacts: Mapped[list["EmergencyContact"]] = relationship(lazy="selectin")


class AuthSession(Entity, Base):
    __tablename__ = "auth_sessions"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_heartbeat_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_activity_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    disconnected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    device_label: Mapped[str | None] = mapped_column(String(160))


class PasswordResetChallenge(Entity, Base):
    __tablename__ = "password_reset_challenges"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    otp_hash: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    verified_token_hash: Mapped[str | None] = mapped_column(String(64))
    verified_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PasswordResetThrottle(Base):
    __tablename__ = "password_reset_throttles"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    attempts: Mapped[int] = mapped_column(Integer)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class EmailCampaign(Entity, Base):
    __tablename__ = "email_campaigns"
    subject: Mapped[str] = mapped_column(String(250))
    html_body: Mapped[str] = mapped_column(Text)
    created_by: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class EmailDelivery(Entity, Base):
    __tablename__ = "email_deliveries"
    campaign_id: Mapped[str] = mapped_column(ForeignKey("email_campaigns.id", ondelete="CASCADE"), index=True)
    recipient_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    recipient_email: Mapped[str] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(20), default="queued", index=True)
    error: Mapped[str | None] = mapped_column(String(500))
    queued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class OcrRequestEvent(Entity, Base):
    __tablename__ = "ocr_request_events"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class LoginThrottle(Base):
    __tablename__ = "login_throttles"
    __table_args__ = (CheckConstraint("attempts >= 1", name="ck_login_attempts_positive"),)
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    attempts: Mapped[int] = mapped_column(Integer)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class EmergencyContact(Entity, Base):
    __tablename__ = "emergency_contacts"
    patient_id: Mapped[str] = mapped_column(ForeignKey("patients.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(30))
    relationship_type: Mapped[str] = mapped_column(String(60))
    identity_data_enc: Mapped[str | None] = mapped_column(Text)


class EmergencyVisit(Entity, Base):
    __tablename__ = "emergency_visits"
    __table_args__ = (
        CheckConstraint("status IN ('intake','awaiting_review','in_treatment','completed')"),
        CheckConstraint("status <> 'completed' OR (disposition IS NOT NULL AND departed_at IS NOT NULL)"),
    )
    visit_code: Mapped[str] = mapped_column(String(40), unique=True)
    patient_id: Mapped[str] = mapped_column(ForeignKey("patients.id"), index=True)
    registered_by: Mapped[str] = mapped_column(ForeignKey("users.id"))
    chief_complaint: Mapped[str] = mapped_column(Text)
    medical_history: Mapped[str | None] = mapped_column(Text)
    transport_mode: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(30), default="intake", index=True)
    disposition: Mapped[str | None] = mapped_column(String(30))
    arrival_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    departed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    patient: Mapped[Patient] = relationship(lazy="joined")


class TriageAssessment(Entity, Base):
    __tablename__ = "triage_assessments"
    visit_id: Mapped[str] = mapped_column(ForeignKey("emergency_visits.id"), index=True)
    assessed_by: Mapped[str] = mapped_column(ForeignKey("users.id"))
    chief_complaint: Mapped[str] = mapped_column(Text)
    medical_history: Mapped[str | None] = mapped_column(Text)
    consciousness_level: Mapped[str] = mapped_column(String(30), default="unknown")
    symptoms: Mapped[list] = mapped_column(JSON, default=list)
    ready_for_inference: Mapped[bool] = mapped_column(Boolean)
    assessed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    vitals: Mapped[list["VitalSign"]] = relationship(lazy="selectin", order_by="VitalSign.recorded_at")


class VitalSign(Entity, Base):
    __tablename__ = "vital_signs"
    assessment_id: Mapped[str] = mapped_column(ForeignKey("triage_assessments.id"), index=True)
    recorded_by: Mapped[str] = mapped_column(ForeignKey("users.id"))
    heart_rate: Mapped[int | None] = mapped_column(Integer)
    respiratory_rate: Mapped[int | None] = mapped_column(Integer)
    systolic_bp: Mapped[int | None] = mapped_column(Integer)
    diastolic_bp: Mapped[int | None] = mapped_column(Integer)
    spo2: Mapped[float | None] = mapped_column(Float)
    temperature: Mapped[float | None] = mapped_column(Float)
    pain_score: Mapped[int | None] = mapped_column(Integer)
    validation_status: Mapped[str] = mapped_column(String(20))
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class TriagePrediction(Entity, Base):
    __tablename__ = "triage_predictions"
    __table_args__ = (
        CheckConstraint("predicted_esi BETWEEN 1 AND 5"),
        CheckConstraint("confidence_score BETWEEN 0 AND 1"),
    )
    assessment_id: Mapped[str] = mapped_column(ForeignKey("triage_assessments.id"), unique=True)
    visit_id: Mapped[str] = mapped_column(ForeignKey("emergency_visits.id"), index=True)
    predicted_esi: Mapped[int] = mapped_column(Integer)
    confidence_score: Mapped[float] = mapped_column(Float)
    model_version: Mapped[str] = mapped_column(String(120))
    artifact_sha256: Mapped[str] = mapped_column(String(64))
    class_probabilities: Mapped[dict] = mapped_column(JSON)
    xai_explanation: Mapped[dict] = mapped_column(JSON)
    input_snapshot: Mapped[dict] = mapped_column(JSON)
    latency_ms: Mapped[int] = mapped_column(Integer)
    predicted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class TriageDecision(Entity, Base):
    __tablename__ = "triage_decisions"
    __table_args__ = (CheckConstraint("final_esi BETWEEN 1 AND 5"),)
    visit_id: Mapped[str] = mapped_column(ForeignKey("emergency_visits.id"), index=True)
    prediction_id: Mapped[str | None] = mapped_column(ForeignKey("triage_predictions.id"))
    decided_by: Mapped[str] = mapped_column(ForeignKey("users.id"))
    final_esi: Mapped[int] = mapped_column(Integer)
    reason: Mapped[str] = mapped_column(Text)
    decision_type: Mapped[str] = mapped_column(String(20))
    decided_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class QueueEntry(Entity, Base):
    __tablename__ = "queue_entries"
    visit_id: Mapped[str] = mapped_column(ForeignKey("emergency_visits.id"), unique=True)
    status: Mapped[str] = mapped_column(String(20), default="waiting", index=True)
    enqueued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Bed(Entity, Base):
    __tablename__ = "beds"
    __table_args__ = (CheckConstraint("status IN ('available','occupied','cleaning','reserved')"),)
    bed_code: Mapped[str] = mapped_column(String(20), unique=True)
    zone: Mapped[str] = mapped_column(String(30))
    resource_type: Mapped[str] = mapped_column(String(20), default="bed")
    status: Mapped[str] = mapped_column(String(20), default="available")
    current_visit_id: Mapped[str | None] = mapped_column(ForeignKey("emergency_visits.id"), unique=True)


class BedAssignment(Entity, Base):
    __tablename__ = "bed_assignments"
    visit_id: Mapped[str] = mapped_column(ForeignKey("emergency_visits.id"), index=True)
    bed_id: Mapped[str] = mapped_column(ForeignKey("beds.id"), index=True)
    assigned_by: Mapped[str] = mapped_column(ForeignKey("users.id"))
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    released_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    __table_args__ = (
        Index(
            "uq_active_bed",
            "bed_id",
            unique=True,
            sqlite_where=text("released_at IS NULL"),
            postgresql_where=text("released_at IS NULL"),
        ),
        Index(
            "uq_active_visit",
            "visit_id",
            unique=True,
            sqlite_where=text("released_at IS NULL"),
            postgresql_where=text("released_at IS NULL"),
        ),
    )


class Notification(Entity, Base):
    __tablename__ = "notifications"
    visit_id: Mapped[str] = mapped_column(ForeignKey("emergency_visits.id"))
    event_key: Mapped[str] = mapped_column(String(120), unique=True)
    title: Mapped[str] = mapped_column(String(200))
    esi: Mapped[int | None] = mapped_column(Integer)
    reason: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="active", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AuditLog(Entity, Base):
    __tablename__ = "audit_logs"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(String(60))
    entity_id: Mapped[str] = mapped_column(String(36))
    payload: Mapped[dict] = mapped_column(JSON, default=dict)
    correlation_id: Mapped[str | None] = mapped_column(String(36), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class PatientSequence(Base):
    __tablename__ = "patient_sequence"
    name: Mapped[str] = mapped_column(String(50), primary_key=True)
    current_value: Mapped[int] = mapped_column(BigInteger)
