"""ORM models used by the patient encounter API."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, Numeric, SmallInteger, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Patient(Base):
    __tablename__ = "patients"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    patient_code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(100))
    age: Mapped[int] = mapped_column(SmallInteger)
    gender: Mapped[str] = mapped_column(String(1))
    phone: Mapped[str | None] = mapped_column(String(20))
    chronic_comorbidities: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    encounters: Mapped[list[EmergencyVisit]] = relationship(back_populates="patient")

    @property
    def medical_record_number(self) -> str:
        return self.patient_code

    @property
    def biological_sex(self) -> str:
        return "Male" if self.gender == "M" else "Female"


class EmergencyVisit(Base):
    __tablename__ = "emergency_visits"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    visit_code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    patient_id: Mapped[UUID] = mapped_column(ForeignKey("patients.id"), index=True)
    registered_by: Mapped[UUID | None] = mapped_column(Uuid)
    chief_complaint: Mapped[str] = mapped_column(Text)
    arrival_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, index=True)
    departed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(30), default="intake", index=True)
    disposition: Mapped[str | None] = mapped_column(String(30))
    transport_mode: Mapped[str | None] = mapped_column(String(30))
    is_ready_for_inference: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    patient: Mapped[Patient] = relationship(back_populates="encounters")
    vital_signs: Mapped[list[VitalSign]] = relationship(
        back_populates="encounter", cascade="all, delete-orphan", order_by="VitalSign.recorded_at"
    )
    symptoms: Mapped[list[Symptom]] = relationship(
        back_populates="encounter",
        cascade="all, delete-orphan",
        order_by="Symptom.recorded_at",
    )
    predictions: Mapped[list[TriagePrediction]] = relationship(
        back_populates="encounter", cascade="all, delete-orphan", order_by="TriagePrediction.predicted_at"
    )
    queue_entry: Mapped[QueueEntry | None] = relationship(
        back_populates="encounter", cascade="all, delete-orphan", uselist=False
    )

    @property
    def arrival_time(self) -> datetime:
        return self.arrival_at

    @property
    def symptom_text(self) -> str:
        return self.symptoms[-1].symptom_text if self.symptoms else ""


class VitalSign(Base):
    __tablename__ = "vital_signs"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    visit_id: Mapped[UUID] = mapped_column(ForeignKey("emergency_visits.id", ondelete="CASCADE"), index=True)
    recorded_by: Mapped[UUID | None] = mapped_column(Uuid)
    heart_rate: Mapped[int | None] = mapped_column(SmallInteger)
    respiratory_rate: Mapped[int | None] = mapped_column(SmallInteger)
    systolic_bp: Mapped[int | None] = mapped_column(SmallInteger)
    diastolic_bp: Mapped[int | None] = mapped_column(SmallInteger)
    spo2: Mapped[int | None] = mapped_column(SmallInteger)
    temperature: Mapped[Decimal | None] = mapped_column(Numeric(4, 1))
    pain_score: Mapped[int | None] = mapped_column(SmallInteger)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    encounter: Mapped[EmergencyVisit] = relationship(back_populates="vital_signs")

    @property
    def pain_scale(self) -> int | None:
        return self.pain_score


class Symptom(Base):
    __tablename__ = "symptoms"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    visit_id: Mapped[UUID] = mapped_column(ForeignKey("emergency_visits.id", ondelete="CASCADE"), index=True)
    symptom_text: Mapped[str] = mapped_column(Text)
    severity: Mapped[str | None] = mapped_column(String(20))
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    encounter: Mapped[EmergencyVisit] = relationship(back_populates="symptoms")


class TriagePrediction(Base):
    __tablename__ = "triage_predictions"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    visit_id: Mapped[UUID] = mapped_column(ForeignKey("emergency_visits.id", ondelete="CASCADE"), index=True)
    predicted_esi: Mapped[int] = mapped_column(SmallInteger)
    confidence_score: Mapped[Decimal | None] = mapped_column(Numeric(5, 4))
    model_version: Mapped[str | None] = mapped_column(String(50))
    shap_features: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    predicted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    encounter: Mapped[EmergencyVisit] = relationship(back_populates="predictions")


class QueueEntry(Base):
    __tablename__ = "queue_entries"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    visit_id: Mapped[UUID] = mapped_column(ForeignKey("emergency_visits.id", ondelete="CASCADE"), unique=True)
    priority_score: Mapped[Decimal] = mapped_column(Numeric(10, 4))
    queue_position: Mapped[int | None] = mapped_column(Integer)
    status: Mapped[str | None] = mapped_column(String(20))
    enqueued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    encounter: Mapped[EmergencyVisit] = relationship(back_populates="queue_entry")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    user_id: Mapped[UUID | None] = mapped_column(Uuid)
    action: Mapped[str] = mapped_column(String(100))
    entity_type: Mapped[str | None] = mapped_column(String(50))
    entity_id: Mapped[UUID | None] = mapped_column(Uuid)
    payload: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
