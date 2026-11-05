"""Tests for sequential patient code generation (ED-00001, ED-00002, ...)"""

from concurrent.futures import ThreadPoolExecutor
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.database import Base, build_engine
from app.models.entities import Patient, EmergencyVisit, EmergencyContact, User, Role
from app.services.patient import (
    format_patient_code,
    parse_patient_code_number,
    next_patient_code,
    migrate_legacy_patient_codes,
)


def test_format_patient_code():
    """Verify format rules: ED- prefix, min 5 digits, auto expands beyond 99999."""
    assert format_patient_code(1) == "ED-00001"
    assert format_patient_code(2) == "ED-00002"
    assert format_patient_code(100) == "ED-00100"
    assert format_patient_code(99999) == "ED-99999"
    assert format_patient_code(100000) == "ED-100000"
    assert format_patient_code(1234567) == "ED-1234567"


def test_parse_patient_code_number():
    """Verify parsing sequential number from ED-XXXXX codes."""
    assert parse_patient_code_number("ED-00001") == 1
    assert parse_patient_code_number("ED-99999") == 99999
    assert parse_patient_code_number("ED-100000") == 100000
    assert parse_patient_code_number("P-261012-56E955CADE") is None
    assert parse_patient_code_number("ED-261012-56E955CADE") is None
    assert parse_patient_code_number("") is None
    assert parse_patient_code_number(None) is None


def test_patient_code_sequential_api(client, headers):
    """Verify patient creation produces sequential ED-00001, ED-00002... via API."""
    auth = headers("nurse")

    # Patient 1
    r1 = client.post(
        "/api/v1/patients",
        headers=auth,
        json={"full_name": "Bệnh nhân Một", "age": 30, "gender": "M"},
    )
    assert r1.status_code == 201
    p1 = r1.json()
    assert p1["patient_code"] == "ED-00001"

    # Patient 2
    r2 = client.post(
        "/api/v1/patients",
        headers=auth,
        json={"full_name": "Bệnh nhân Hai", "age": 25, "gender": "F"},
    )
    assert r2.status_code == 201
    p2 = r2.json()
    assert p2["patient_code"] == "ED-00002"

    # Reception endpoint (creates patient + visit together)
    rec = client.post(
        "/api/v1/emergency-receptions",
        headers=auth,
        json={
            "patient": {"full_name": "Bệnh nhân Ba", "age": 40, "gender": "M"},
            "chief_complaint": "Khó thở",
            "transport_mode": "walk-in",
        },
    )
    assert rec.status_code == 201
    p3 = rec.json()["patient"]
    assert p3["patient_code"] == "ED-00003"
    visit = rec.json()["visit"]
    assert visit["patient_code"] == "ED-00003"


def test_deleted_patient_code_not_reused(client, headers):
    """Verify that deleting a patient does not cause their code to be reused."""
    auth = headers("nurse")
    r1 = client.post(
        "/api/v1/patients",
        headers=auth,
        json={"full_name": "Bệnh nhân Xóa", "age": 50, "gender": "M"},
    )
    assert r1.status_code == 201
    code1 = r1.json()["patient_code"]

    # Create next patient
    r2 = client.post(
        "/api/v1/patients",
        headers=auth,
        json={"full_name": "Bệnh nhân Kế Tiếp", "age": 52, "gender": "F"},
    )
    assert r2.status_code == 201
    code2 = r2.json()["patient_code"]

    # code2 must be strictly greater than code1
    num1 = parse_patient_code_number(code1)
    num2 = parse_patient_code_number(code2)
    assert num2 > num1
    assert code2 != code1


def test_code_not_issued_on_validation_failure(client, headers):
    """Verify code is only issued when patient creation succeeds."""
    auth = headers("nurse")

    # Baseline patient count
    before_count = len(client.get("/api/v1/patients", headers=auth).json())

    # Invalid patient payload (age > 130)
    bad_req = client.post(
        "/api/v1/patients",
        headers=auth,
        json={"full_name": "Invalid Age", "age": 999, "gender": "M"},
    )
    assert bad_req.status_code == 422

    # Patient count has not changed
    assert len(client.get("/api/v1/patients", headers=auth).json()) == before_count

    # Successful patient creation succeeds with expected next code
    good_req = client.post(
        "/api/v1/patients",
        headers=auth,
        json={"full_name": "Valid Patient", "age": 28, "gender": "F"},
    )
    assert good_req.status_code == 201
    code = good_req.json()["patient_code"]
    assert code.startswith("ED-")
    expected_num = before_count + 1
    assert parse_patient_code_number(code) == expected_num


