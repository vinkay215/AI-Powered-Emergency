"""Transactional data access for the existing ED schema."""

from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID
import logging

logger = logging.getLogger(__name__)

from sqlalchemy import func, or_, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import hash_password, verify_password
from app.models import (
    Account,
    AiPrediction,
    Alert,
    AuditEvent,
    BedAssignment,
    ClinicalReview,
    EdVisit,
    EmergencyBed,
    EmergencyContact,
    ModelVersion,
    Notification,
    Patient,
    QueueEntry,
    QueuePolicy,
    Role,
    TriageAssessment,
    User,
    VitalSign,
)
from app.schemas.emergency import (
    AccountCreate,
    AiPredictionCreate,
    AlertCreate,
    BedAssignmentCreate,
    BedAssignmentTransition,
    ClinicalReviewCreate,
    EdVisitCreate,
    EmergencyReceptionCreate,
    EmergencyBedCreate,
    EmergencyBedUpdate,
    EmergencyContactCreate,
    ModelVersionCreate,
    NotificationCreate,
    PatientCreate,
    QueueEntryCreate,
    QueueEntryUpdate,
    TriageAssessmentCreate,
    UserAdminCreate,
    UserAdminUpdate,
)
from app.schemas.ai_prediction import (
    EsiPredictionInput,
    PatientDemographics,
    VitalSignsSnapshot,
    EsiPredictionResponse,
)
from app.services.ai_service import MockAiTriageEngine
from app.services.nlp_service import MockNlpService


class RepositoryError(Exception):
    """Base class for domain-safe repository failures."""


class ResourceNotFoundError(RepositoryError):
    def __init__(self, message: str, code: str = "NOT_FOUND"):
        super().__init__(message)
        self.code = code


class ConflictError(RepositoryError):
    def __init__(self, message: str, code: str = "CONFLICT"):
        super().__init__(message)
        self.code = code


class InvalidStateError(RepositoryError):
    pass


class PredictionPreconditionError(RepositoryError):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


class NlpProcessingError(Exception):
    """Raised when the NLP pipeline fails to process symptoms."""
    def __init__(self, message: str, code: str = "NLP_PROCESSING_FAILED"):
        super().__init__(message)
        self.code = code


class AiServiceError(Exception):
    """Raised when the AI model/service encounters an error during prediction."""
    def __init__(self, message: str, code: str = "AI_SERVICE_FAILED"):
        super().__init__(message)
        self.code = code


