import pytest
import os
import tempfile
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from uuid import UUID, uuid4
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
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
    """Kiểm thử xác nhận ESI: tạo bản ghi hàng đợi với điểm ưu tiên tính chính xác theo ESI và thời gian chờ."""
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
    """Kiểm thử ghi đè ESI: tính lại điểm ưu tiên và sắp xếp lại vị trí hàng đợi tức thời."""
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


def test_equal_esi_tie_breaking_order(db_session: Session):
    """Kiểm thử trường hợp ESI bằng nhau:
    1. Cùng ESI -> Bệnh nhân có thời gian chờ lâu hơn đứng trước.
    2. Cùng ESI và cùng thời gian chờ -> Bệnh nhân nào vào hàng đợi trước (entered_at cũ hơn) đứng trước.
    """
    repo = EmergencyRepository(db_session)
    now = datetime.now(timezone.utc)
    
    # Bệnh nhân A: ESI 2, đến cách đây 30 phút -> chờ 30 phút
    visit_a, pred_a, doc = create_sample_visit(db_session, arrived_offset_minutes=30)
    pred_a.predicted_esi = 2
    db_session.commit()
    repo.create_review(pred_a.prediction_id, ClinicalReviewCreate(doctor_id=doc.user_id, decision="confirmed", final_esi=2))

    # Bệnh nhân B: ESI 2, đến cách đây 10 phút -> chờ 10 phút, vào lúc now
    visit_b, pred_b, _ = create_sample_visit(db_session, arrived_offset_minutes=10)
    pred_b.predicted_esi = 2
    db_session.commit()
    repo.create_review(pred_b.prediction_id, ClinicalReviewCreate(doctor_id=doc.user_id, decision="confirmed", final_esi=2))

    # Bệnh nhân C: ESI 2, đến cách đây 10 phút, nhưng vào sau bệnh nhân B 5 giây
    visit_c, pred_c, _ = create_sample_visit(db_session, arrived_offset_minutes=10)
    pred_c.predicted_esi = 2
    db_session.commit()
    repo.create_review(pred_c.prediction_id, ClinicalReviewCreate(doctor_id=doc.user_id, decision="confirmed", final_esi=2))
    
    # Giả lập chỉnh entered_at của C trễ hơn B 5 giây để kiểm thử tie-breaker entered_at
    entry_b = db_session.query(QueueEntry).filter_by(visit_id=visit_b.visit_id).first()
    entry_c = db_session.query(QueueEntry).filter_by(visit_id=visit_c.visit_id).first()
    entry_b.entered_at = now - timedelta(seconds=10)
    entry_c.entered_at = now - timedelta(seconds=5)
    # Cả B và C đều có cùng điểm ưu tiên
    entry_c.priority_score = entry_b.priority_score
    db_session.commit()

    queue = repo.list_queue()
    assert len(queue) == 3

    # Thứ tự mong đợi:
    # 1. Bệnh nhân A: Chờ lâu nhất (30 phút -> score ~ 55) -> Vị trí 1
    # 2. Bệnh nhân B: Chờ 10 phút, entered_at sớm hơn C -> Vị trí 2
    # 3. Bệnh nhân C: Chờ 10 phút, entered_at trễ hơn B -> Vị trí 3
    assert queue[0].visit_id == visit_a.visit_id
    assert queue[1].visit_id == visit_b.visit_id
    assert queue[2].visit_id == visit_c.visit_id


