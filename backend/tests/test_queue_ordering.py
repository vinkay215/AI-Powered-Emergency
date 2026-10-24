import pytest
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from uuid import UUID, uuid4
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.compiler import compiles

from app.models import (
    Base,
    User,
    Role,
    Patient,
    EdVisit,
    TriageAssessment,
    AiPrediction,
    QueuePolicy,
    QueueEntry,
)
from app.repositories.emergency import EmergencyRepository, InvalidStateError, ConflictError
from app.schemas.emergency import (
    ClinicalReviewCreate,
    QueueEntryCreate,
    QueueEntryUpdate,
    EdVisitUpdate,
    AuthenticatedUser,
)
from app.main import app
from app.api.dependencies import get_repository, get_current_user


import sqlite3
from sqlalchemy import event
from sqlalchemy.pool import StaticPool

sqlite3.register_adapter(UUID, lambda u: str(u))


@compiles(JSONB, "sqlite")
def compile_jsonb_sqlite(type_, compiler, **kw):
    return "JSON"


@pytest.fixture
def db_session():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def register_sqlite_functions(dbapi_connection, connection_record):
        if isinstance(dbapi_connection, sqlite3.Connection):
            dbapi_connection.create_function(
                "clock_timestamp", 0, lambda: datetime.now(timezone.utc).isoformat()
            )
            dbapi_connection.create_function("gen_random_uuid", 0, lambda: str(uuid4()))

    with engine.connect() as conn:
        conn.execute(text("ATTACH DATABASE ':memory:' AS ai_emergency_research"))
        conn.commit()
        Base.metadata.create_all(conn)

    session = Session(engine)
    
    # Seed default role & user
    role = Role(role_id=1, code="doctor", name="Bác sĩ cấp cứu")
    user = User(
        user_id=uuid4(),
        role_id=1,
        display_name="BS. Nguyen Van A",
        status="active",
    )
    # Seed active queue policy: ESI weight = 10, waiting time weight = 0.5 per minute
    policy = QueuePolicy(
        policy_id=uuid4(),
        name="ED Standard Triage Policy",
        version=1,
        formula_description="Score = (6 - ESI) * 10 + (wait_min * 0.5)",
        esi_weight=Decimal("10.0"),
        waiting_time_weight=Decimal("0.5"),
        active=True,
        effective_from=datetime.now(timezone.utc) - timedelta(days=1),
    )
    session.add_all([role, user, policy])
    session.commit()

    yield session
    session.close()


def create_sample_visit(session: Session, arrived_offset_minutes: int = 10) -> tuple[EdVisit, AiPrediction, User]:
    user = session.query(User).first()
    patient = Patient(
        patient_id=uuid4(),
        patient_code=f"BN-{uuid4().hex[:6]}",
        biological_sex="male",
    )
    arrived_at = datetime.now(timezone.utc) - timedelta(minutes=arrived_offset_minutes)
    visit = EdVisit(
        visit_id=uuid4(),
        visit_code=f"ED-{uuid4().hex[:6]}",
        patient_id=patient.patient_id,
        arrived_at=arrived_at,
        status="triage_in_progress",
    )
    assessment = TriageAssessment(
        assessment_id=uuid4(),
        visit_id=visit.visit_id,
        assessment_number=1,
        assessed_at=arrived_at,
        chief_complaint="Khó thở, đau ngực",
        recorded_by=user.user_id,
        ready_for_inference=True,
    )
    prediction = AiPrediction(
        prediction_id=uuid4(),
        assessment_id=assessment.assessment_id,
        model_version_id=uuid4(),
        status="succeeded",
        predicted_esi=3,
        confidence=Decimal("0.85"),
        requested_at=arrived_at,
        completed_at=arrived_at,
        input_snapshot={},
        class_probabilities={},
        xai_explanation={},
        latency_ms=120,
    )
    session.add_all([patient, visit, assessment, prediction])
    session.commit()
    return visit, prediction, user


def test_clinical_review_confirmed_enqueues_patient_with_calculated_score(db_session: Session):
    repo = EmergencyRepository(db_session)
    visit, prediction, doctor = create_sample_visit(db_session, arrived_offset_minutes=20)

    # Bác sĩ xác nhận ESI 3 (giữ nguyên AI ESI)
    payload = ClinicalReviewCreate(
        doctor_id=doctor.user_id,
        decision="confirmed",
        final_esi=3,
    )
    review = repo.create_review(prediction.prediction_id, payload)

    assert review.final_esi == 3
    assert review.decision == "confirmed"

    # Kiểm tra visit được cập nhật trạng thái 'queued'
    db_session.refresh(visit)
    assert visit.status == "queued"

    # Kiểm tra QueueEntry được tự động tạo với điểm ưu tiên chính xác
    # (6 - 3) * 10 = 30; cộng điểm thời gian chờ 20 phút * 0.5 = 10 -> priority_score ~ 40
    queue_entry = db_session.query(QueueEntry).filter_by(visit_id=visit.visit_id).first()
    assert queue_entry is not None
    assert queue_entry.status == "waiting"
    assert queue_entry.effective_esi == 3
    assert queue_entry.priority_score >= Decimal("39.0")


