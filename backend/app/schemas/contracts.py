from datetime import date
import re
import unicodedata
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator, field_validator
from app.services.account_security import strong_password

Password = Annotated[str, StringConstraints(strip_whitespace=False)]
EMAIL_RE = re.compile(
    r"^[A-Za-z0-9](?:[A-Za-z0-9._%+\-]*[A-Za-z0-9])?@(?:[A-Za-z0-9](?:[A-Za-z0-9\-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$"
)


def normalize_person_name(value: str) -> str:
    normalized = " ".join(unicodedata.normalize("NFC", value).split())
    if len(normalized) < 2 or len(normalized) > 120:
        raise ValueError("PATIENT_NAME_INVALID")
    if not all(ch.isalpha() or ch == " " for ch in normalized):
        raise ValueError("PATIENT_NAME_INVALID")
    return normalized


def normalize_email(value: str) -> str:
    normalized = value.strip().lower()
    if len(normalized) > 255 or not EMAIL_RE.fullmatch(normalized) or ".." in normalized:
        raise ValueError("Email không hợp lệ.")
    return normalized


RoleCode = Literal["nurse", "doctor", "manager", "admin", "staff"]
Disposition = Literal["discharged_home", "admitted", "transferred", "left_ama", "deceased"]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, from_attributes=True)


class LoginRequest(Contract):
    username: str = Field(min_length=3, max_length=255)
    password: Password = Field(min_length=1, max_length=256)


class ChangePasswordRequest(Contract):
    current_password: Password = Field(min_length=1, max_length=256)
    new_password: Password = Field(min_length=8, max_length=256)
    confirm_password: Password = Field(min_length=8, max_length=256)

    @model_validator(mode="after")
    def check_password(self):
        if not strong_password(self.new_password) or self.new_password != self.confirm_password:
            raise ValueError(
                "Mật khẩu mới cần ít nhất 8 ký tự, chữ hoa, chữ thường, số, ký tự đặc biệt và xác nhận khớp."
            )
        if self.new_password == self.current_password:
            raise ValueError("Mật khẩu mới phải khác mật khẩu hiện tại.")
        return self


class ResetEmailRequest(Contract):
    email: str = Field(min_length=5, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value):
        return normalize_email(value)


class VerifyOtpRequest(ResetEmailRequest):
    otp: str = Field(pattern=r"^[0-9]{6}$")


class CompleteResetRequest(ResetEmailRequest):
    reset_token: str = Field(min_length=20, max_length=200)
    new_password: Password = Field(min_length=8, max_length=256)
    confirm_password: Password = Field(min_length=8, max_length=256)

    @model_validator(mode="after")
    def check_password(self):
        if not strong_password(self.new_password) or self.new_password != self.confirm_password:
            raise ValueError(
                "Mật khẩu mới cần ít nhất 8 ký tự, chữ hoa, chữ thường, số, ký tự đặc biệt và xác nhận khớp."
            )
        return self


class AiModelSelectionUpdate(Contract):
    model_key: Literal["full", "optimized"]


class ContactInput(Contract):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=3, max_length=30)
    relationship_type: str = Field(max_length=60)
    national_id: str | None = Field(default=None, min_length=9, max_length=12, pattern=r"^[0-9]{9,12}$")


class IdentityDocumentsInput(Contract):
    national_id: str | None = Field(default=None, min_length=9, max_length=12, pattern=r"^[0-9]{9,12}$")
    nationality: str | None = Field(default=None, max_length=100)
    birth_place: str | None = Field(default=None, max_length=250)
    residence: str | None = Field(default=None, max_length=500)
    id_issue_date: date | None = None
    id_expiry_date: date | None = None
    insurance_id: str | None = Field(default=None, min_length=8, max_length=20, pattern=r"^[A-Za-z0-9]+$")
    initial_facility_code: str | None = Field(default=None, max_length=20)
    initial_facility_name: str | None = Field(default=None, max_length=200)
    insurance_valid_until: date | None = None
    continuous_five_year_since: date | None = None


class PatientCreate(Contract):
    full_name: str = Field(min_length=2, max_length=120)
    age: int = Field(ge=0, le=130)
    gender: Literal["M", "F", "other", "unknown"]
    date_of_birth: date | None = None
    phone: str | None = Field(default=None, max_length=30)
    address: str | None = Field(default=None, max_length=500)
    identity_unknown: bool = False
    contacts: list[ContactInput] = Field(default_factory=list, max_length=5)
    identity_documents: IdentityDocumentsInput | None = None

    @model_validator(mode="after")
    def birth_date(self):
        if self.date_of_birth and self.date_of_birth > date.today():
            raise ValueError("Ngày sinh không thể trong tương lai")
        if self.identity_unknown:
            self.full_name = "Chưa xác định danh tính"
            self.gender = "unknown"
            self.date_of_birth = None
            self.phone = None
            self.address = None
            self.identity_documents = None
            if len(self.contacts) != 1:
                raise ValueError("UNKNOWN_PATIENT_GUARDIAN_REQUIRED")
            guardian = self.contacts[0]
            guardian.relationship_type = "Người giám hộ"
            if (
                not guardian.name.strip()
                or not re.fullmatch(r"0[0-9]{9,10}", guardian.phone.strip())
                or not guardian.national_id
            ):
                raise ValueError("UNKNOWN_PATIENT_GUARDIAN_REQUIRED")
        else:
            self.full_name = normalize_person_name(self.full_name)
        return self