def test_mathematical_precision_of_priority_score_against_policy_formula(db_session: Session):
    """Đối chiếu kết quả tính điểm ưu tiên với công thức chuẩn của bệnh viện:
    Score = (6 - ESI) * esi_weight + (waiting_seconds / 60) * waiting_time_weight
    
    Chính sách mẫu:
    - esi_weight = 10.0
    - waiting_time_weight = 0.5 (mỗi phút chờ được cộng 0.5 điểm)
    """
    repo = EmergencyRepository(db_session)
    policy = repo._get_active_queue_policy()

    # Case 1: ESI 1, vừa đến (0 phút chờ) -> (6 - 1) * 10 + 0 = 50.0
    score_esi1_0m = repo._calculate_priority_score(1, 0, policy)
    assert score_esi1_0m == Decimal("50.0")

    # Case 2: ESI 2, chờ 20 phút (1200 giây) -> (6 - 2) * 10 + 20 * 0.5 = 40.0 + 10.0 = 50.0
    score_esi2_20m = repo._calculate_priority_score(2, 1200, policy)
    assert score_esi2_20m == Decimal("50.0")

    # Case 3: ESI 3, chờ 50 phút (3000 giây) -> (6 - 3) * 10 + 50 * 0.5 = 30.0 + 25.0 = 55.0
    score_esi3_50m = repo._calculate_priority_score(3, 3000, policy)
    assert score_esi3_50m == Decimal("55.0")

    # Case 4: ESI 5, chờ 10 phút (600 giây) -> (6 - 5) * 10 + 10 * 0.5 = 10.0 + 5.0 = 15.0
    score_esi5_10m = repo._calculate_priority_score(5, 600, policy)
    assert score_esi5_10m == Decimal("15.0")

    # Xác nhận: Bệnh nhân ESI 3 chờ 50 phút (55.0) sẽ vượt lên trước ESI 1 mới đến (50.0)
    # Đây là nguyên lý chống bỏ quên bệnh nhân (starvation prevention) trong điều phối cấp cứu
    assert score_esi3_50m > score_esi1_0m


def test_all_encounter_status_transitions_comprehensive(db_session: Session):
    """Kiểm thử toàn diện các trạng thái của Encounter:
    - queued -> in_treatment: queue_entry chuyển thành in_treatment (rời hàng đợi chờ).
    - in_treatment -> admitted: queue_entry đóng (closed) kèm mốc closed_at.
    - queued -> discharged: queue_entry đóng (closed) kèm mốc closed_at.
    - queued -> left (bệnh nhân bỏ về): queue_entry đóng (closed).
    - queued -> cancelled: queue_entry đóng (closed).
    - in_treatment -> queued: queue_entry mở lại thành waiting.
    """
    repo = EmergencyRepository(db_session)
    visit, pred, doc = create_sample_visit(db_session)
    repo.create_review(pred.prediction_id, ClinicalReviewCreate(doctor_id=doc.user_id, decision="confirmed", final_esi=3))

    entry = db_session.query(QueueEntry).filter_by(visit_id=visit.visit_id).first()
    assert entry.status == "waiting"

    # 1. Chuyển vào điều trị
    repo.update_visit(visit.visit_id, EdVisitUpdate(status="in_treatment"))
    db_session.refresh(entry)
    assert entry.status == "in_treatment"
    assert not any(q.visit_id == visit.visit_id for q in repo.list_queue())

    # 2. Nhập viện nội trú (admitted)
    repo.update_visit(visit.visit_id, EdVisitUpdate(status="admitted", disposition="Nhập khoa Hồi sức tích cực"))
    db_session.refresh(entry)
    assert entry.status == "closed"
    assert entry.closed_at is not None

    # 3. Tạo ca thứ 2 kiểm tra xuất viện trực tiếp (discharged)
    v2, p2, _ = create_sample_visit(db_session)
    repo.create_review(p2.prediction_id, ClinicalReviewCreate(doctor_id=doc.user_id, decision="confirmed", final_esi=3))
    e2 = db_session.query(QueueEntry).filter_by(visit_id=v2.visit_id).first()
    repo.update_visit(v2.visit_id, EdVisitUpdate(status="discharged", disposition="Ra về"))
    db_session.refresh(e2)
    assert e2.status == "closed"

    # 4. Tạo ca thứ 3 kiểm tra bệnh nhân tự ý bỏ về (left)
    v3, p3, _ = create_sample_visit(db_session)
    repo.create_review(p3.prediction_id, ClinicalReviewCreate(doctor_id=doc.user_id, decision="confirmed", final_esi=3))
    e3 = db_session.query(QueueEntry).filter_by(visit_id=v3.visit_id).first()
    repo.update_visit(v3.visit_id, EdVisitUpdate(status="left"))
    db_session.refresh(e3)
    assert e3.status == "closed"

    # 5. Tạo ca thứ 4 kiểm tra hủy ca (cancelled)
    v4, p4, _ = create_sample_visit(db_session)
    repo.create_review(p4.prediction_id, ClinicalReviewCreate(doctor_id=doc.user_id, decision="confirmed", final_esi=3))
    e4 = db_session.query(QueueEntry).filter_by(visit_id=v4.visit_id).first()
    repo.update_visit(v4.visit_id, EdVisitUpdate(status="cancelled"))
    db_session.refresh(e4)
    assert e4.status == "closed"

    # 6. Quay trở lại hàng đợi từ in_treatment -> queued
    v5, p5, _ = create_sample_visit(db_session)
    repo.create_review(p5.prediction_id, ClinicalReviewCreate(doctor_id=doc.user_id, decision="confirmed", final_esi=3))
    repo.update_visit(v5.visit_id, EdVisitUpdate(status="in_treatment"))
    repo.update_visit(v5.visit_id, EdVisitUpdate(status="queued"))
    e5 = db_session.query(QueueEntry).filter_by(visit_id=v5.visit_id).first()
    assert e5.status == "waiting"
    assert any(q.visit_id == v5.visit_id for q in repo.list_queue())


