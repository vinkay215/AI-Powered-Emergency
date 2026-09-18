"""Validation and response schemas for emergency patient encounters."""

from datetime import datetime
from enum import Enum
from typing import Annotated, Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, field_validator, model_validator

HeartRate = Annotated[float, Field(ge=30, le=220)]
SystolicBP = Annotated[float, Field(ge=50, le=250)]
DiastolicBP = Annotated[float, Field(ge=30, le=150)]
RespiratoryRate = Annotated[float, Field(ge=8, le=60)]
SpO2 = Annotated[float, Field(ge=50, le=100)]
Temperature = Annotated[float, Field(ge=32.0, le=43.0)]
PainScale = Annotated[int, Field(ge=0, le=10)]


class BiologicalSex(str, Enum):
    male = "Male"
    female = "Female"


class EncounterStatus(str, Enum):
    intake = "intake"
    awaiting_review = "awaiting_review"
    in_treatment = "in_treatment"
    completed = "completed"


class VitalSignsCreate(BaseModel):
    """Complete set of seven vital signs required by inference."""

    heart_rate: HeartRate
    systolic_bp: SystolicBP
    diastolic_bp: DiastolicBP
    respiratory_rate: RespiratoryRate
    spo2: SpO2
    temperature: Temperature
    pain_scale: PainScale

    @field_validator("diastolic_bp")
    @classmethod
    def validate_blood_pressure(cls, value: float, info: ValidationInfo) -> float:
        systolic = info.data.get("systolic_bp")
        if systolic is not None and value >= systolic:
            raise ValueError("Huyết áp tâm trương phải nhỏ hơn huyết áp tâm thu")
        return value


class VitalSignsInput(BaseModel):
    """Partial snapshot accepted at intake; completeness controls AI readiness."""

    heart_rate: HeartRate | None = None
    systolic_bp: SystolicBP | None = None
    diastolic_bp: DiastolicBP | None = None
    respiratory_rate: RespiratoryRate | None = None
    spo2: SpO2 | None = None
    temperature: Temperature | None = None
    pain_scale: PainScale | None = None

    @model_validator(mode="after")
    def validate_blood_pressure(self) -> "VitalSignsInput":
        if (
            self.systolic_bp is not None
            and self.diastolic_bp is not None
            and self.diastolic_bp >= self.systolic_bp
        ):
            raise ValueError("Huyết áp tâm trương phải nhỏ hơn huyết áp tâm thu")
        return self

    def is_complete(self) -> bool:
        return all(value is not None for value in self.model_dump().values())


class PatientCreate(BaseModel):
    medical_record_number: str = Field(min_length=2, max_length=20)
    full_name: str = Field(min_length=2, max_length=100)
    age: int = Field(ge=0, le=120)
    biological_sex: BiologicalSex
    phone: str | None = Field(default=None, max_length=20)
    chronic_comorbidities: str | None = Field(default=None, max_length=2000)

    @field_validator("medical_record_number", "full_name", mode="before")
    @classmethod
    def strip_required_text(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value

    @field_validator("biological_sex", mode="before")
    @classmethod
    def normalize_sex(cls, value: Any) -> Any:
        if isinstance(value, str):
            normalized = value.strip().lower()
            if normalized in {"m", "male", "nam"}:
                return BiologicalSex.male
            if normalized in {"f", "female", "nữ", "nu"}:
                return BiologicalSex.female
        return value


class EncounterCreate(BaseModel):
    patient: PatientCreate
    chief_complaint: str = Field(min_length=2, max_length=255)
    symptom_text: str = Field(min_length=5, max_length=5000)
    vital_signs: VitalSignsInput | None = None

    @field_validator("chief_complaint", "symptom_text", mode="before")
    @classmethod
    def strip_clinical_text(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value


class EncounterUpdate(BaseModel):
    chief_complaint: str | None = Field(default=None, min_length=2, max_length=255)
    symptom_text: str | None = Field(default=None, min_length=5, max_length=5000)
    chronic_comorbidities: str | None = Field(default=None, max_length=2000)
    vital_signs: VitalSignsInput | None = None
    status: EncounterStatus | None = None

    @field_validator("chief_complaint", "symptom_text", mode="before")
    @classmethod
    def strip_optional_text(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value


class PatientResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    medical_record_number: str
    full_name: str
    age: int
    biological_sex: BiologicalSex
    phone: str | None
    chronic_comorbidities: str | None


class VitalSignsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    heart_rate: int | None
    systolic_bp: int | None
    diastolic_bp: int | None
    respiratory_rate: int | None
    spo2: int | None
    temperature: float | None
    pain_scale: int | None
    recorded_at: datetime


class TriagePredictionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    predicted_esi: int
    confidence_score: float | None
    model_version: str | None
    shap_features: dict[str, Any] | None
    predicted_at: datetime


class QueueEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    priority_score: float
    queue_position: int | None
    status: str | None
    enqueued_at: datetime
    updated_at: datetime


class EncounterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    visit_code: str
    patient: PatientResponse
    arrival_time: datetime
    chief_complaint: str
    symptom_text: str
    status: EncounterStatus
    is_ready_for_inference: bool
    vital_signs: list[VitalSignsResponse] = Field(default_factory=list)
    predictions: list[TriagePredictionResponse] = Field(default_factory=list)
    queue_entry: QueueEntryResponse | None = None
    created_at: datetime
    updated_at: datetime