class PatientUpdate(Contract):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    age: int | None = Field(default=None, ge=0, le=130)
    gender: Literal["M", "F", "other", "unknown"] | None = None
    date_of_birth: date | None = None
    phone: str | None = Field(default=None, max_length=30)
    address: str | None = Field(default=None, max_length=500)
    identity_unknown: bool | None = None

    @model_validator(mode="after")
    def validate_patient_update(self):
        if not self.model_fields_set:
            raise ValueError("PATIENT_UPDATE_EMPTY")
        if self.date_of_birth and self.date_of_birth > date.today():
            raise ValueError("Ngày sinh không thể trong tương lai")
        if self.identity_unknown:
            self.full_name = "Chưa xác định danh tính"
            self.gender = "unknown"
            self.date_of_birth = None
            self.phone = None
            self.address = None
            self.model_fields_set.update({"full_name", "gender", "date_of_birth", "phone", "address"})
        else:
            if self.full_name is not None:
                self.full_name = normalize_person_name(self.full_name)
            if self.identity_unknown is False and self.date_of_birth is None:
                raise ValueError("PATIENT_DATE_OF_BIRTH_REQUIRED")
        return self


class VisitCreate(Contract):
    patient_id: str
    chief_complaint: str = Field(min_length=2, max_length=2000)
    medical_history: str | None = Field(default=None, max_length=4000)
    transport_mode: Literal["walk-in", "ambulance", "transfer"] = "walk-in"


class ReceptionCreate(Contract):
    patient: PatientCreate
    chief_complaint: str = Field(min_length=2, max_length=2000)
    medical_history: str | None = Field(default=None, max_length=4000)
    transport_mode: Literal["walk-in", "ambulance", "transfer"] = "walk-in"


class IdentityDuplicateCheck(Contract):
    national_id: str | None = Field(default=None, min_length=9, max_length=12, pattern=r"^[0-9]{9,12}$")
    insurance_id: str | None = Field(default=None, min_length=8, max_length=20, pattern=r"^[A-Za-z0-9]+$")


class VitalInput(Contract):
    heart_rate: int | None = Field(default=None, ge=0, le=350)
    respiratory_rate: int | None = Field(default=None, ge=0, le=120)
    systolic_bp: int | None = Field(default=None, ge=0, le=300)
    diastolic_bp: int | None = Field(default=None, ge=0, le=250)
    spo2: float | None = Field(default=None, ge=0, le=100, allow_inf_nan=False)
    temperature: float | None = Field(default=None, ge=20, le=50, allow_inf_nan=False)
    pain_score: int | None = Field(default=None, ge=0, le=10)
    validation_status: Literal["valid", "invalid"] = "valid"

    @model_validator(mode="after")
    def bp_order(self):
        if self.systolic_bp is not None and self.diastolic_bp is not None and self.diastolic_bp > self.systolic_bp:
            raise ValueError("Huyết áp tâm trương phải <= tâm thu")
        return self

    @property
    def complete(self):
        return self.validation_status == "valid" and all(
            getattr(self, field) is not None
            for field in ("heart_rate", "respiratory_rate", "systolic_bp", "diastolic_bp", "spo2", "temperature")
        )


class TriageCreate(Contract):
    chief_complaint: str = Field(default="", max_length=2000)
    medical_history: str | None = Field(default=None, max_length=4000)
    consciousness_level: Literal["alert", "verbal", "pain", "unresponsive", "unknown"] = "unknown"
    symptoms: list[str] = Field(default_factory=list, max_length=30)
    vital_signs: list[VitalInput] = Field(min_length=1, max_length=20)


class ReviewCreate(Contract):
    final_esi: int = Field(ge=1, le=5)
    reason: str = Field(min_length=3, max_length=2000)


class CompleteVisit(Contract):
    disposition: Disposition


class BedAssign(Contract):
    visit_id: str


class BedTransfer(Contract):
    visit_id: str
    reason: str = Field(min_length=3, max_length=500)


class BedUpdate(Contract):
    status: Literal["available", "cleaning", "reserved"]


class StaffProfileInput(Contract):
    date_of_birth: date | None = None
    gender: Literal["M", "F", "other", "unknown"] | None = None
    phone: str | None = Field(default=None, min_length=7, max_length=15, pattern=r"^[0-9]+$")
    country: str | None = Field(default=None, max_length=80)
    address: str | None = Field(default=None, max_length=500)
    department: str | None = Field(default=None, max_length=120)
    professional_role: str | None = Field(default=None, max_length=40)
    specialty: str | None = Field(default=None, max_length=120)
    job_title: str | None = Field(default=None, max_length=120)
    employment_status: Literal["working", "leave", "departed"] | None = None
    start_date: date | None = None
    account_status: Literal["active", "locked", "pending"] | None = None
    avatar_data: str | None = Field(default=None, max_length=350000)


class UserCreate(StaffProfileInput):
    email: str = Field(min_length=5, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    full_name: str = Field(min_length=2, max_length=120)
    role: RoleCode

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value):
        return normalize_email(value)

    @model_validator(mode="after")
    def required_staff_fields(self):
        required = (
            "date_of_birth",
            "country",
            "department",
            "professional_role",
            "specialty",
            "job_title",
            "start_date",
        )
        missing = [field for field in required if not getattr(self, field)]
        if missing:
            raise ValueError("Thiếu thông tin nhân sự bắt buộc: " + ", ".join(missing))
        return self


class UserUpdate(StaffProfileInput):
    role: RoleCode | None = None
    is_active: bool | None = None
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    email: str | None = Field(default=None, min_length=5, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value):
        return normalize_email(value) if value else value