def test_concurrency_and_idempotency_prevents_duplicate_active_queue_entries(db_session: Session):
    """Kiểm thử tính lũy đẳng (Idempotency):
    Gửi nhiều yêu cầu xếp hàng cho cùng 1 encounter sẽ cập nhật bản ghi hiện tại chứ không tạo bản ghi trùng lặp.
    """
    repo = EmergencyRepository(db_session)
    visit, _, _ = create_sample_visit(db_session)

    # Lần 1: Xếp hàng ESI 3, chờ 120s
    q1 = repo.create_queue_entry(
        visit.visit_id,
        QueueEntryCreate(effective_esi=3, waiting_seconds=120)
    )
    assert q1.status == "waiting"

    # Lần 2: Xếp hàng lại ESI 2, chờ 300s
    q2 = repo.create_queue_entry(
        visit.visit_id,
        QueueEntryCreate(effective_esi=2, waiting_seconds=300)
    )

    # Lần 3: Xếp hàng lại ESI 1, chờ 600s
    q3 = repo.create_queue_entry(
        visit.visit_id,
        QueueEntryCreate(effective_esi=1, waiting_seconds=600)
    )

    # Đảm bảo chỉ tồn tại duy nhất 1 bản ghi QueueEntry cho visit này
    assert q1.queue_entry_id == q2.queue_entry_id == q3.queue_entry_id
    assert q3.effective_esi == 1
    
    entries = db_session.query(QueueEntry).filter_by(visit_id=visit.visit_id).all()
    assert len(entries) == 1


