"""SQLAlchemy mappings for the existing 18-table PostgreSQL schema."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Identity,
    Integer,
    MetaData,
    Numeric,
    SmallInteger,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID as PGUUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


DB_SCHEMA = "ai_emergency_research"
UUID_PK = PGUUID(as_uuid=True)


class Base(DeclarativeBase):
    metadata = MetaData(schema=DB_SCHEMA)


class Role(Base):
    __tablename__ = "roles"
    role_id: Mapped[int] = mapped_column(SmallInteger, Identity(always=True), primary_key=True)
    code: Mapped[str] = mapped_column(String(30), unique=True)
    name: Mapped[str] = mapped_column(String(100))


class User(Base):
    __tablename__ = "users"
    user_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    role_id: Mapped[int] = mapped_column(ForeignKey(f"{DB_SCHEMA}.roles.role_id"))
    display_name: Mapped[str] = mapped_column(String(150))
    status: Mapped[str] = mapped_column(String(20), server_default=text("'active'"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))


class Account(Base):
    __tablename__ = "accounts"
    account_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    user_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"), unique=True)
    username: Mapped[str] = mapped_column(String(80), unique=True)
    password_hash: Mapped[str] = mapped_column(Text)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(20), server_default=text("'active'"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))


class Patient(Base):
    __tablename__ = "patients"
    patient_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    patient_code: Mapped[str] = mapped_column(String(40), unique=True)
    full_name: Mapped[str | None] = mapped_column(String(150))
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    biological_sex: Mapped[str | None] = mapped_column(String(10))
    phone: Mapped[str | None] = mapped_column(String(30))
    address: Mapped[str | None] = mapped_column(Text)
    identity_document_type: Mapped[str | None] = mapped_column(String(30))
    identity_document_number: Mapped[str | None] = mapped_column(String(80))
    ethnicity: Mapped[str | None] = mapped_column(String(100))
    nationality: Mapped[str | None] = mapped_column(String(100))
    occupation: Mapped[str | None] = mapped_column(String(150))
    province_code: Mapped[str | None] = mapped_column(String(20))
    province: Mapped[str | None] = mapped_column(String(120))
    district: Mapped[str | None] = mapped_column(String(120))
    ward_code: Mapped[str | None] = mapped_column(String(20))
    ward: Mapped[str | None] = mapped_column(String(120))
    street: Mapped[str | None] = mapped_column(String(255))
    is_unknown_identity: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    estimated_age: Mapped[int | None] = mapped_column(SmallInteger)
    payment_type: Mapped[str | None] = mapped_column(String(30))
    health_insurance_number: Mapped[str | None] = mapped_column(String(40))
    insurance_provider: Mapped[str | None] = mapped_column(String(150))
    insurance_valid_from: Mapped[date | None] = mapped_column(Date)
    insurance_valid_to: Mapped[date | None] = mapped_column(Date)
    is_deidentified: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    created_by: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))
    updated_by: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))


class EmergencyContact(Base):
    __tablename__ = "emergency_contacts"
    emergency_contact_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    patient_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.patients.patient_id", ondelete="CASCADE"))
    full_name: Mapped[str] = mapped_column(String(150))
    relationship: Mapped[str | None] = mapped_column(String(80))
    phone: Mapped[str] = mapped_column(String(30))
    address: Mapped[str | None] = mapped_column(Text)
    is_primary: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))


class EdVisit(Base):
    __tablename__ = "ed_visits"
    visit_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    visit_code: Mapped[str] = mapped_column(String(40), unique=True)
    patient_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.patients.patient_id"))
    arrived_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    departed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    arrival_method: Mapped[str | None] = mapped_column(String(30))
    encounter_type: Mapped[str] = mapped_column(String(30), server_default=text("'EMERGENCY'"))
    transfer_from_facility: Mapped[str | None] = mapped_column(String(200))
    transfer_from_department: Mapped[str | None] = mapped_column(String(200))
    chief_complaint: Mapped[str | None] = mapped_column(Text)
    department_code: Mapped[str] = mapped_column(String(50), server_default=text("'EMERGENCY'"))
    status: Mapped[str] = mapped_column(String(30), server_default=text("'registered'"))
    disposition: Mapped[str | None] = mapped_column(String(40))
    created_by: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))
    received_by: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))
    updated_by: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))


class TriageAssessment(Base):
    __tablename__ = "triage_assessments"
    assessment_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    visit_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.ed_visits.visit_id"))
    assessment_number: Mapped[int] = mapped_column(Integer)
    assessed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    chief_complaint: Mapped[str] = mapped_column(Text)
    symptom_description: Mapped[str | None] = mapped_column(Text)
    medical_history: Mapped[str | None] = mapped_column(Text)
    pain_score: Mapped[Decimal | None] = mapped_column(Numeric(4, 1))
    consciousness_level: Mapped[str | None] = mapped_column(String(20))
    initial_esi: Mapped[int | None] = mapped_column(SmallInteger)
    ready_for_inference: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    recorded_by: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))


class VitalSign(Base):
    __tablename__ = "vital_signs"
    vital_sign_id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    assessment_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.triage_assessments.assessment_id"))
    measured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    temperature_c: Mapped[Decimal | None] = mapped_column(Numeric(4, 1))
    heart_rate_bpm: Mapped[int | None] = mapped_column(SmallInteger)
    respiratory_rate_bpm: Mapped[int | None] = mapped_column(SmallInteger)
    spo2_percent: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    systolic_bp_mmhg: Mapped[int | None] = mapped_column(SmallInteger)
    diastolic_bp_mmhg: Mapped[int | None] = mapped_column(SmallInteger)
    source: Mapped[str] = mapped_column(String(20))
    validation_status: Mapped[str] = mapped_column(String(30), server_default=text("'valid'"))
    recorded_by: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))


class ModelVersion(Base):
    __tablename__ = "model_versions"
    model_version_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    model_name: Mapped[str] = mapped_column(String(120))
    version: Mapped[str] = mapped_column(String(50))
    algorithm: Mapped[str] = mapped_column(String(80))
    training_dataset: Mapped[str] = mapped_column(String(150))
    dataset_version: Mapped[str | None] = mapped_column(String(50))
    artifact_uri: Mapped[str] = mapped_column(Text)
    artifact_sha256: Mapped[str] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String(20), server_default=text("'draft'"))
    activated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))


class AiPrediction(Base):
    __tablename__ = "ai_predictions"
    prediction_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    assessment_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.triage_assessments.assessment_id"))
    model_version_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.model_versions.model_version_id"))
    status: Mapped[str] = mapped_column(String(20), server_default=text("'requested'"))
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    predicted_esi: Mapped[int | None] = mapped_column(SmallInteger)
    confidence: Mapped[Decimal | None] = mapped_column(Numeric(7, 6))
    input_snapshot: Mapped[dict[str, Any]] = mapped_column(JSONB)
    class_probabilities: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    xai_explanation: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    latency_ms: Mapped[int | None] = mapped_column(Integer)
    error_code: Mapped[str | None] = mapped_column(String(80))
    error_message: Mapped[str | None] = mapped_column(Text)
    
    # Relationship to ModelVersion for easy access
    model: Mapped["ModelVersion"] = relationship("ModelVersion", lazy="joined")
    
    @property
    def model_version(self) -> str | None:
        if self.model:
            return f"{self.model.model_name}-{self.model.version}"
        return None


class ClinicalReview(Base):
    __tablename__ = "clinical_reviews"
    review_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    prediction_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.ai_predictions.prediction_id"), unique=True)
    doctor_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))
    decision: Mapped[str] = mapped_column(String(20))
    final_esi: Mapped[int] = mapped_column(SmallInteger)
    override_reason: Mapped[str | None] = mapped_column(Text)
    reviewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))


class QueuePolicy(Base):
    __tablename__ = "queue_policies"
    policy_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    name: Mapped[str] = mapped_column(String(120))
    version: Mapped[int] = mapped_column(Integer)
    formula_description: Mapped[str] = mapped_column(Text)
    esi_weight: Mapped[Decimal] = mapped_column(Numeric(12, 4))
    waiting_time_weight: Mapped[Decimal] = mapped_column(Numeric(12, 4))
    active: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    effective_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))


class QueueEntry(Base):
    __tablename__ = "queue_entries"
    queue_entry_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    visit_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.ed_visits.visit_id"))
    policy_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.queue_policies.policy_id"))
    effective_esi: Mapped[int | None] = mapped_column(SmallInteger)
    priority_score: Mapped[Decimal | None] = mapped_column(Numeric(18, 6))
    waiting_seconds: Mapped[int] = mapped_column(BigInteger, server_default=text("0"))
    status: Mapped[str] = mapped_column(String(20), server_default=text("'waiting'"))
    entered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reassessment_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    visit: Mapped["EdVisit"] = relationship(lazy="joined")

    @property
    def visit_code(self) -> str:
        return self.visit.visit_code


class EmergencyBed(Base):
    __tablename__ = "emergency_beds"
    bed_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    bed_number: Mapped[str] = mapped_column(String(30), unique=True)
    area: Mapped[str | None] = mapped_column(String(80))
    status: Mapped[str] = mapped_column(String(30), server_default=text("'available'"))
    is_active: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))


class BedAssignment(Base):
    __tablename__ = "bed_assignments"
    assignment_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    bed_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.emergency_beds.bed_id"))
    visit_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.ed_visits.visit_id"))
    status: Mapped[str] = mapped_column(String(20), server_default=text("'reserved'"))
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))
    patient_entered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    patient_left_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    assigned_by: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))
    released_by: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))
    release_note: Mapped[str | None] = mapped_column(Text)


class Alert(Base):
    __tablename__ = "alerts"
    alert_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    visit_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.ed_visits.visit_id"))
    prediction_id: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.ai_predictions.prediction_id"))
    alert_key: Mapped[str] = mapped_column(String(120))
    alert_type: Mapped[str] = mapped_column(String(60))
    severity: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20), server_default=text("'open'"))
    esi_level: Mapped[int | None] = mapped_column(SmallInteger)
    reason: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))
    acknowledged_by: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Notification(Base):
    __tablename__ = "notifications"
    notification_id: Mapped[UUID] = mapped_column(UUID_PK, primary_key=True, server_default=text("gen_random_uuid()"))
    user_id: Mapped[UUID] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))
    alert_id: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.alerts.alert_id", ondelete="SET NULL"))
    visit_id: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.ed_visits.visit_id", ondelete="SET NULL"))
    notification_type: Mapped[str] = mapped_column(String(60))
    title: Mapped[str] = mapped_column(String(200))
    message: Mapped[str] = mapped_column(Text)
    channel: Mapped[str] = mapped_column(String(30))
    status: Mapped[str] = mapped_column(String(20), server_default=text("'pending'"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AuditEvent(Base):
    __tablename__ = "audit_events"
    audit_event_id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("clock_timestamp()"))
    actor_id: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.users.user_id"))
    action: Mapped[str] = mapped_column(String(80))
    entity_type: Mapped[str] = mapped_column(String(80))
    entity_id: Mapped[str | None] = mapped_column(Text)
    visit_id: Mapped[UUID | None] = mapped_column(ForeignKey(f"{DB_SCHEMA}.ed_visits.visit_id"))
    before_state: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    after_state: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