def test_clinical_review_override_updates_queue_priority_and_reorders(db_session: Session):
    repo = EmergencyRepository(db_session)
    # Bệnh nhân 1: ESI 3, chờ 10 phút -> Điểm ~ (6 - 3)*10 + 10*0.5 = 35
    visit1, pred1, doc = create_sample_visit(db_session, arrived_offset_minutes=10)
    repo.create_review(pred1.prediction_id, ClinicalReviewCreate(doctor_id=doc.user_id, decision="confirmed", final_esi=3))

    # Bệnh nhân 2: Ban đầu AI dự đoán ESI 4 (ít nguy cấp)
    visit2, pred2, _ = create_sample_visit(db_session, arrived_offset_minutes=5)
    pred2.predicted_esi = 4
    db_session.commit()

    # Bác sĩ khám thấy diễn tiến xấu, ghi đè ESI từ 4 -> 1 (Nguy kịch)
    review_override = ClinicalReviewCreate(
        doctor_id=doc.user_id,
        decision="overridden",
        final_esi=1,
        override_reason="Bệnh nhân đột ngột suy hô hấp cấp, SpO2 giảm dưới 85%",
    )
    repo.create_review(pred2.prediction_id, review_override)

    # Kiểm tra hàng đợi: Bệnh nhân 2 (ESI 1) phải nhảy lên ĐỨNG ĐẦU hàng đợi
    queue = repo.list_queue()
    assert len(queue) == 2
    assert queue[0].visit_id == visit2.visit_id  # Đứng đầu vì ESI 1 (điểm ~ 50+)
    assert queue[0].effective_esi == 1
    assert queue[1].visit_id == visit1.visit_id  # Đứng sau vì ESI 3 (điểm ~ 35)


def test_visit_status_transitions_synchronize_queue_entry(db_session: Session):
    repo = EmergencyRepository(db_session)
    visit, prediction, doc = create_sample_visit(db_session)
    repo.create_review(prediction.prediction_id, ClinicalReviewCreate(doctor_id=doc.user_id, decision="confirmed", final_esi=3))

    # Ca bệnh được chuyển vào phòng khám / giường điều trị: in_treatment
    repo.update_visit(visit.visit_id, EdVisitUpdate(status="in_treatment"))
    
    queue_entry = db_session.query(QueueEntry).filter_by(visit_id=visit.visit_id).first()
    assert queue_entry.status == "in_treatment"

    # Bệnh nhân không còn nằm trong danh sách chờ khám
    waiting_queue = repo.list_queue()
    assert not any(q.visit_id == visit.visit_id for q in waiting_queue)

    # Ca bệnh hoàn tất xuất viện: discharged
    repo.update_visit(visit.visit_id, EdVisitUpdate(status="discharged", disposition="Xuất viện về nhà"))
    db_session.refresh(queue_entry)
    assert queue_entry.status == "closed"
    assert queue_entry.closed_at is not None


def test_concurrency_and_idempotency_prevents_duplicate_active_queue_entries(db_session: Session):
    repo = EmergencyRepository(db_session)
    visit, _, _ = create_sample_visit(db_session)

    # Gọi tạo queue entry lần 1
    q1 = repo.create_queue_entry(
        visit.visit_id,
        QueueEntryCreate(effective_esi=3, waiting_seconds=120)
    )
    assert q1.status == "waiting"

    # Giả lập request đồng thời / gọi lại lần 2 cho cùng 1 visit
    q2 = repo.create_queue_entry(
        visit.visit_id,
        QueueEntryCreate(effective_esi=2, waiting_seconds=300)
    )

    # Cùng 1 bản ghi được cập nhật, không tạo 2 bản ghi active bị trùng
    assert q1.queue_entry_id == q2.queue_entry_id
    assert q2.effective_esi == 2
    
    active_entries = db_session.query(QueueEntry).filter_by(visit_id=visit.visit_id).all()
    assert len(active_entries) == 1


def test_api_patch_visit_endpoint(db_session: Session):
    repo = EmergencyRepository(db_session)
    visit, pred, doc = create_sample_visit(db_session)
    repo.create_review(pred.prediction_id, ClinicalReviewCreate(doctor_id=doc.user_id, decision="confirmed", final_esi=3))

    app.dependency_overrides[get_repository] = lambda: repo
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=doc.user_id,
        username="doc@test",
        display_name="BS Test",
        role="doctor",
    )

    client = TestClient(app)
    response = client.patch(
        f"/api/v1/visits/{visit.visit_id}",
        json={"status": "in_treatment", "disposition": "Chuyển khoa Hồi sức cấp cứu"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "in_treatment"
    assert data["disposition"] == "Chuyển khoa Hồi sức cấp cứu"

    # Kiểm tra queue API đồng bộ
    q_resp = client.get("/api/v1/queue")
    assert q_resp.status_code == 200
    # Vì đã in_treatment nên không còn trong queue waiting
    assert not any(item["visit_id"] == str(visit.visit_id) for item in q_resp.json())