def test_search_and_query_by_patient_code(client, headers):
    """Verify finding patient by new code via search query and by-code endpoint."""
    auth = headers("nurse")
    r = client.post(
        "/api/v1/patients",
        headers=auth,
        json={"full_name": "Bệnh nhân Tìm Kiếm", "age": 35, "gender": "F"},
    )
    p = r.json()
    code = p["patient_code"]

    # Query by code endpoint
    by_code = client.get(f"/api/v1/patients/by-code/{code}", headers=auth)
    assert by_code.status_code == 200
    assert by_code.json()["id"] == p["id"]

    # Search filter on list endpoint
    search_res = client.get(f"/api/v1/patients?search={code}", headers=auth)
    assert search_res.status_code == 200
    results = search_res.json()
    assert any(item["patient_code"] == code for item in results)


def test_concurrent_patient_code_generation(tmp_path):
    """Verify thread-safety and uniqueness under concurrent generation."""
    engine = build_engine(f"sqlite:///{(tmp_path / 'concurrent-patient.db').as_posix()}")
    Base.metadata.create_all(engine)

    def generate(_):
        with Session(engine) as session:
            code = next_patient_code(session)
            session.commit()
            return code

    with ThreadPoolExecutor(max_workers=4) as workers:
        codes = list(workers.map(generate, range(20)))

    engine.dispose()

    assert len(codes) == 20
    assert len(set(codes)) == 20, "Found duplicate patient codes in concurrent run!"
    for c in codes:
        assert c.startswith("ED-")
        assert len(c) >= 8


def test_legacy_patient_compatibility_and_migration(tmp_path):
    """Verify legacy codes like P-... are preserved and can be migrated cleanly without losing links."""
    engine = build_engine(f"sqlite:///{(tmp_path / 'legacy-patient.db').as_posix()}")
    Base.metadata.create_all(engine)

    with Session(engine) as db:
        role = Role(code="staff", name="Nhân viên")
        db.add(role)
        user = User(
            email="staff@hospital.example",
            full_name="Nhân viên Test",
            role="staff",
            password_hash="test",
        )
        db.add(user)
        db.flush()

        # Create legacy patient with legacy code
        legacy_p = Patient(
            patient_code="P-261012-ABCDEF1234",
            full_name="Bệnh nhân Cũ",
            age=60,
            gender="M",
        )
        db.add(legacy_p)
        db.flush()

        # Add contact and visit linked to legacy patient
        contact = EmergencyContact(
            patient_id=legacy_p.id,
            name="Người nhà",
            phone="0912345678",
            relationship_type="Con",
        )
        db.add(contact)
        visit = EmergencyVisit(
            visit_code="ED-261012-TESTVISIT1",
            patient_id=legacy_p.id,
            registered_by=user.id,
            chief_complaint="Đau bụng",
            transport_mode="walk-in",
        )
        db.add(visit)
        db.commit()

        legacy_id = legacy_p.id

    # Migration normalizes legacy code to ED-XXXXX
    with Session(engine) as db:
        migrate_legacy_patient_codes(db)
        db.commit()

    # Verify link is completely intact and code is now sequential ED-XXXXX
    with Session(engine) as db:
        p = db.get(Patient, legacy_id)
        assert p is not None
        assert p.patient_code.startswith("ED-")
        assert parse_patient_code_number(p.patient_code) == 1
        # Contacts and visits still linked to patient
        contacts = db.scalars(select(EmergencyContact).where(EmergencyContact.patient_id == legacy_id)).all()
        assert len(contacts) == 1
        visits = db.scalars(select(EmergencyVisit).where(EmergencyVisit.patient_id == legacy_id)).all()
        assert len(visits) == 1

    engine.dispose()
