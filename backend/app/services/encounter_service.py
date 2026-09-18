"""Transactional business logic for emergency encounters."""

import logging
from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.models import AuditLog, EmergencyVisit, Patient, Symptom, VitalSign
from app.schemas.encounter import EncounterCreate, EncounterUpdate, VitalSignsInput

logger = logging.getLogger(__name__)

def _visit_code(now: datetime) -> str:
    return f"ED-{now:%Y%m%d}-{uuid4().hex[:8].upper()}"


def _gender_code(biological_sex: str) -> str:
    return "M" if biological_sex == "Male" else "F"


def _snapshot_values(
    data: VitalSignsInput, previous: VitalSign | None = None
) -> dict[str, int | Decimal | None]:
    values: dict[str, int | Decimal | None] = {
        "heart_rate": previous.heart_rate if previous else None,
        "systolic_bp": previous.systolic_bp if previous else None,
        "diastolic_bp": previous.diastolic_bp if previous else None,
        "respiratory_rate": previous.respiratory_rate if previous else None,
        "spo2": previous.spo2 if previous else None,
        "temperature": previous.temperature if previous else None,
        "pain_score": previous.pain_score if previous else None,
    }
    supplied = data.model_dump(exclude_unset=True)
    for field, value in supplied.items():
        target = "pain_score" if field == "pain_scale" else field
        if value is None:
            values[target] = None
        elif field == "temperature":
            values[target] = Decimal(str(round(value, 1)))
        else:
            values[target] = int(round(value))
    return values


def _is_complete(vital_sign: VitalSign | None) -> bool:
    if vital_sign is None:
        return False
    return all(
        value is not None
        for value in (
            vital_sign.heart_rate,
            vital_sign.systolic_bp,
            vital_sign.diastolic_bp,
            vital_sign.respiratory_rate,
            vital_sign.spo2,
            vital_sign.temperature,
            vital_sign.pain_score,
        )
    )


class EncounterService:
    @staticmethod
    def _query():
        return select(EmergencyVisit).options(
            selectinload(EmergencyVisit.patient),
            selectinload(EmergencyVisit.vital_signs),
            selectinload(EmergencyVisit.symptoms),
            selectinload(EmergencyVisit.predictions),
            selectinload(EmergencyVisit.queue_entry),
        )

    @classmethod
    def create_patient_encounter(
        cls, db: Session, data: EncounterCreate, nurse_id: UUID
    ) -> EmergencyVisit:
        now = datetime.now(timezone.utc)
        try:
            patient = db.scalar(
                select(Patient).where(
                    Patient.patient_code == data.patient.medical_record_number
                )
            )
            if patient is None:
                patient = Patient(
                    patient_code=data.patient.medical_record_number,
                    full_name=data.patient.full_name,
                    age=data.patient.age,
                    gender=_gender_code(data.patient.biological_sex.value),
                    phone=data.patient.phone,
                    chronic_comorbidities=data.patient.chronic_comorbidities,
                )
                db.add(patient)
                db.flush()
            else:
                patient.full_name = data.patient.full_name
                patient.age = data.patient.age
                patient.gender = _gender_code(data.patient.biological_sex.value)
                if data.patient.phone is not None:
                    patient.phone = data.patient.phone
                if data.patient.chronic_comorbidities is not None:
                    patient.chronic_comorbidities = data.patient.chronic_comorbidities

            encounter = EmergencyVisit(
                visit_code=_visit_code(now),
                patient_id=patient.id,
                registered_by=nurse_id,
                chief_complaint=data.chief_complaint,
                arrival_at=now,
                status="intake",
                is_ready_for_inference=False,
            )
            db.add(encounter)
            db.flush()
            encounter.symptoms.append(Symptom(symptom_text=data.symptom_text))

            latest_vitals: VitalSign | None = None
            if data.vital_signs is not None and data.vital_signs.model_fields_set:
                latest_vitals = VitalSign(
                    visit_id=encounter.id,
                    recorded_by=nurse_id,
                    recorded_at=now,
                    **_snapshot_values(data.vital_signs),
                )
                encounter.vital_signs.append(latest_vitals)
            encounter.is_ready_for_inference = _is_complete(latest_vitals)

            db.add(
                AuditLog(
                    user_id=nurse_id,
                    action="encounter.created",
                    entity_type="emergency_visit",
                    entity_id=encounter.id,
                    payload=data.model_dump(mode="json", exclude_none=True),
                )
            )
            db.commit()
            return cls.get_encounter_by_id(db, encounter.id)
        except SQLAlchemyError as exc:
            db.rollback()
            logger.exception("Unable to create emergency encounter")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Không thể lưu ca tiếp nhận. Vui lòng thử lại.",
            ) from exc

    @classmethod
    def get_encounter_by_id(cls, db: Session, encounter_id: UUID) -> EmergencyVisit:
        encounter = db.scalar(cls._query().where(EmergencyVisit.id == encounter_id))
        if encounter is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy thông tin ca bệnh cấp cứu",
            )
        return encounter

    @classmethod
    def update_encounter(
        cls, db: Session, encounter_id: UUID, data: EncounterUpdate, user_id: UUID
    ) -> EmergencyVisit:
        encounter = cls.get_encounter_by_id(db, encounter_id)
        if data.status is not None and data.status.value == "completed":
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Hoàn tất ca bệnh phải thực hiện qua quy trình disposition",
            )

        changes = data.model_dump(mode="json", exclude_unset=True)
        try:
            if data.chief_complaint is not None:
                encounter.chief_complaint = data.chief_complaint
            if data.symptom_text is not None:
                encounter.symptoms.append(Symptom(symptom_text=data.symptom_text))
            if "chronic_comorbidities" in data.model_fields_set:
                encounter.patient.chronic_comorbidities = data.chronic_comorbidities
            if data.status is not None:
                encounter.status = data.status.value

            latest = encounter.vital_signs[-1] if encounter.vital_signs else None
            if data.vital_signs is not None and data.vital_signs.model_fields_set:
                latest = VitalSign(
                    visit_id=encounter.id,
                    recorded_by=user_id,
                    recorded_at=datetime.now(timezone.utc),
                    **_snapshot_values(data.vital_signs, latest),
                )
                encounter.vital_signs.append(latest)
            encounter.is_ready_for_inference = _is_complete(latest)
            encounter.updated_at = datetime.now(timezone.utc)

            db.add(
                AuditLog(
                    user_id=user_id,
                    action="encounter.updated",
                    entity_type="emergency_visit",
                    entity_id=encounter.id,
                    payload=changes,
                )
            )
            db.commit()
            return cls.get_encounter_by_id(db, encounter.id)
        except SQLAlchemyError as exc:
            db.rollback()
            logger.exception("Unable to update emergency encounter %s", encounter_id)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Không thể cập nhật ca bệnh. Vui lòng thử lại.",
            ) from exc