class EmergencyRepository:
    def __init__(self, db: Session):
        self.db = db

    def _commit(self) -> None:
        try:
            self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            raise ConflictError("The operation conflicts with existing data") from exc

    def _flush(self) -> None:
        try:
            self.db.flush()
        except IntegrityError as exc:
            self.db.rollback()
            raise ConflictError("The operation conflicts with existing data") from exc

    def _audit(
        self,
        action: str,
        entity_type: str,
        entity_id: UUID | int | str | None,
        *,
        actor_id: UUID | None = None,
        visit_id: UUID | None = None,
        before_state: dict | None = None,
        after_state: dict | None = None,
    ) -> None:
        self.db.add(
            AuditEvent(
                actor_id=actor_id,
                action=action,
                entity_type=entity_type,
                entity_id=str(entity_id) if entity_id is not None else None,
                visit_id=visit_id,
                before_state=before_state,
                after_state=after_state,
            )
        )

    def create_account(self, payload: AccountCreate) -> Account:
        role_aliases = {
            "administrator": "admin",
            "ed_manager": "manager",
        }
        role_code = role_aliases.get(payload.role_code, payload.role_code)
        role = self.db.scalar(select(Role).where(Role.code == role_code))
        if role is None:
            raise ResourceNotFoundError(f"Role '{role_code}' does not exist")

        user = User(
            role_id=role.role_id,
            display_name=payload.display_name,
            status="active",
        )
        self.db.add(user)
        self._flush()
        account = Account(
            user_id=user.user_id,
            username=payload.username,
            password_hash=hash_password(payload.password.get_secret_value()),
            status="active",
        )
        self.db.add(account)
        self._flush()
        self._audit("ACCOUNT_CREATED", "accounts", account.account_id, actor_id=user.user_id)
        self._commit()
        self.db.refresh(account)
        return account

    def authenticate(self, username: str, password: str) -> dict | None:
        row = self.db.execute(
            select(Account, User, Role)
            .join(User, User.user_id == Account.user_id)
            .join(Role, Role.role_id == User.role_id)
            .where(Account.username == username)
        ).one_or_none()
        if row is None:
            return None
        account, user, role = row
        if account.status != "active" or user.status != "active":
            return None
        if not verify_password(password, account.password_hash):
            return None

        account.last_login_at = datetime.now(timezone.utc)
        self._audit("ACCOUNT_LOGIN", "accounts", account.account_id, actor_id=user.user_id)
        self._commit()
        return {
            "user_id": user.user_id,
            "username": account.username,
            "display_name": user.display_name,
            "role": role.code,
        }

    def get_authenticated_user(self, user_id: UUID) -> dict | None:
        row = self.db.execute(
            select(Account, User, Role)
            .join(User, User.user_id == Account.user_id)
            .join(Role, Role.role_id == User.role_id)
            .where(User.user_id == user_id)
        ).one_or_none()
        if row is None:
            return None
        account, user, role = row
        if account.status != "active" or user.status != "active":
            return None
        return {
            "user_id": user.user_id,
            "username": account.username,
            "display_name": user.display_name,
            "role": role.code,
        }

    def create_patient(self, payload: PatientCreate) -> Patient:
        if self.db.scalar(select(Patient).where(Patient.patient_code == payload.patient_code)) is not None:
            raise ConflictError(f"Mã bệnh nhân/CCCD '{payload.patient_code}' đã tồn tại trong hệ thống")

        data = payload.model_dump(exclude={"emergency_contacts"})
        patient = Patient(**data)
        self.db.add(patient)
        self._flush()
        for contact_payload in payload.emergency_contacts:
            self.db.add(
                EmergencyContact(
                    patient_id=patient.patient_id,
                    **contact_payload.model_dump(),
                )
            )
        self._audit(
            "PATIENT_CREATED",
            "patients",
            patient.patient_id,
            after_state={"patient_code": patient.patient_code},
        )
        self._commit()
        self.db.refresh(patient)
        return patient

    def list_patients(
        self, *, limit: int, offset: int, search: str | None = None
    ) -> list[Patient]:
        stmt = select(Patient)
        if search and search.strip():
            pattern = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    Patient.patient_code.ilike(pattern),
                    Patient.full_name.ilike(pattern),
                    Patient.identity_document_number.ilike(pattern),
                    Patient.phone.ilike(pattern),
                    Patient.address.ilike(pattern),
                )
            )
        return list(
            self.db.scalars(
                stmt.order_by(Patient.created_at.desc())
                .offset(offset)
                .limit(limit)
            )
        )

    def get_patient(self, patient_id: UUID) -> Patient:
        patient = self.db.get(Patient, patient_id)
        if patient is None:
            raise ResourceNotFoundError("Patient not found")
        return patient

    def list_patient_contacts(self, patient_id: UUID) -> list[EmergencyContact]:
        self.get_patient(patient_id)
        return list(
            self.db.scalars(
                select(EmergencyContact)
                .where(EmergencyContact.patient_id == patient_id)
                .order_by(EmergencyContact.is_primary.desc(), EmergencyContact.created_at)
            )
        )

    def add_patient_contact(
        self, patient_id: UUID, payload: EmergencyContactCreate
    ) -> EmergencyContact:
        self.get_patient(patient_id)
        contact = EmergencyContact(patient_id=patient_id, **payload.model_dump())
        self.db.add(contact)
        self._flush()
        self._audit("EMERGENCY_CONTACT_CREATED", "emergency_contacts", contact.emergency_contact_id)
        self._commit()
        self.db.refresh(contact)
        return contact

    def create_visit(self, payload: EdVisitCreate) -> EdVisit:
        self.get_patient(payload.patient_id)
        if self.db.scalar(select(EdVisit).where(EdVisit.visit_code == payload.visit_code)) is not None:
            raise ConflictError(f"Mã hồ sơ '{payload.visit_code}' đã tồn tại trong hệ thống")

        visit = EdVisit(**payload.model_dump())
        self.db.add(visit)
        self._flush()
        self._audit(
            "ED_VISIT_CREATED",
            "ed_visits",
            visit.visit_id,
            actor_id=visit.created_by,
            visit_id=visit.visit_id,
            after_state={"visit_code": visit.visit_code, "status": visit.status},
        )
        self._commit()
        self.db.refresh(visit)
        return visit

    def find_patient_duplicates(
        self,
        *,
        identity_document_number: str | None = None,
        full_name: str | None = None,
        date_of_birth=None,
        phone: str | None = None,
    ) -> list[dict]:
        """Return likely patient matches with the reasons that caused each match."""
        identity = (identity_document_number or "").strip().upper().replace(" ", "")
        name = " ".join((full_name or "").strip().split())
        normalized_phone = "".join(
            char for char in (phone or "") if char.isdigit() or char == "+"
        )
        conditions = []
        if identity:
            conditions.append(func.upper(Patient.identity_document_number) == identity)
        elif name and date_of_birth and normalized_phone:
            conditions.append(
                (func.lower(Patient.full_name) == name.casefold())
                & (Patient.date_of_birth == date_of_birth)
                & (Patient.phone == normalized_phone)
            )
        if not conditions:
            return []

        patients = list(
            self.db.scalars(
                select(Patient)
                .where(or_(*conditions))
                .order_by(Patient.created_at.desc())
                .limit(10)
            )
        )
        results = []
        for patient in patients:
            reasons = []
            if identity and (patient.identity_document_number or "").upper() == identity:
                reasons.append("identity_document")
            if (
                name
                and date_of_birth
                and (patient.full_name or "").casefold() == name.casefold()
                and patient.date_of_birth == date_of_birth
            ):
                reasons.append("full_name_and_date_of_birth")
            if normalized_phone and patient.phone == normalized_phone:
                reasons.append("phone")
            results.append({**patient.__dict__, "match_reasons": reasons})
        return results

    def create_emergency_reception(
        self, payload: EmergencyReceptionCreate, actor_id: UUID
    ) -> dict:
        """Create or reuse a patient and create the ED encounter in one transaction."""
        try:
            patient_data = payload.patient
            reused_existing_patient = patient_data.existing_patient_id is not None

            if reused_existing_patient:
                patient = self.get_patient(patient_data.existing_patient_id)
            else:
                if patient_data.identity_document_number:
                    duplicate = self.db.scalar(
                        select(Patient).where(
                            func.upper(Patient.identity_document_number)
                            == patient_data.identity_document_number.upper()
                        )
                    )
                    if duplicate is not None:
                        raise ConflictError(
                            "Giấy tờ tùy thân đã thuộc một bệnh nhân khác. "
                            "Hãy chọn hồ sơ đã tìm thấy để tạo lượt cấp cứu mới."
                        )

                patient_sequence = int(
                    self.db.scalar(
                        text(
                            "SELECT nextval('ai_emergency_research.patient_code_seq')"
                        )
                    )
                )
                current_year = datetime.now(timezone.utc).year
                patient_code = f"PAT-{current_year}-{patient_sequence:06d}"
                full_name = patient_data.full_name
                if patient_data.is_unknown_identity and not full_name:
                    full_name = f"CHƯA XÁC ĐỊNH {patient_sequence:06d}"

                data = patient_data.model_dump(exclude={"existing_patient_id"})
                data["full_name"] = full_name
                patient = Patient(
                    **data,
                    patient_code=patient_code,
                    is_deidentified=False,
                    created_by=actor_id,
                    updated_by=actor_id,
                )
                self.db.add(patient)
                self.db.flush()

                if payload.emergency_contact is not None:
                    self.db.add(
                        EmergencyContact(
                            patient_id=patient.patient_id,
                            **payload.emergency_contact.model_dump(),
                        )
                    )

                self._audit(
                    "PATIENT_CREATED",
                    "patients",
                    patient.patient_id,
                    actor_id=actor_id,
                    after_state={
                        "patient_code": patient.patient_code,
                        "is_unknown_identity": patient.is_unknown_identity,
                    },
                )

            visit_sequence = int(
                self.db.scalar(
                    text("SELECT nextval('ai_emergency_research.ed_visit_code_seq')")
                )
            )
            visit_code = (
                f"ED-{datetime.now(timezone.utc):%Y%m%d}-{visit_sequence:06d}"
            )
            visit = EdVisit(
                visit_code=visit_code,
                patient_id=patient.patient_id,
                arrived_at=payload.encounter.arrived_at,
                arrival_method=payload.encounter.arrival_method,
                encounter_type="EMERGENCY",
                transfer_from_facility=payload.encounter.transfer_from_facility,
                transfer_from_department=payload.encounter.transfer_from_department,
                chief_complaint=payload.encounter.chief_complaint,
                department_code="EMERGENCY",
            status="waiting_triage",
                created_by=actor_id,
                received_by=actor_id,
                updated_by=actor_id,
            )
            self.db.add(visit)
            self.db.flush()
            self._audit(
                "EMERGENCY_RECEPTION_CREATED",
                "ed_visits",
                visit.visit_id,
                actor_id=actor_id,
                visit_id=visit.visit_id,
                after_state={
                    "visit_code": visit.visit_code,
                    "patient_code": patient.patient_code,
                    "status": visit.status,
                    "department_code": visit.department_code,
                },
            )
            self.db.commit()
            self.db.refresh(patient)
            self.db.refresh(visit)
            return {
                "patient": patient,
                "encounter": visit,
                "reused_existing_patient": reused_existing_patient,
            }
        except ConflictError:
            self.db.rollback()
            raise
        except IntegrityError as exc:
            self.db.rollback()
            raise ConflictError("Dữ liệu tiếp nhận xung đột với hồ sơ hiện có") from exc
        except Exception:
            self.db.rollback()
            raise

    def get_visit(self, visit_id: UUID) -> EdVisit:
        visit = self.db.get(EdVisit, visit_id)
        if visit is None:
            raise ResourceNotFoundError("ED visit not found")
        return visit

    def get_visit_by_code(self, visit_code: str) -> EdVisit:
        visit = self.db.scalar(select(EdVisit).where(EdVisit.visit_code == visit_code))
        if visit is None:
            raise ResourceNotFoundError("ED visit not found")
        return visit

    def create_assessment(
        self, visit_id: UUID, payload: TriageAssessmentCreate
    ) -> TriageAssessment:
        visit = self.get_visit(visit_id)
        assessment_number = payload.assessment_number
        if assessment_number is None:
            last_number = self.db.scalar(
                select(func.coalesce(func.max(TriageAssessment.assessment_number), 0)).where(
                    TriageAssessment.visit_id == visit_id
                )
            )
            assessment_number = int(last_number or 0) + 1

        assessment_data = payload.model_dump(
            exclude={"vital_signs", "assessment_number", "ready_for_inference"}
        )
        # Readiness is an integrity decision, not client-controlled state.
        assessment_data["ready_for_inference"] = payload.is_ready_for_inference
        assessment = TriageAssessment(
            visit_id=visit_id,
            assessment_number=assessment_number,
            **assessment_data,
        )
        self.db.add(assessment)
        self._flush()
        for vital_payload in payload.vital_signs:
            self.db.add(
                VitalSign(
                    assessment_id=assessment.assessment_id,
                    **vital_payload.model_dump(),
                )
            )
        before_status = visit.status
        visit.status = "triage_in_progress"
        visit.updated_at = datetime.now(timezone.utc)
        self._audit(
            "TRIAGE_ASSESSMENT_CREATED",
            "triage_assessments",
            assessment.assessment_id,
            actor_id=assessment.recorded_by,
            visit_id=visit_id,
            before_state={"visit_status": before_status},
            after_state={"visit_status": visit.status, "assessment_number": assessment_number},
        )
        self._commit()
        self.db.refresh(assessment)
        return assessment

    def list_assessment_vitals(self, assessment_id: UUID) -> list[VitalSign]:
        return list(
            self.db.scalars(
                select(VitalSign)
                .where(VitalSign.assessment_id == assessment_id)
                .order_by(VitalSign.measured_at)
            )
        )

    def get_assessment_with_vitals(
        self, assessment_id: UUID
    ) -> tuple[TriageAssessment, list[VitalSign]]:
        """Load an assessment plus its vital-sign history (oldest first)."""
        assessment = self.db.get(TriageAssessment, assessment_id)
        if assessment is None:
            raise ResourceNotFoundError("Triage assessment not found")
        return assessment, self.list_assessment_vitals(assessment_id)

    def list_model_versions(self) -> list[ModelVersion]:
        return list(
            self.db.scalars(
                select(ModelVersion).order_by(ModelVersion.created_at.desc())
            )
        )

    def get_latest_active_model_version(self) -> ModelVersion:
        """Return the newest active model version used for inference."""
        model_version = self.db.scalar(
            select(ModelVersion)
            .where(ModelVersion.status == "active")
            .order_by(ModelVersion.activated_at.desc().nullslast(), ModelVersion.created_at.desc())
            .limit(1)
        )
        if model_version is None:
            raise ResourceNotFoundError(
                "No active model version exists - register one before running inference"
            )
        return model_version

    def create_model_version(self, payload: ModelVersionCreate) -> ModelVersion:
        model_version = ModelVersion(**payload.model_dump())
        self.db.add(model_version)
        self._flush()
        self._audit("MODEL_VERSION_CREATED", "model_versions", model_version.model_version_id)
        self._commit()
        self.db.refresh(model_version)
        return model_version

    def create_prediction(
        self, assessment_id: UUID
    ) -> AiPrediction:
        assessment = self.db.scalar(
            select(TriageAssessment)
            .where(TriageAssessment.assessment_id == assessment_id)
            .with_for_update()
        )
        if assessment is None:
            raise ResourceNotFoundError(
                "Không tìm thấy triage assessment với ID đã cho",
                code="ASSESSMENT_NOT_FOUND"
            )
            
        existing_prediction = self.db.scalar(
            select(AiPrediction).where(AiPrediction.assessment_id == assessment_id)
        )
        if existing_prediction:
            raise ConflictError(
                "Assessment này đã có kết quả dự đoán AI. Sử dụng GET để xem kết quả hiện có.",
                code="PREDICTION_ALREADY_EXISTS"
            )
        
        if not assessment.ready_for_inference:
            raise PredictionPreconditionError(
                "ASSESSMENT_NOT_READY",
                "Dữ liệu sinh hiệu chưa đầy đủ để chạy AI dự đoán"
            )
            
        active_model = self.db.scalar(
            select(ModelVersion)
            .where(ModelVersion.status == 'active')
            .order_by(ModelVersion.created_at.desc())
            .limit(1)
        )
        if not active_model:
            raise PredictionPreconditionError(
                "NO_ACTIVE_MODEL",
                "Không có model AI nào ở trạng thái active"
            )

        visit = self.get_visit(assessment.visit_id)
        patient = self.db.get(Patient, visit.patient_id)
        if not patient.date_of_birth or patient.biological_sex not in ("male", "female"):
            raise PredictionPreconditionError(
                "PATIENT_DATA_INCOMPLETE",
                "Thiếu thông tin bệnh nhân cần thiết (tuổi hoặc giới tính)"
            )

        today = datetime.now(timezone.utc).date()
        age = today.year - patient.date_of_birth.year - ((today.month, today.day) < (patient.date_of_birth.month, patient.date_of_birth.day))

        vitals = self.list_assessment_vitals(assessment_id)
        if not vitals:
            raise PredictionPreconditionError("ASSESSMENT_NOT_READY", "Không tìm thấy dữ liệu sinh hiệu")
        
        latest_vitals = vitals[-1]
        required_fields = [
            latest_vitals.temperature_c,
            latest_vitals.heart_rate_bpm,
            latest_vitals.respiratory_rate_bpm,
            latest_vitals.spo2_percent,
            latest_vitals.systolic_bp_mmhg,
            latest_vitals.diastolic_bp_mmhg,
        ]
        if any(v is None for v in required_fields):
            raise PredictionPreconditionError(
                "ASSESSMENT_NOT_READY", 
                "Bản ghi sinh hiệu mới nhất bị thiếu dữ liệu bắt buộc"
            )

        # Tích hợp NLP Pipeline, kết hợp chief_complaint và symptom_description
        nlp_engine = MockNlpService()
        try:
            full_symptom_text = assessment.chief_complaint
            if assessment.symptom_description:
                full_symptom_text += f". {assessment.symptom_description}"
            processed_symptoms = nlp_engine.process_symptoms(full_symptom_text)
        except Exception as e:
            logger.error(f"NLP Pipeline failed for assessment {assessment_id}: {e}")
            raise NlpProcessingError(f"Quá trình trích xuất triệu chứng NLP thất bại: {str(e)}")

        input_data = EsiPredictionInput(
            assessment_id=assessment_id,
            chief_complaint=full_symptom_text,
            processed_symptoms=processed_symptoms,
            patient_demographics=PatientDemographics(
                age=age,
                biological_sex=patient.biological_sex
            ),
            vital_signs=VitalSignsSnapshot(
                temperature_c=latest_vitals.temperature_c,
                heart_rate_bpm=latest_vitals.heart_rate_bpm,
                respiratory_rate_bpm=latest_vitals.respiratory_rate_bpm,
                spo2_percent=latest_vitals.spo2_percent,
                systolic_bp_mmhg=latest_vitals.systolic_bp_mmhg,
                diastolic_bp_mmhg=latest_vitals.diastolic_bp_mmhg
            )
        )
        
        engine = MockAiTriageEngine()
        requested_at = datetime.now(timezone.utc)
        try:
            predicted_esi, confidence, probabilities, xai_explanation, latency_ms = engine.predict(input_data)
        except Exception as e:
            logger.error(f"AI Triage Engine failed for assessment {assessment_id}: {e}")
            # Lưu lịch sử dự đoán thất bại vào DB
            failed_prediction = AiPrediction(
                assessment_id=assessment_id,
                model_version_id=active_model.model_version_id,
                status="failed",
                requested_at=requested_at,
                completed_at=datetime.now(timezone.utc),
                input_snapshot=input_data.model_dump(mode="json"),
                error_code="AI_SERVICE_FAILED",
                error_message=str(e),
            )
            self.db.add(failed_prediction)
            self._commit()  # Commit immediately to ensure failure record is saved despite the exception
            raise AiServiceError(f"Mô hình AI gặp lỗi khi dự đoán: {str(e)}")
        
        prediction = AiPrediction(
            assessment_id=assessment_id,
            model_version_id=active_model.model_version_id,
            status="succeeded",
            requested_at=requested_at,
            completed_at=datetime.now(timezone.utc),
            predicted_esi=predicted_esi,
            confidence=confidence,
            input_snapshot=input_data.model_dump(mode="json"),
            class_probabilities=probabilities.model_dump(mode="json"),
            xai_explanation=xai_explanation.model_dump(mode="json"),
            latency_ms=latency_ms
        )
        self.db.add(prediction)
        assessment.ready_for_inference = True
        self._flush()
        self._audit(
            "AI_PREDICTION_SAVED",
            "ai_predictions",
            prediction.prediction_id,
            visit_id=assessment.visit_id,
            after_state={
                "predicted_esi": prediction.predicted_esi,
                "confidence": str(prediction.confidence),
            },
        )
        self._commit()
        self.db.refresh(prediction)
        
        return prediction

    def create_esi_prediction(self, assessment_id: UUID) -> EsiPredictionResponse:
        assessment = self.db.scalar(
            select(TriageAssessment)
            .where(TriageAssessment.assessment_id == assessment_id)
            .with_for_update()
        )
        if not assessment:
            raise ResourceNotFoundError(
                "Không tìm thấy triage assessment với ID đã cho",
                code="ASSESSMENT_NOT_FOUND"
            )
            
        existing_prediction = self.db.scalar(
            select(AiPrediction).where(AiPrediction.assessment_id == assessment_id)
        )
        if existing_prediction:
            raise ConflictError(
                "Assessment này đã có kết quả dự đoán AI. Sử dụng GET để xem kết quả hiện có.",
                code="PREDICTION_ALREADY_EXISTS"
            )
            
        if not assessment.ready_for_inference:
            raise PredictionPreconditionError(
                "ASSESSMENT_NOT_READY",
                "Dữ liệu sinh hiệu chưa đầy đủ để chạy AI dự đoán"
            )
            
        active_model = self.db.scalar(
            select(ModelVersion)
            .where(ModelVersion.status == 'active')
            .order_by(ModelVersion.created_at.desc())
            .limit(1)
        )
        if not active_model:
            raise PredictionPreconditionError(
                "NO_ACTIVE_MODEL",
                "Không có model AI nào ở trạng thái active"
            )
            
        visit = self.get_visit(assessment.visit_id)
        patient = self.db.get(Patient, visit.patient_id)
        if not patient.date_of_birth or patient.biological_sex not in ("male", "female"):
            raise PredictionPreconditionError(
                "PATIENT_DATA_INCOMPLETE",
                "Thiếu thông tin bệnh nhân cần thiết (tuổi hoặc giới tính)"
            )
            
        today = datetime.now(timezone.utc).date()
        age = today.year - patient.date_of_birth.year - ((today.month, today.day) < (patient.date_of_birth.month, patient.date_of_birth.day))
        
        vitals = self.list_assessment_vitals(assessment_id)
        if not vitals:
            raise PredictionPreconditionError("ASSESSMENT_NOT_READY", "Không tìm thấy dữ liệu sinh hiệu")
        
        latest_vitals = vitals[-1]
        required_fields = [
            latest_vitals.temperature_c,
            latest_vitals.heart_rate_bpm,
            latest_vitals.respiratory_rate_bpm,
            latest_vitals.spo2_percent,
            latest_vitals.systolic_bp_mmhg,
            latest_vitals.diastolic_bp_mmhg,
        ]
        if any(v is None for v in required_fields):
            raise PredictionPreconditionError(
                "ASSESSMENT_NOT_READY", 
                "Bản ghi sinh hiệu mới nhất bị thiếu dữ liệu bắt buộc"
            )
        nlp_engine = MockNlpService()
        try:
            processed_symptoms = nlp_engine.process_symptoms(assessment.chief_complaint)
        except Exception as e:
            logger.error(f"NLP Pipeline failed for assessment {assessment_id}: {e}")
            processed_symptoms = []
        
        input_data = EsiPredictionInput(
            assessment_id=assessment_id,
            chief_complaint=assessment.chief_complaint,
            processed_symptoms=processed_symptoms,
            patient_demographics=PatientDemographics(
                age=age,
                biological_sex=patient.biological_sex
            ),
            vital_signs=VitalSignsSnapshot(
                temperature_c=latest_vitals.temperature_c,
                heart_rate_bpm=latest_vitals.heart_rate_bpm,
                respiratory_rate_bpm=latest_vitals.respiratory_rate_bpm,
                spo2_percent=latest_vitals.spo2_percent,
                systolic_bp_mmhg=latest_vitals.systolic_bp_mmhg,
                diastolic_bp_mmhg=latest_vitals.diastolic_bp_mmhg
            )
        )
        
        engine = MockAiTriageEngine()
        predicted_esi, confidence, probabilities, xai_explanation, latency_ms = engine.predict(input_data)
        
        prediction = AiPrediction(
            assessment_id=assessment_id,
            model_version_id=active_model.model_version_id,
            status="succeeded",
            requested_at=datetime.now(timezone.utc),
            completed_at=datetime.now(timezone.utc),
            predicted_esi=predicted_esi,
            confidence=confidence,
            input_snapshot=input_data.model_dump(mode="json"),
            class_probabilities=probabilities.model_dump(mode="json"),
            xai_explanation=xai_explanation.model_dump(mode="json"),
            latency_ms=latency_ms
        )
        self.db.add(prediction)
        
        self._flush()
        self._audit(
            "AI_PREDICTION_CREATED",
            "ai_predictions",
            prediction.prediction_id,
            visit_id=assessment.visit_id,
            after_state={
                "predicted_esi": prediction.predicted_esi,
                "confidence": str(prediction.confidence),
            },
        )
        self._commit()
        self.db.refresh(prediction)
        
        model_version_str = f"{active_model.model_name}-{active_model.version}"
        
        return EsiPredictionResponse(
            prediction_id=prediction.prediction_id,
            assessment_id=assessment_id,
            model_version_id=active_model.model_version_id,
            model_version=model_version_str,
            predicted_esi=predicted_esi,
            confidence=confidence,
            class_probabilities=probabilities,
            xai_explanation=xai_explanation,
            input_snapshot=input_data,
            latency_ms=latency_ms,
            predicted_at=prediction.completed_at
        )

    def create_review(
        self, prediction_id: UUID, payload: ClinicalReviewCreate
    ) -> ClinicalReview:
        prediction = self.db.get(AiPrediction, prediction_id)
        if prediction is None:
            raise ResourceNotFoundError("AI prediction not found")
        if prediction.status not in ("succeeded", "completed") or prediction.predicted_esi is None:
            raise InvalidStateError("Only succeeded predictions can be reviewed")
        if payload.decision == "confirmed" and payload.final_esi != prediction.predicted_esi:
            raise InvalidStateError("A confirmed review must keep the AI ESI value")
        if payload.decision == "overridden" and payload.final_esi == prediction.predicted_esi:
            raise InvalidStateError("An overridden review must change the AI ESI value")

        review = ClinicalReview(prediction_id=prediction_id, **payload.model_dump())
        self.db.add(review)
        assessment = self.db.get(TriageAssessment, prediction.assessment_id)
        if assessment is None:
            raise ResourceNotFoundError("Triage assessment not found")
        visit = self.get_visit(assessment.visit_id)
        visit.status = "awaiting_review"
        visit.updated_at = datetime.now(timezone.utc)
        self._flush()
        self._audit(
            "CLINICAL_REVIEW_CREATED",
            "clinical_reviews",
            review.review_id,
            actor_id=review.doctor_id,
            visit_id=visit.visit_id,
            after_state={"decision": review.decision, "final_esi": review.final_esi},
        )
        self._commit()
        self.db.refresh(review)
        return review

    def create_queue_entry(
        self, visit_id: UUID, payload: QueueEntryCreate
    ) -> QueueEntry:
        visit = self.get_visit(visit_id)
        policy = (
            self.db.get(QueuePolicy, payload.policy_id)
            if payload.policy_id
            else self.db.scalar(
                select(QueuePolicy)
                .where(QueuePolicy.active.is_(True))
                .order_by(QueuePolicy.effective_from.desc())
            )
        )
        if policy is None:
            raise ResourceNotFoundError("No matching queue policy was found")
        score = payload.priority_score
        if score is None:
            score = (
                Decimal(6 - payload.effective_esi) * policy.esi_weight
                + (Decimal(payload.waiting_seconds) / Decimal(60))
                * policy.waiting_time_weight
            )
        entry = QueueEntry(
            visit_id=visit_id,
            policy_id=policy.policy_id,
            effective_esi=payload.effective_esi,
            priority_score=score,
            waiting_seconds=payload.waiting_seconds,
            reassessment_due_at=payload.reassessment_due_at,
            status="waiting",
        )
        self.db.add(entry)
        visit.status = "queued"
        visit.updated_at = datetime.now(timezone.utc)
        self._flush()
        self._audit(
            "QUEUE_ENTRY_CREATED",
            "queue_entries",
            entry.queue_entry_id,
            visit_id=visit_id,
            after_state={"effective_esi": entry.effective_esi, "priority_score": str(score)},
        )
        self._commit()
        self.db.refresh(entry)
        return entry

    def list_queue(self, *, limit: int) -> list[QueueEntry]:
        return list(
            self.db.scalars(
                select(QueueEntry)
                .where(QueueEntry.status.in_(["waiting", "called", "exception"]))
                .order_by(QueueEntry.priority_score.desc().nullslast(), QueueEntry.entered_at)
                .limit(limit)
            )
        )

    def update_queue_entry(
        self, queue_entry_id: UUID, payload: QueueEntryUpdate
    ) -> QueueEntry:
        entry = self.db.get(QueueEntry, queue_entry_id)
        if entry is None:
            raise ResourceNotFoundError("Queue entry not found")
        before = entry.status
        entry.status = payload.status
        if payload.waiting_seconds is not None:
            entry.waiting_seconds = payload.waiting_seconds
        if payload.status == "closed":
            entry.closed_at = datetime.now(timezone.utc)
        self._audit(
            "QUEUE_ENTRY_UPDATED",
            "queue_entries",
            entry.queue_entry_id,
            visit_id=entry.visit_id,
            before_state={"status": before},
            after_state={"status": entry.status},
        )
        self._commit()
        self.db.refresh(entry)
        return entry

    def list_beds(self) -> list[EmergencyBed]:
        return list(
            self.db.scalars(
                select(EmergencyBed)
                .where(EmergencyBed.is_active.is_(True))
                .order_by(EmergencyBed.bed_number)
            )
        )

    def assign_bed(
        self, bed_id: UUID, payload: BedAssignmentCreate
    ) -> BedAssignment:
        bed = self.db.scalar(
            select(EmergencyBed)
            .where(EmergencyBed.bed_id == bed_id)
            .with_for_update()
        )
        if bed is None or not bed.is_active:
            raise ResourceNotFoundError("Emergency bed not found")
        self.get_visit(payload.visit_id)
        if bed.status != "available":
            raise InvalidStateError("Bed is not available")
        existing = self.db.scalar(
            select(BedAssignment).where(
                BedAssignment.visit_id == payload.visit_id,
                BedAssignment.status.in_(["reserved", "occupied"]),
            )
        )
        if existing is not None:
            raise ConflictError("Visit already has an active bed assignment")
        now = datetime.now(timezone.utc)
        assignment = BedAssignment(
            bed_id=bed_id,
            visit_id=payload.visit_id,
            assigned_by=payload.assigned_by,
            status=payload.status,
            patient_entered_at=now if payload.status == "occupied" else None,
        )
        bed.status = payload.status
        bed.updated_at = now
        self.db.add(assignment)
        self._flush()
        self._audit(
            "BED_ASSIGNED",
            "bed_assignments",
            assignment.assignment_id,
            actor_id=payload.assigned_by,
            visit_id=payload.visit_id,
            after_state={"bed_id": str(bed_id), "status": payload.status},
        )
        self._commit()
        self.db.refresh(assignment)
        return assignment

    def transition_bed_assignment(
        self, assignment_id: UUID, payload: BedAssignmentTransition
    ) -> BedAssignment:
        assignment = self.db.scalar(
            select(BedAssignment)
            .where(BedAssignment.assignment_id == assignment_id)
            .with_for_update()
        )
        if assignment is None:
            raise ResourceNotFoundError("Bed assignment not found")
        allowed = {
            "reserved": {"occupied", "released", "cancelled"},
            "occupied": {"released"},
            "released": set(),
            "cancelled": set(),
        }
        if payload.status not in allowed.get(assignment.status, set()):
            raise InvalidStateError(
                f"Cannot transition assignment from {assignment.status} to {payload.status}"
            )
        bed = self.db.scalar(
            select(EmergencyBed)
            .where(EmergencyBed.bed_id == assignment.bed_id)
            .with_for_update()
        )
        if bed is None:
            raise ResourceNotFoundError("Emergency bed not found")
        now = datetime.now(timezone.utc)
        before = assignment.status
        assignment.status = payload.status
        if payload.status == "occupied":
            assignment.patient_entered_at = now
            bed.status = "occupied"
        else:
            assignment.patient_left_at = now
            assignment.released_by = payload.actor_id
            assignment.release_note = payload.release_note
            bed.status = "available"
        bed.updated_at = now
        self._audit(
            "BED_ASSIGNMENT_UPDATED",
            "bed_assignments",
            assignment.assignment_id,
            actor_id=payload.actor_id,
            visit_id=assignment.visit_id,
            before_state={"status": before},
            after_state={"status": assignment.status},
        )
        self._commit()
        self.db.refresh(assignment)
        return assignment

    def create_alert(self, payload: AlertCreate) -> Alert:
        self.get_visit(payload.visit_id)
        alert = Alert(**payload.model_dump())
        self.db.add(alert)
        self._flush()
        self._audit(
            "ALERT_CREATED",
            "alerts",
            alert.alert_id,
            visit_id=alert.visit_id,
            after_state={"severity": alert.severity, "alert_type": alert.alert_type},
        )
        self._commit()
        self.db.refresh(alert)
        return alert

    def create_notification(self, payload: NotificationCreate) -> Notification:
        notification = Notification(**payload.model_dump())
        self.db.add(notification)
        self._flush()
        self._audit(
            "NOTIFICATION_CREATED",
            "notifications",
            notification.notification_id,
            actor_id=notification.user_id,
            visit_id=notification.visit_id,
        )
        self._commit()
        self.db.refresh(notification)
        return notification

    def list_users(self, *, limit: int = 50, offset: int = 0) -> list[dict]:
        rows = self.db.execute(
            select(User, Account, Role)
            .join(Account, Account.user_id == User.user_id)
            .join(Role, Role.role_id == User.role_id)
            .order_by(User.created_at.desc())
            .offset(offset)
            .limit(limit)
        ).all()
        return [
            {
                "user_id": user.user_id,
                "role_id": user.role_id,
                "role_code": role.code,
                "display_name": user.display_name,
                "username": account.username,
                "status": account.status,
                "last_login_at": account.last_login_at,
                "created_at": user.created_at,
                "updated_at": user.updated_at,
            }
            for user, account, role in rows
        ]

    def create_user_by_admin(self, payload: UserAdminCreate, admin_id: UUID) -> dict:
        role = self.db.scalar(select(Role).where(Role.code == payload.role_code))
        if role is None:
            raise ResourceNotFoundError(f"Role '{payload.role_code}' does not exist")
        if self.db.scalar(select(Account).where(Account.username == payload.username)) is not None:
            raise ConflictError(f"Tên đăng nhập '{payload.username}' đã tồn tại")

        user = User(
            role_id=role.role_id,
            display_name=payload.display_name,
            status="active",
        )
        self.db.add(user)
        self._flush()
        account = Account(
            user_id=user.user_id,
            username=payload.username,
            password_hash=hash_password(payload.password.get_secret_value()),
            status="active",
        )
        self.db.add(account)
        self._flush()
        self._audit("USER_CREATED_BY_ADMIN", "users", user.user_id, actor_id=admin_id)
        self._commit()
        self.db.refresh(user)
        self.db.refresh(account)
        return {
            "user_id": user.user_id,
            "role_id": user.role_id,
            "role_code": role.code,
            "display_name": user.display_name,
            "username": account.username,
            "status": account.status,
            "last_login_at": account.last_login_at,
            "created_at": user.created_at,
            "updated_at": user.updated_at,
        }

    def update_user_by_admin(self, user_id: UUID, payload: UserAdminUpdate, admin_id: UUID) -> dict:
        user = self.db.get(User, user_id)
        if user is None:
            raise ResourceNotFoundError("Người dùng không tồn tại")
        account = self.db.scalar(select(Account).where(Account.user_id == user_id))
        if account is None:
            raise ResourceNotFoundError("Tài khoản người dùng không tồn tại")

        before_state = {
            "display_name": user.display_name,
            "status": user.status,
            "role_id": user.role_id,
        }

        if payload.display_name is not None:
            user.display_name = payload.display_name
        if payload.role_code is not None:
            role = self.db.scalar(select(Role).where(Role.code == payload.role_code))
            if role is None:
                raise ResourceNotFoundError(f"Role '{payload.role_code}' does not exist")
            user.role_id = role.role_id
        if payload.status is not None:
            user.status = payload.status
            account.status = payload.status
        if payload.password is not None:
            account.password_hash = hash_password(payload.password.get_secret_value())

        user.updated_at = datetime.now(timezone.utc)
        account.updated_at = datetime.now(timezone.utc)
        self._flush()
        self._audit(
            "USER_UPDATED_BY_ADMIN",
            "users",
            user.user_id,
            actor_id=admin_id,
            before_state=before_state,
            after_state={"display_name": user.display_name, "status": user.status, "role_id": user.role_id},
        )
        self._commit()
        self.db.refresh(user)
        self.db.refresh(account)
        role = self.db.get(Role, user.role_id)
        return {
            "user_id": user.user_id,
            "role_id": user.role_id,
            "role_code": role.code if role else "unknown",
            "display_name": user.display_name,
            "username": account.username,
            "status": account.status,
            "last_login_at": account.last_login_at,
            "created_at": user.created_at,
            "updated_at": user.updated_at,
        }

    def create_bed(self, payload: EmergencyBedCreate, admin_id: UUID) -> EmergencyBed:
        if self.db.scalar(select(EmergencyBed).where(EmergencyBed.bed_number == payload.bed_number)) is not None:
            raise ConflictError(f"Số giường '{payload.bed_number}' đã tồn tại")
        bed = EmergencyBed(**payload.model_dump())
        self.db.add(bed)
        self._flush()
        self._audit(
            "BED_CREATED",
            "emergency_beds",
            bed.bed_id,
            actor_id=admin_id,
            after_state={"bed_number": bed.bed_number, "status": bed.status},
        )
        self._commit()
        self.db.refresh(bed)
        return bed

    def update_bed(self, bed_id: UUID, payload: EmergencyBedUpdate, actor_id: UUID) -> EmergencyBed:
        bed = self.db.get(EmergencyBed, bed_id)
        if bed is None:
            raise ResourceNotFoundError("Không tìm thấy giường với ID đã cho")
        before_state = {
            "bed_number": bed.bed_number,
            "status": bed.status,
            "is_active": bed.is_active,
            "area": bed.area,
        }
        if payload.bed_number is not None and payload.bed_number != bed.bed_number:
            if self.db.scalar(select(EmergencyBed).where(EmergencyBed.bed_number == payload.bed_number)) is not None:
                raise ConflictError(f"Số giường '{payload.bed_number}' đã tồn tại")
            bed.bed_number = payload.bed_number
        if payload.area is not None:
            bed.area = payload.area
        if payload.status is not None:
            bed.status = payload.status
        if payload.is_active is not None:
            bed.is_active = payload.is_active
        bed.updated_at = datetime.now(timezone.utc)
        self._flush()
        self._audit(
            "BED_UPDATED",
            "emergency_beds",
            bed.bed_id,
            actor_id=actor_id,
            before_state=before_state,
            after_state={"bed_number": bed.bed_number, "status": bed.status, "is_active": bed.is_active},
        )
        self._commit()
        self.db.refresh(bed)
        return bed

    def list_audit_events(
        self,
        *,
        actor_id: UUID | None = None,
        action: str | None = None,
        entity_type: str | None = None,
        visit_id: UUID | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[AuditEvent]:
        stmt = select(AuditEvent)
        if actor_id:
            stmt = stmt.where(AuditEvent.actor_id == actor_id)
        if action:
            stmt = stmt.where(AuditEvent.action == action)
        if entity_type:
            stmt = stmt.where(AuditEvent.entity_type == entity_type)
        if visit_id:
            stmt = stmt.where(AuditEvent.visit_id == visit_id)
        return list(
            self.db.scalars(
                stmt.order_by(AuditEvent.occurred_at.desc())
                .offset(offset)
                .limit(limit)
            )
        )

    def get_dashboard_metrics(self) -> dict:
        total_active_patients = int(
            self.db.scalar(
                select(func.count(EdVisit.visit_id)).where(
                    EdVisit.status.not_in(["discharged", "left", "cancelled"])
                )
            )
            or 0
        )
        waiting_patients = int(
            self.db.scalar(
                select(func.count(QueueEntry.queue_entry_id)).where(
                    QueueEntry.status == "waiting"
                )
            )
            or 0
        )
        in_treatment_patients = int(
            self.db.scalar(
                select(func.count(EdVisit.visit_id)).where(
                    EdVisit.status == "in_treatment"
                )
            )
            or 0
        )
        critical_cases = int(
            self.db.scalar(
                select(func.count(QueueEntry.queue_entry_id)).where(
                    QueueEntry.status == "waiting",
                    QueueEntry.effective_esi.in_([1, 2]),
                )
            )
            or 0
        )

        beds = list(self.db.scalars(select(EmergencyBed).where(EmergencyBed.is_active.is_(True))))
        total_beds = len(beds)
        available_beds = sum(1 for b in beds if b.status == "available")
        occupied_beds = sum(1 for b in beds if b.status == "occupied")
        cleaning_beds = sum(1 for b in beds if b.status == "cleaning")
        maintenance_beds = sum(1 for b in beds if b.status in ("maintenance", "out_of_service"))
        bed_occupancy_rate = round(occupied_beds / total_beds, 4) if total_beds > 0 else 0.0

        avg_wait = self.db.scalar(
            select(func.avg(QueueEntry.waiting_seconds)).where(
                QueueEntry.status == "waiting"
            )
        )
        average_waiting_seconds = int(avg_wait) if avg_wait is not None else 0

        esi_rows = self.db.execute(
            select(QueueEntry.effective_esi, func.count(QueueEntry.queue_entry_id))
            .where(
                QueueEntry.status.in_(["waiting", "called", "exception"]),
                QueueEntry.effective_esi.is_not(None),
            )
            .group_by(QueueEntry.effective_esi)
        ).all()
        esi_distribution = {level: 0 for level in range(1, 6)}
        for esi_level, count in esi_rows:
            if esi_level in esi_distribution:
                esi_distribution[esi_level] = count

        return {
            "total_active_patients": total_active_patients,
            "waiting_patients": waiting_patients,
            "in_treatment_patients": in_treatment_patients,
            "critical_cases": critical_cases,
            "available_beds": available_beds,
            "occupied_beds": occupied_beds,
            "cleaning_beds": cleaning_beds,
            "maintenance_beds": maintenance_beds,
            "total_beds": total_beds,
            "bed_occupancy_rate": bed_occupancy_rate,
            "average_waiting_seconds": average_waiting_seconds,
            "esi_distribution": esi_distribution,
        }
