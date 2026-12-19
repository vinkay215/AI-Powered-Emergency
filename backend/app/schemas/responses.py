"""Explicit output schemas for OpenAPI and response validation."""

from datetime import datetime, date
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field
from app.schemas.contracts import ContactInput, VitalInput, RoleCode


class ReadModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserRead(ReadModel):
    id: str
    email: str
    full_name: str
    role: RoleCode
    is_active: bool
    gender: str | None = None
    professional_role: str | None = None
    avatar_present: bool = False
    must_change_password: bool = False


class SessionRead(UserRead):
    permissions: list[str]


class StaffRead(UserRead):
    employee_code: str | None
    date_of_birth: date | None
    gender: str | None
    phone: str | None
    country: str | None
    address: str | None
    department: str | None
    professional_role: str | None
    specialty: str | None
    job_title: str | None
    employment_status: str
    start_date: date | None
    account_status: str
    avatar_present: bool
    avatar_data: str | None = None


class LoginResponse(ReadModel):
    access_token: str
    token_type: Literal["bearer"]
    user: UserRead
    expires_in: int = Field(gt=0)


class PatientRead(ReadModel):
    id: str
    patient_code: str
    full_name: str
    age: int
    gender: str
    date_of_birth: date | None
    phone: str | None
    address: str | None
    identity_unknown: bool
    contacts: list[ContactInput]


class VitalRead(VitalInput):
    id: str
    recorded_at: datetime


class AssessmentRead(ReadModel):
    id: str
    visit_id: str
    chief_complaint: str
    medical_history: str | None
    consciousness_level: str
    symptoms: list[str]
    ready_for_inference: bool
    assessed_at: datetime
    vital_signs: list[VitalRead]


class Probabilities(ReadModel):
    esi_1: float = Field(ge=0, le=1)
    esi_2: float = Field(ge=0, le=1)
    esi_3: float = Field(ge=0, le=1)
    esi_4: float = Field(ge=0, le=1)
    esi_5: float = Field(ge=0, le=1)


class PredictionRead(ReadModel):
    prediction_id: str
    assessment_id: str
    visit_id: str
    predicted_esi: int = Field(ge=1, le=5)
    confidence: float = Field(ge=0, le=1)
    class_probabilities: Probabilities
    model_version: str
    artifact_sha256: str
    xai_explanation: dict[str, Any]
    input_snapshot: dict[str, Any]
    latency_ms: int = Field(ge=0)
    predicted_at: datetime
    research_only: bool


class VisitRead(ReadModel):
    id: str
    visit_code: str
    patient_id: str
    patient_name: str
    patient_code: str | None = None
    chief_complaint: str
    medical_history: str | None = None
    status: str
    arrival_at: datetime
    disposition: str | None
    bed_code: str | None
    ai_esi: int | None = None
    final_esi: int | None = None


class VisitDetail(VisitRead):
    assessments: list[AssessmentRead]
    predictions: list[PredictionRead]
    reviews: list[dict[str, Any]]


class ReceptionRead(ReadModel):
    patient: PatientRead
    visit: VisitDetail


class QueueRead(ReadModel):
    id: str
    visit_id: str
    visit_code: str
    patient_name: str
    patient_code: str | None = None
    esi: int | None
    esi_source: str
    priority_score: float
    queue_position: int
    waiting_minutes: int
    status: str
    bed_code: str | None = None


class BedRead(ReadModel):
    id: str
    bed_code: str
    zone: str
    resource_type: str
    status: str
    visit_id: str | None
    visit_code: str | None = None
    patient_name: str | None = None
    patient_code: str | None = None
    esi: int | None = None
