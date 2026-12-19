"""Acceptance evidence for Sprint 5 reliability and operations stories."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, build_engine
from app.models.entities import Bed, BedAssignment, EmergencyVisit, Patient, QueueEntry, Role, User
from app.repositories import emergency as ed
from test_smoke import reception


def test_parallel_bed_assignment_allows_exactly_one_patient(tmp_path):
    engine = build_engine(f"sqlite:///{(tmp_path / 'parallel-bed.db').as_posix()}")
    factory = sessionmaker(engine, expire_on_commit=False)
    Base.metadata.create_all(engine)

    with factory.begin() as db:
        db.add(Role(code="nurse", name="Điều dưỡng"))
        actor = User(
            email="parallel-nurse@example.test",
            full_name="Điều dưỡng đồng thời",
            role="nurse",
            password_hash="test-only",
        )
        db.add(actor)
        db.flush()
        visits = []

        for index in range(2):
            patient = Patient(
                patient_code=f"ED-PAR-{index}",
                full_name=f"Bệnh nhân {index}",
                age=40 + index,
                gender="F",
            )
            db.add(patient)
            db.flush()
            visit = EmergencyVisit(
                visit_code=f"ED-PARALLEL-{index}",
                patient_id=patient.id,
                registered_by=actor.id,
                chief_complaint="Kiểm thử đồng thời",
                transport_mode="walk-in",
            )
            db.add(visit)
            db.flush()
            db.add(QueueEntry(visit_id=visit.id))
            visits.append(visit.id)

        bed = Bed(bed_code="G-PAR", zone="Resus", status="available")
        db.add(bed)
        db.flush()
        actor_id, bed_id = actor.id, bed.id

    barrier = Barrier(2)

    def assign(visit_id: str):
        with factory() as db:
            actor = db.get(User, actor_id)
            barrier.wait()

            try:
                ed.assign_bed(db, actor, bed_id, visit_id)
                db.commit()
                return "assigned"
            except HTTPException as error:
                db.rollback()
                assert error.status_code == 409
                assert error.detail == "BED_NOT_AVAILABLE"
                return "conflict"

    with ThreadPoolExecutor(max_workers=2) as workers:
        outcomes = list(workers.map(assign, visits))

    with factory() as db:
        current = db.get(Bed, bed_id)
        active_assignments = db.scalar(
            select(func.count()).select_from(BedAssignment).where(BedAssignment.released_at.is_(None))
        )

        assert sorted(outcomes) == ["assigned", "conflict"]
        assert current.current_visit_id in visits
        assert active_assignments == 1

    engine.dispose()


def test_queue_beds_and_dashboard_remain_consistent_under_concurrent_reads(client, headers):
    nurse = headers("nurse")
    visit = reception(client, nurse, "Bệnh nhân kiểm tra nhất quán")
    bed = next(
        resource for resource in client.get("/api/v1/beds", headers=nurse).json() if resource["status"] == "available"
    )
    assigned = client.post(f"/api/v1/beds/{bed['id']}/assignments", headers=nurse, json={"visit_id": visit["id"]})

    assert assigned.status_code == 201

    endpoints = ("/api/v1/queue", "/api/v1/beds", "/api/v1/dashboard/metrics")

    def read(index: int):
        response = client.get(endpoints[index % len(endpoints)], headers=nurse)
        return response.status_code

    with ThreadPoolExecutor(max_workers=8) as workers:
        assert list(workers.map(read, range(48))) == [200] * 48

    queue = client.get("/api/v1/queue", headers=nurse).json()
    beds = client.get("/api/v1/beds", headers=nurse).json()
    metrics = client.get("/api/v1/dashboard/metrics", headers=nurse).json()
    assigned_bed = next(resource for resource in beds if resource["id"] == bed["id"])

    assert assigned_bed["visit_id"] == visit["id"]
    assert assigned_bed["status"] == "occupied"
    assigned_row = next((row for row in queue if row["visit_id"] == visit["id"]), None)
    assert assigned_row is not None
    assert assigned_row["status"] == "called"
    assert assigned_row["bed_code"] == bed["bed_code"]
    assert metrics["waiting_queue"] == len([row for row in queue if row["status"] == "waiting"])
    assert metrics["available_beds"] == len(
        [resource for resource in beds if resource["resource_type"] == "bed" and resource["status"] == "available"]
    )


def test_concurrent_assessments_are_both_retained_without_lost_data(client, headers):
    nurse = headers("nurse")
    visit = reception(client, nurse, "Bệnh nhân kiểm tra không mất dữ liệu")
    barrier = Barrier(2)

    def save_assessment(index: int):
        barrier.wait()
        return client.post(
            f"/api/v1/visits/{visit['id']}/triage-assessments",
            headers=nurse,
            json={
                "chief_complaint": f"Triệu chứng đồng thời {index}",
                "vital_signs": [
                    {
                        "heart_rate": 90 + index,
                        "respiratory_rate": 20,
                        "systolic_bp": 120,
                        "diastolic_bp": 80,
                        "spo2": 97,
                        "temperature": 37,
                    }
                ],
            },
        )

    with ThreadPoolExecutor(max_workers=2) as workers:
        responses = list(workers.map(save_assessment, range(2)))

    assert [response.status_code for response in responses] == [201, 201]
    saved = client.get(f"/api/v1/visits/{visit['id']}", headers=nurse).json()["assessments"]
    concurrent = [row for row in saved if row["chief_complaint"].startswith("Triệu chứng đồng thời")]

    assert {row["chief_complaint"] for row in concurrent} == {
        "Triệu chứng đồng thời 0",
        "Triệu chứng đồng thời 1",
    }
    assert {row["vital_signs"][0]["heart_rate"] for row in concurrent} == {90, 91}


def test_admin_can_read_ai_operational_version_and_health(client, headers):
    response = client.get("/api/v1/health/ai", headers=headers("admin"))

    assert response.status_code == 200
    health = response.json()
    assert health["status"] in {"ok", "degraded", "disabled"}
    assert health["version"]
    assert "load_error" in health
    assert health["artifact_sha256"]
