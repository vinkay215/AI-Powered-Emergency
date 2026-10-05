"""Seed deterministic, realistic synthetic ED data for local backtesting.

This script is additive and transaction-safe. It never changes existing records.
Every synthetic patient uses a ``DEMO-PAT-*`` code and deterministic UUIDs. If
the dataset already exists, the script exits without creating duplicates.

Run from the repository root:
    python database/seed/002_demo_backtest_data.py
"""

from __future__ import annotations

import os
import random
import sys
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from uuid import NAMESPACE_URL, UUID, uuid5


REPOSITORY_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPOSITORY_ROOT / "backend"))

# The launcher stores the local development DB secret here. Never print it.
local_secret = REPOSITORY_ROOT / ".app-db-secret.tmp"
if not os.getenv("POSTGRES_PASSWORD") and local_secret.exists():
    os.environ["POSTGRES_PASSWORD"] = local_secret.read_text(encoding="utf-8").strip()

from sqlalchemy import func, select  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.models import (  # noqa: E402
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


DATASET_SIZE = 120
SEED = 20261004
VN_TZ = timezone(timedelta(hours=7))
randomizer = random.Random(SEED)


def demo_uuid(entity: str, number: int = 0) -> UUID:
    return uuid5(NAMESPACE_URL, f"triageflow-demo-v1:{entity}:{number}")


FAMILY_NAMES = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ"]
MIDDLE_NAMES = ["Văn", "Thị", "Minh", "Ngọc", "Thanh", "Đức", "Gia", "Quốc", "Thu", "Hữu"]
GIVEN_NAMES = ["An", "Bình", "Châu", "Dũng", "Giang", "Hà", "Hải", "Hạnh", "Hùng", "Lan", "Linh", "Long", "Mai", "Nam", "Nga", "Phúc", "Quân", "Thảo", "Trang", "Tuấn"]
OCCUPATIONS = ["Nhân viên văn phòng", "Công nhân", "Giáo viên", "Kinh doanh", "Nông dân", "Sinh viên", "Nội trợ", "Kỹ sư", "Tài xế", "Hưu trí"]
LOCATIONS = [
    ("TP. Hồ Chí Minh", "Quận 1", "Phường Bến Nghé", "12 Nguyễn Huệ"),
    ("TP. Hồ Chí Minh", "Quận 3", "Phường Võ Thị Sáu", "85 Cách Mạng Tháng Tám"),
    ("TP. Hồ Chí Minh", "Quận Bình Thạnh", "Phường 25", "41 Nguyễn Gia Trí"),
    ("TP. Hồ Chí Minh", "TP. Thủ Đức", "Phường Linh Trung", "26 Võ Văn Ngân"),
    ("Đồng Nai", "TP. Biên Hòa", "Phường Tân Mai", "108 Đồng Khởi"),
    ("Bình Dương", "TP. Dĩ An", "Phường Đông Hòa", "67 Nguyễn An Ninh"),
    ("Long An", "TP. Tân An", "Phường 2", "32 Hùng Vương"),
]
SCENARIOS = [
    {"chief": "Đau ngực trái đột ngột khoảng 30 phút", "symptom": "Đau thắt, lan vai trái, vã mồ hôi", "history": "Tăng huyết áp", "esi": 2, "temp": 36.8, "hr": 108, "rr": 24, "spo2": 94, "sbp": 148, "dbp": 92},
    {"chief": "Khó thở tăng dần", "symptom": "Khó thở khi nằm, ho khan", "history": "Suy tim mạn", "esi": 2, "temp": 37.1, "hr": 116, "rr": 29, "spo2": 89, "sbp": 156, "dbp": 88},
    {"chief": "Sốt cao và rét run", "symptom": "Sốt hai ngày, mệt, ăn uống kém", "history": "Không ghi nhận bệnh nền", "esi": 3, "temp": 39.1, "hr": 112, "rr": 23, "spo2": 96, "sbp": 108, "dbp": 68},
    {"chief": "Đau bụng vùng hố chậu phải", "symptom": "Đau tăng khi vận động, buồn nôn", "history": "Chưa phẫu thuật bụng", "esi": 3, "temp": 37.8, "hr": 96, "rr": 19, "spo2": 98, "sbp": 122, "dbp": 76},
    {"chief": "Chấn thương đầu do tai nạn giao thông", "symptom": "Đau đầu, choáng, vết rách da đầu", "history": "Không dùng thuốc chống đông", "esi": 2, "temp": 36.7, "hr": 104, "rr": 21, "spo2": 97, "sbp": 132, "dbp": 82},
    {"chief": "Chóng mặt và nôn", "symptom": "Chóng mặt xoay tròn từ sáng", "history": "Rối loạn tiền đình", "esi": 3, "temp": 36.6, "hr": 84, "rr": 18, "spo2": 98, "sbp": 126, "dbp": 78},
    {"chief": "Đau cổ tay sau té ngã", "symptom": "Sưng đau, hạn chế vận động", "history": "Không ghi nhận", "esi": 4, "temp": 36.5, "hr": 82, "rr": 17, "spo2": 99, "sbp": 118, "dbp": 74},
    {"chief": "Đau họng và ho", "symptom": "Ho đàm trong, không khó thở", "history": "Không ghi nhận", "esi": 5, "temp": 37.4, "hr": 78, "rr": 16, "spo2": 99, "sbp": 116, "dbp": 72},
    {"chief": "Lơ mơ, yếu nửa người phải", "symptom": "Khởi phát đột ngột trong một giờ", "history": "Tăng huyết áp, đái tháo đường", "esi": 1, "temp": 36.9, "hr": 98, "rr": 22, "spo2": 93, "sbp": 188, "dbp": 106},
    {"chief": "Phản vệ sau dùng thuốc", "symptom": "Khò khè, nổi mề đay toàn thân, tụt huyết áp", "history": "Tiền sử dị ứng penicillin", "esi": 1, "temp": 36.6, "hr": 132, "rr": 31, "spo2": 86, "sbp": 78, "dbp": 48},
]


def probability_map(esi: int) -> dict[str, float]:
    probabilities = {f"esi_{level}": 0.04 for level in range(1, 6)}
    probabilities[f"esi_{esi}"] = 0.84
    return probabilities


def require_staff(db) -> dict[str, UUID]:
    rows = db.execute(select(User.user_id, Role.code).join(Role, Role.role_id == User.role_id)).all()
    by_role = {role: user_id for user_id, role in rows}
    missing = {"nurse", "doctor", "administrator", "ed_manager"} - set(by_role)
    if missing:
        raise RuntimeError(f"Missing required staff roles: {', '.join(sorted(missing))}")
    return by_role


def seed() -> None:
    now = datetime.now(VN_TZ)
    with SessionLocal() as db:
        existing = db.scalar(select(func.count()).select_from(Patient).where(Patient.patient_code.like("DEMO-PAT-%")))
        if existing:
            print(f"Synthetic backtest dataset already exists ({existing} patients); nothing changed.")
            return

        staff = require_staff(db)
        nurse_id = staff["nurse"]
        doctor_id = staff["doctor"]
        manager_id = staff["ed_manager"]

        model = ModelVersion(
            model_version_id=demo_uuid("model"), model_name="TriageFlow ESI Demo",
            version="1.0.0-demo", algorithm="Gradient Boosting (synthetic)",
            training_dataset="Synthetic Vietnamese ED Backtest", dataset_version="2026.10",
            artifact_uri="demo://models/esi-backtest-v1", artifact_sha256="d" * 64,
            status="active", activated_at=now - timedelta(days=120), created_at=now - timedelta(days=120),
        )
        policy = QueuePolicy(
            policy_id=demo_uuid("queue-policy"), name="Chính sách ưu tiên ESI - Demo", version=1,
            formula_description="(6 - ESI) × 100 + số phút chờ × 0.5",
            esi_weight=Decimal("100.0000"), waiting_time_weight=Decimal("0.5000"),
            active=True, effective_from=now - timedelta(days=120),
        )
        db.add_all([model, policy])

        beds = []
        for index in range(20):
            area = "Hồi sức" if index < 4 else "Cấp cứu" if index < 14 else "Lưu bệnh"
            bed = EmergencyBed(
                bed_id=demo_uuid("bed", index), bed_number=f"DEMO-G{index + 1:02d}",
                area=area, status="occupied" if index < 5 else "available", is_active=True,
                created_at=now - timedelta(days=120), updated_at=now,
            )
            beds.append(bed)
        db.add_all(beds)

        patients: list[Patient] = []
        visits: list[EdVisit] = []
        contacts: list[EmergencyContact] = []
        assessments: list[TriageAssessment] = []
        vitals: list[VitalSign] = []
        predictions: list[AiPrediction] = []
        reviews: list[ClinicalReview] = []
        queues: list[QueueEntry] = []
        assignments: list[BedAssignment] = []
        alerts: list[Alert] = []
        notifications: list[Notification] = []
        audits: list[AuditEvent] = []

        for index in range(DATASET_SIZE):
            number = index + 1
            unknown = index in {17, 53, 91}
            sex = "male" if index % 2 == 0 else "female"
            birth_year = now.year - randomizer.randint(5, 88)
            birth_date = date(birth_year, randomizer.randint(1, 12), randomizer.randint(1, 28))
            province, district, ward, street = LOCATIONS[index % len(LOCATIONS)]
            full_name = None if unknown else f"{FAMILY_NAMES[index % len(FAMILY_NAMES)]} {MIDDLE_NAMES[(index * 3) % len(MIDDLE_NAMES)]} {GIVEN_NAMES[(index * 7) % len(GIVEN_NAMES)]}"
            phone = None if unknown else f"0900{number:06d}"
            payment = "health_insurance" if index % 3 == 0 else "self_pay" if index % 3 == 1 else "unknown"
            patient = Patient(
                patient_id=demo_uuid("patient", index), patient_code=f"DEMO-PAT-{number:04d}",
                full_name=full_name or f"CHƯA XÁC ĐỊNH DEMO {number:04d}",
                date_of_birth=None if unknown else birth_date, biological_sex="unknown" if unknown else sex,
                phone=phone, address=f"{street}, {ward}, {district}, {province}",
                identity_document_type=None if unknown else "cccd",
                identity_document_number=None if unknown else f"099999{number:06d}",
                ethnicity="Kinh", nationality="Việt Nam", occupation=None if unknown else OCCUPATIONS[index % len(OCCUPATIONS)],
                province=province, district=district, ward=ward, street=street,
                is_unknown_identity=unknown, estimated_age=randomizer.randint(25, 70) if unknown else None,
                payment_type=payment,
                health_insurance_number=f"DN49999{number:06d}" if payment == "health_insurance" else None,
                insurance_provider="Bệnh viện Đa khoa Demo" if payment == "health_insurance" else None,
                insurance_valid_from=date(now.year, 1, 1) if payment == "health_insurance" else None,
                insurance_valid_to=date(now.year, 12, 31) if payment == "health_insurance" else None,
                is_deidentified=False, created_by=nurse_id, updated_by=nurse_id,
                created_at=now - timedelta(days=min(index, 89)), updated_at=now - timedelta(days=min(index, 89)),
            )
            patients.append(patient)
            if not unknown and index % 5 != 0:
                contacts.append(EmergencyContact(
                    emergency_contact_id=demo_uuid("contact", index), patient_id=patient.patient_id,
                    full_name=f"{FAMILY_NAMES[(index + 2) % len(FAMILY_NAMES)]} {MIDDLE_NAMES[(index + 1) % len(MIDDLE_NAMES)]} {GIVEN_NAMES[(index + 4) % len(GIVEN_NAMES)]}",
                    relationship=["Vợ/Chồng", "Cha/Mẹ", "Anh/Chị/Em", "Con"][index % 4],
                    phone=f"0910{number:06d}", address=patient.address, is_primary=True,
                    created_at=patient.created_at,
                ))

            scenario = SCENARIOS[index % len(SCENARIOS)]
            if index < 25:
                arrived_at = now - timedelta(minutes=12 + index * 9)
            else:
                arrived_at = now - timedelta(days=1 + (index - 25) % 89, hours=index % 18, minutes=index % 55)

            if index < 10:
                visit_status, departed_at, disposition = "queued", None, None
            elif index < 15:
                visit_status, departed_at, disposition = "in_treatment", None, None
            elif index < 20:
                visit_status, departed_at, disposition = "waiting_triage", None, None
            elif index < 25:
                visit_status, departed_at, disposition = "awaiting_review", None, None
            else:
                disposition = ["discharged", "admitted", "transferred", "left_after_treatment"][index % 4]
                visit_status = "admitted" if disposition == "admitted" else "left" if disposition == "left_after_treatment" else "discharged"
                departed_at = arrived_at + timedelta(hours=randomizer.randint(1, 9), minutes=randomizer.randint(0, 59))

            visit = EdVisit(
                visit_id=demo_uuid("visit", index), visit_code=f"DEMO-ED-{number:04d}",
                patient_id=patient.patient_id, arrived_at=arrived_at, departed_at=departed_at,
                arrival_method=["walk_in", "ambulance_115", "referral", "ambulance_other"][index % 4],
                encounter_type="EMERGENCY", transfer_from_facility="Trung tâm Y tế Demo" if index % 4 == 2 else None,
                chief_complaint=scenario["chief"], department_code="EMERGENCY",
                status=visit_status, disposition=disposition, created_by=nurse_id,
                received_by=nurse_id, updated_by=nurse_id, created_at=arrived_at, updated_at=departed_at or now,
            )
            visits.append(visit)
            audits.extend([
                AuditEvent(occurred_at=patient.created_at, actor_id=nurse_id, action="DEMO_PATIENT_CREATED", entity_type="patients", entity_id=str(patient.patient_id), after_state={"patient_code": patient.patient_code, "synthetic": True}),
                AuditEvent(occurred_at=arrived_at, actor_id=nurse_id, action="DEMO_ED_VISIT_CREATED", entity_type="ed_visits", entity_id=str(visit.visit_id), visit_id=visit.visit_id, after_state={"visit_code": visit.visit_code, "status": visit.status, "synthetic": True}),
            ])

            # WAITING_TRIAGE cases intentionally have no assessment yet.
            if 15 <= index < 20:
                continue

            assessment_time = arrived_at + timedelta(minutes=randomizer.randint(4, 18))
            assessment = TriageAssessment(
                assessment_id=demo_uuid("assessment", index), visit_id=visit.visit_id,
                assessment_number=1, assessed_at=assessment_time,
                chief_complaint=scenario["chief"], symptom_description=scenario["symptom"],
                medical_history=scenario["history"], pain_score=Decimal(str(index % 9)),
                consciousness_level="voice" if scenario["esi"] == 1 else "alert",
                initial_esi=scenario["esi"], ready_for_inference=True,
                recorded_by=nurse_id, created_at=assessment_time,
            )
            assessments.append(assessment)
            jitter = lambda spread: randomizer.randint(-spread, spread)
            vital = VitalSign(
                assessment_id=assessment.assessment_id, measured_at=assessment_time,
                temperature_c=Decimal(str(round(scenario["temp"] + jitter(2) / 10, 1))),
                heart_rate_bpm=scenario["hr"] + jitter(6), respiratory_rate_bpm=scenario["rr"] + jitter(2),
                spo2_percent=Decimal(str(max(75, min(100, scenario["spo2"] + jitter(2))))),
                systolic_bp_mmhg=scenario["sbp"] + jitter(8), diastolic_bp_mmhg=scenario["dbp"] + jitter(5),
                source="manual", validation_status="valid", recorded_by=nurse_id,
            )
            vitals.append(vital)
            prediction_time = assessment_time + timedelta(seconds=randomizer.randint(2, 12))
            confidence = Decimal(str(round(randomizer.uniform(0.78, 0.97), 6)))
            prediction = AiPrediction(
                prediction_id=demo_uuid("prediction", index), assessment_id=assessment.assessment_id,
                model_version_id=model.model_version_id, status="succeeded", requested_at=assessment_time,
                completed_at=prediction_time, predicted_esi=scenario["esi"], confidence=confidence,
                input_snapshot={"synthetic": True, "chief_complaint": scenario["chief"], "patient_code": patient.patient_code},
                class_probabilities=probability_map(scenario["esi"]),
                xai_explanation={"base_value": 3.0, "shap_values": {"spo2_percent": -0.42, "heart_rate_bpm": -0.21}, "top_contributing_factors": [{"feature_name": "spo2_percent", "feature_value": scenario["spo2"], "shap_value": -0.42}]},
                latency_ms=randomizer.randint(35, 180),
            )
            predictions.append(prediction)

            if index % 4 != 0:
                reviews.append(ClinicalReview(
                    review_id=demo_uuid("review", index), prediction_id=prediction.prediction_id,
                    doctor_id=doctor_id, decision="confirmed", final_esi=scenario["esi"],
                    reviewed_at=prediction_time + timedelta(minutes=randomizer.randint(2, 15)),
                ))

            waiting_seconds = max(0, int((now - arrived_at).total_seconds())) if index < 10 else randomizer.randint(300, 7200)
            queue_status = ["waiting", "waiting", "called", "exception"][index % 4] if index < 10 else "closed"
            queue_esi = scenario["esi"]
            queues.append(QueueEntry(
                queue_entry_id=demo_uuid("queue", index), visit_id=visit.visit_id,
                policy_id=policy.policy_id, effective_esi=queue_esi,
                priority_score=Decimal(6 - queue_esi) * Decimal("100") + Decimal(waiting_seconds) / Decimal("120"),
                waiting_seconds=waiting_seconds, status=queue_status,
                entered_at=assessment_time, closed_at=departed_at if queue_status == "closed" else None,
                reassessment_due_at=assessment_time + timedelta(minutes={1: 5, 2: 10, 3: 30, 4: 60, 5: 120}[queue_esi]),
            ))

            if scenario["esi"] <= 2:
                acknowledged = index >= 25
                alert = Alert(
                    alert_id=demo_uuid("alert", index), visit_id=visit.visit_id,
                    prediction_id=prediction.prediction_id, alert_key=f"DEMO-ESI-{number:04d}",
                    alert_type="critical_esi", severity="critical" if scenario["esi"] == 1 else "high",
                    status="acknowledged" if acknowledged else "open", esi_level=scenario["esi"],
                    reason=f"Bệnh nhân được phân loại ESI {scenario['esi']} - dữ liệu giả lập",
                    created_at=prediction_time, acknowledged_by=doctor_id if acknowledged else None,
                    acknowledged_at=prediction_time + timedelta(minutes=3) if acknowledged else None,
                )
                alerts.append(alert)
                notifications.append(Notification(
                    notification_id=demo_uuid("notification", index), user_id=doctor_id,
                    alert_id=alert.alert_id, visit_id=visit.visit_id, notification_type="critical_esi",
                    title=f"Cảnh báo ESI {scenario['esi']} (Demo)", message=f"{visit.visit_code}: {scenario['chief']}",
                    channel="in_app", status="read" if acknowledged else "delivered",
                    created_at=prediction_time, delivered_at=prediction_time + timedelta(seconds=2),
                    read_at=prediction_time + timedelta(minutes=3) if acknowledged else None,
                ))

        # Five active occupied beds and fifteen historical assignments.
        for index in range(5):
            assignments.append(BedAssignment(
                assignment_id=demo_uuid("assignment-active", index), bed_id=beds[index].bed_id,
                visit_id=visits[10 + index].visit_id, status="occupied",
                assigned_at=visits[10 + index].arrived_at + timedelta(minutes=25),
                patient_entered_at=visits[10 + index].arrived_at + timedelta(minutes=30),
                assigned_by=doctor_id,
            ))
        for index in range(15):
            visit = visits[30 + index]
            assignments.append(BedAssignment(
                assignment_id=demo_uuid("assignment-history", index), bed_id=beds[5 + index].bed_id,
                visit_id=visit.visit_id, status="released", assigned_at=visit.arrived_at + timedelta(minutes=30),
                patient_entered_at=visit.arrived_at + timedelta(minutes=40),
                patient_left_at=visit.departed_at, assigned_by=doctor_id, released_by=nurse_id,
                release_note="Hoàn tất điều trị - dữ liệu giả lập",
            ))

        db.add_all(patients)
        db.flush()
        db.add_all(contacts + visits)
        db.flush()
        db.add_all(assessments)
        db.flush()
        db.add_all(vitals + predictions + queues)
        db.flush()
        db.add_all(reviews + alerts + assignments)
        db.flush()
        db.add_all(notifications + audits)
        db.commit()

        print("Synthetic ED backtest dataset created successfully.")
        print(f"  patients: {len(patients)}")
        print(f"  visits: {len(visits)}")
        print(f"  assessments/vitals/predictions: {len(assessments)} each")
        print(f"  queue entries: {len(queues)}")
        print(f"  beds/assignments: {len(beds)}/{len(assignments)}")
        print(f"  alerts/notifications: {len(alerts)}/{len(notifications)}")
        print(f"  audit events: {len(audits)}")


if __name__ == "__main__":
    seed()