def test_multithreaded_concurrent_queue_updates():
    """Kiểm thử đa luồng (Multi-threaded Concurrency):
    Sử dụng ThreadPoolExecutor với 5 worker chạy đồng thời 10 request xếp hàng cho cùng 1 ca bệnh.
    Xác nhận không xảy ra deadlock hay race condition, số lượng bản ghi QueueEntry duy nhất = 1.
    """
    temp_dir = tempfile.mkdtemp()
    main_db = os.path.join(temp_dir, "concurrent_main.db")
    schema_db = os.path.join(temp_dir, "concurrent_schema.db")

    engine = create_engine(
        f"sqlite:///{main_db}?timeout=30",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def on_connect(dbapi_conn, _):
        if isinstance(dbapi_conn, sqlite3.Connection):
            dbapi_conn.execute(f"ATTACH DATABASE '{schema_db}' AS ai_emergency_research")
            dbapi_conn.create_function("clock_timestamp", 0, lambda: datetime.now(timezone.utc).isoformat())
            dbapi_conn.create_function("gen_random_uuid", 0, lambda: str(uuid4()))

    with engine.connect() as conn:
        conn.execute(text("PRAGMA journal_mode=WAL"))
        Base.metadata.create_all(conn)

    # Tạo dữ liệu ban đầu
    with Session(engine) as s:
        role = Role(role_id=1, code="doctor", name="Doctor")
        user = User(user_id=uuid4(), role_id=1, display_name="Dr. MultiThread", status="active")
        policy = QueuePolicy(
            policy_id=uuid4(),
            name="Policy",
            version=1,
            formula_description="Formula",
            esi_weight=Decimal("10.0"),
            waiting_time_weight=Decimal("0.5"),
            active=True,
            effective_from=datetime.now(timezone.utc),
        )
        patient = Patient(patient_id=uuid4(), patient_code="BN-CONC-1", biological_sex="female")
        visit = EdVisit(
            visit_id=uuid4(),
            visit_code="ED-CONC-1",
            patient_id=patient.patient_id,
            arrived_at=datetime.now(timezone.utc),
            status="registered",
        )
        s.add_all([role, user, policy, patient, visit])
        s.commit()
        target_visit_id = visit.visit_id

    # 10 worker đồng thời thực hiện xếp hàng
    def concurrent_enqueue(idx: int):
        with Session(engine) as s:
            repo = EmergencyRepository(s)
            repo.create_queue_entry(
                target_visit_id,
                QueueEntryCreate(effective_esi=2 + (idx % 3), waiting_seconds=60 * idx)
            )
            return True

    with ThreadPoolExecutor(max_workers=5) as executor:
        results = list(executor.map(concurrent_enqueue, range(10)))

    # Tất cả các thread hoàn thành thành công không gặp lỗi
    assert all(res is True for res in results)

    # Đảm bảo duy nhất 1 bản ghi QueueEntry cho ca bệnh đó
    with Session(engine) as s:
        entries = s.query(QueueEntry).filter_by(visit_id=target_visit_id).all()
        assert len(entries) == 1
        assert entries[0].status == "waiting"


def test_api_patch_visit_endpoint(db_session: Session):
    """Kiểm thử API PATCH /visits/{id}: Cập nhật trạng thái và tự động đồng bộ hàng đợi."""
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

    # Kiểm tra queue API đồng bộ: đã in_treatment thì không còn trong danh sách waiting
    q_resp = client.get("/api/v1/queue")
    assert q_resp.status_code == 200
    assert not any(item["visit_id"] == str(visit.visit_id) for item in q_resp.json())


def test_api_queue_endpoint_sorting_and_schema_validation(db_session: Session):
    """Kiểm thử API GET /queue:
    - Trả về danh sách được sắp xếp giảm dần nghiêm ngặt theo priority_score.
    - Đúng chuẩn định dạng schema QueueEntryRead.
    """
    repo = EmergencyRepository(db_session)
    user = db_session.query(User).first()

    # Tạo 4 ca bệnh với các mức ESI khác nhau
    for offset, esi in [(5, 4), (10, 2), (20, 1), (30, 3)]:
        v, p, _ = create_sample_visit(db_session, arrived_offset_minutes=offset)
        p.predicted_esi = esi
        db_session.commit()
        repo.create_review(p.prediction_id, ClinicalReviewCreate(doctor_id=user.user_id, decision="confirmed", final_esi=esi))

    app.dependency_overrides[get_repository] = lambda: repo
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        user_id=user.user_id,
        username="doc@test",
        display_name="BS Test",
        role="doctor",
    )

    client = TestClient(app)
    response = client.get("/api/v1/queue?limit=50")
    assert response.status_code == 200
    items = response.json()

    assert len(items) == 4
    scores = [float(item["priority_score"]) for item in items]
    
    # Kiểm tra thứ tự giảm dần nghiêm ngặt của priority_score
    assert scores == sorted(scores, reverse=True)

    # Kiểm tra tính toàn vẹn của schema trả về
    for item in items:
        assert "queue_entry_id" in item
        assert "visit_id" in item
        assert "effective_esi" in item
        assert "priority_score" in item
        assert item["status"] == "waiting"
        assert item["entered_at"] is not None
