"""End-to-end API and database behavior, using the real supplied local artifact."""

import pytest
from app.core.database import Base
from app.services.ai_service import ESIModelService, esi_service

VITALS = {
    "heart_rate": 112,
    "respiratory_rate": 24,
    "systolic_bp": 108,
    "diastolic_bp": 70,
    "spo2": 94,
    "temperature": 37.2,
    "pain_score": 7,
}


def reception(client, auth, name="Nguyễn Test"):
    result = client.post(
        "/api/v1/emergency-receptions",
        headers=auth,
        json={
            "patient": {"full_name": name, "age": 45, "gender": "F"},
            "chief_complaint": "Chest pain and shortness of breath",
        },
    )
    assert result.status_code == 201, result.text
    return result.json()["visit"]


def assess(client, auth, visit_id, vital=None):
    result = client.post(
        f"/api/v1/visits/{visit_id}/triage-assessments",
        headers=auth,
        json={"chief_complaint": "Chest pain", "vital_signs": [VITALS if vital is None else vital]},
    )
    assert result.status_code == 201, result.text
    return result.json()


def test_health(client):
    result = client.get("/health")
    assert result.status_code == 200
    assert result.json()["database"] == "ok"
    assert result.json()["ai"]["mode"] == "trained_model"


def test_login_invalid_password_is_401(client):
    result = client.post("/api/v1/auth/login", json={"username": "nurse@triageflow.local", "password": "wrong"})
    assert result.status_code == 401


@pytest.mark.parametrize("role", ["nurse", "doctor", "manager", "admin"])
def test_demo_roles(client, headers, role):
    result = client.get("/api/v1/auth/me", headers=headers(role))
    assert result.status_code == 200
    assert result.json()["role"] == role
    assert "password_hash" not in result.json()


def test_anonymous_denied(client):
    assert client.get("/api/v1/patients").status_code == 401


def test_rbac_manager_cannot_intake(client, headers):
    response = client.post(
        "/api/v1/patients", headers=headers("manager"), json={"full_name": "No quyền", "age": 30, "gender": "M"}
    )
    assert response.status_code == 403


def test_patient_and_repeat_encounter(client, headers):
    auth = headers("nurse")
    patient = client.post(
        "/api/v1/patients",
        headers=auth,
        json={
            "full_name": "Bệnh nhân tái khám",
            "age": 29,
            "gender": "unknown",
            "contacts": [{"name": "Liên hệ Test", "phone": "0901234567", "relationship_type": "Gia đình"}],
        },
    )
    assert patient.status_code == 201
    ids = []
    for _ in range(2):
        result = client.post(
            "/api/v1/visits", headers=auth, json={"patient_id": patient.json()["id"], "chief_complaint": "Fever"}
        )
        assert result.status_code == 201
        ids.append(result.json()["visit_code"])
    assert ids[0] != ids[1]
    assert len(client.get("/api/v1/patients", headers=auth).json()) == 1


def test_visit_detail_opens_by_unique_visit_code(client, headers):
    auth = headers("doctor")
    visit = reception(client, headers("nurse"), "Bệnh nhân mở hồ sơ")
    response = client.get(f"/api/v1/visits/by-code/{visit['visit_code']}", headers=auth)
    assert response.status_code == 200, response.text
    assert response.json()["visit_code"] == visit["visit_code"]

    # Existing patient-code links must keep opening the patient's latest encounter.
    legacy = client.get(f"/api/v1/visits/by-code/{visit['patient_code']}", headers=auth)
    assert legacy.status_code == 200, legacy.text
    assert legacy.json()["id"] == visit["id"]


def test_prediction_full_flow(client, headers):
    auth = headers("nurse")
    visit = reception(client, auth)
    assessment = assess(client, auth, visit["id"])
    response = client.post(f"/api/v1/triage-assessments/{assessment['id']}/esi-prediction", headers=auth)
    assert response.status_code == 201, response.text
    prediction = response.json()
    assert 1 <= prediction["predicted_esi"] <= 5
    assert abs(sum(prediction["class_probabilities"].values()) - 1) < 0.00001
    assert prediction["input_snapshot"]["heart_rate_bpm"] == 112
    assert prediction["artifact_sha256"] == esi_service.sha256
    assert prediction["xai_explanation"]["available"], prediction["xai_explanation"]
    result = client.get(f"/api/v1/visits/{visit['id']}", headers=auth).json()
    assert result["predictions"][0]["prediction_id"] == prediction["prediction_id"]
    assert client.post(f"/api/v1/triage-assessments/{assessment['id']}/esi-prediction", headers=auth).status_code == 409
    doctor = headers("doctor")
    review = client.post(
        f"/api/v1/ai-predictions/{prediction['prediction_id']}/clinical-review",
        headers=doctor,
        json={"final_esi": 1, "reason": "Clinical reassessment"},
    )
    assert review.status_code == 201
    queue = client.get("/api/v1/queue", headers=auth).json()
    assert queue[0]["esi"] == 1
    assert queue[0]["esi_source"] == "clinical_review"


@pytest.mark.parametrize("complaint", [None, "", "   "])
def test_empty_assessment_complaint_still_predicts(client, headers, complaint):
    auth = headers("nurse")
    visit = reception(client, auth)
    payload = {"vital_signs": [VITALS]}
    if complaint is not None:
        payload["chief_complaint"] = complaint
    assessment_response = client.post(f"/api/v1/visits/{visit['id']}/triage-assessments", headers=auth, json=payload)
    assert assessment_response.status_code == 201, assessment_response.text
    assessment = assessment_response.json()
    assert assessment["chief_complaint"] == ""
    response = client.post(f"/api/v1/triage-assessments/{assessment['id']}/esi-prediction", headers=auth)
    assert response.status_code == 201, response.text
    assert response.json()["input_snapshot"]["chief_complaint"] == ""


def test_missing_vitals_saved_but_not_predictable(client, headers):
    auth = headers("nurse")
    visit = reception(client, auth)
    assessment = assess(client, auth, visit["id"], {"heart_rate": 100})
    assert not assessment["ready_for_inference"]
    result = client.post(f"/api/v1/triage-assessments/{assessment['id']}/esi-prediction", headers=auth)
    assert result.status_code == 422


def test_invalid_bp_rejected(client, headers):
    auth = headers("nurse")
    visit = reception(client, auth)
    result = client.post(
        f"/api/v1/visits/{visit['id']}/triage-assessments",
        headers=auth,
        json={"chief_complaint": "Chest pain", "vital_signs": [{**VITALS, "systolic_bp": 70, "diastolic_bp": 100}]},
    )
    assert result.status_code == 422
    assert not client.get(f"/api/v1/visits/{visit['id']}", headers=auth).json()["assessments"]


def test_degraded_does_not_fake_prediction(client, headers, monkeypatch, tmp_path):
    auth = headers("nurse")
    visit = reception(client, auth)
    assessment = assess(client, auth, visit["id"])
    monkeypatch.setattr(esi_service, "model", None)
    result = client.post(f"/api/v1/triage-assessments/{assessment['id']}/esi-prediction", headers=auth)
    assert result.status_code == 503
    assert client.get("/health").json()["status"] == "degraded"
    assert client.get(f"/api/v1/visits/{visit['id']}", headers=auth).json()["predictions"] == []
    manual = client.post(
        f"/api/v1/visits/{visit['id']}/clinical-review",
        headers=headers("doctor"),
        json={"final_esi": 2, "reason": "AI unavailable; clinical judgment"},
    )
    assert manual.status_code == 201
    adapter = ESIModelService(tmp_path / "missing.joblib")
    adapter.load()
    assert adapter.health()["status"] == "degraded"


def test_bed_lifecycle_and_constraints(client, headers):
    auth = headers("nurse")
    visit = reception(client, auth)
    other = reception(client, auth, "Nguyễn Other")
    beds = client.get("/api/v1/beds", headers=auth).json()
    assert len([resource for resource in beds if resource["resource_type"] == "bed"]) == 20
    assert len([resource for resource in beds if resource["resource_type"] == "room"]) == 3
    bed = next(resource for resource in beds if resource["resource_type"] == "bed")
    result = client.post(f"/api/v1/beds/{bed['id']}/assignments", headers=auth, json={"visit_id": visit["id"]})
    assert result.status_code == 201
    assert (
        client.post(f"/api/v1/beds/{bed['id']}/assignments", headers=auth, json={"visit_id": other["id"]}).status_code
        == 409
    )
    assert (
        client.post(
            f"/api/v1/beds/{beds[1]['id']}/assignments", headers=auth, json={"visit_id": visit["id"]}
        ).status_code
        == 409
    )
    assert (
        client.patch(f"/api/v1/beds/{bed['id']}", headers=headers("manager"), json={"status": "available"}).status_code
        == 409
    )
    result = client.post(f"/api/v1/visits/{visit['id']}/complete", headers=auth, json={"disposition": "admitted"})
    assert result.status_code == 200
    updated = client.get("/api/v1/beds", headers=auth).json()
    assert updated[0]["status"] == "available" and updated[0]["visit_id"] is None
    assert visit["id"] not in {q["visit_id"] for q in client.get("/api/v1/queue", headers=auth).json()}
    assert (
        client.post(
            f"/api/v1/visits/{visit['id']}/complete", headers=auth, json={"disposition": "admitted"}
        ).status_code
        == 409
    )
    assert (
        client.post(f"/api/v1/beds/{bed['id']}/assignments", headers=auth, json={"visit_id": visit["id"]}).status_code
        == 409
    )


def test_queue_clinical_priority(client, headers):
    nurse, doctor = headers("nurse"), headers("doctor")
    visits = [reception(client, nurse, f"Bệnh nhân {i}") for i in range(3)]
    for visit, esi in zip(visits, [4, 1, 2]):
        result = client.post(
            f"/api/v1/visits/{visit['id']}/clinical-review",
            headers=doctor,
            json={"final_esi": esi, "reason": "Clinical assessment"},
        )
        assert result.status_code == 201
    queue = client.get("/api/v1/queue", headers=nurse).json()
    assert [q["esi"] for q in queue] == [1, 2, 4]
    assert [q["queue_position"] for q in queue] == [1, 2, 3]
    metrics = client.get("/api/v1/dashboard/metrics", headers=nurse).json()
    assert metrics["esi_distribution"] == {"1": 1, "2": 1, "3": 0, "4": 1, "5": 0}


def test_user_disable_revokes_existing_session(client, headers, mailbox):
    admin = headers("admin")
    created = client.post(
        "/api/v1/users",
        headers=admin,
        json={
            "email": "new@triageflow.local",
            "full_name": "New Staff",
            "role": "nurse",
            "date_of_birth": "1990-03-10",
            "country": "Việt Nam",
            "department": "Khoa Cấp cứu",
            "professional_role": "nurse",
            "specialty": "Điều dưỡng cấp cứu",
            "job_title": "Điều dưỡng",
            "start_date": "2020-01-01",
        },
    )
    assert created.status_code == 201
    password = mailbox[-1][2].split("Mật khẩu tạm thời: ", 1)[1].splitlines()[0]
    token = client.post("/api/v1/auth/login", json={"username": "new@triageflow.local", "password": password}).json()[
        "access_token"
    ]
    assert (
        client.patch(f"/api/v1/users/{created.json()['id']}", headers=admin, json={"is_active": False}).status_code
        == 200
    )
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_logout_revokes_token(client, headers):
    auth = headers("nurse")
    assert client.post("/api/v1/auth/logout", headers=auth).status_code == 200
    assert client.get("/api/v1/auth/me", headers=auth).status_code == 401


def test_audit_and_permission_boundary(client, headers):
    nurse, admin = headers("nurse"), headers("admin")
    reception(client, nurse)
    assert client.get("/api/v1/audit-events", headers=nurse).status_code == 403
    logs = client.get("/api/v1/audit-events", headers=admin).json()
    assert {"LOGIN", "CREATE_PATIENT", "CREATE_VISIT"}.issubset({a["action"] for a in logs})
    assert "password" not in str(logs).lower()


def test_missing_resource_and_schema_validation(client, headers):
    auth = headers("nurse")
    assert client.get("/api/v1/visits/not-a-uuid", headers=auth).status_code == 422
    assert client.get("/api/v1/visits/00000000-0000-0000-0000-000000000000", headers=auth).status_code == 404
    assert (
        client.post("/api/v1/patients", headers=auth, json={"full_name": "A", "age": -1, "gender": "M"}).status_code
        == 422
    )


def test_postgres_ddl_compiles():
    from sqlalchemy.schema import CreateTable, CreateIndex
    from sqlalchemy.dialects.postgresql import dialect

    for table in Base.metadata.sorted_tables:
        assert str(CreateTable(table).compile(dialect=dialect()))
        for index in table.indexes:
            assert str(CreateIndex(index).compile(dialect=dialect()))


def test_clinical_history_includes_staff_employee_code(client, headers):
    nurse = headers("nurse")
    doctor = headers("doctor")
    visit = reception(client, nurse)
    assess(client, nurse, visit["id"])
    response = client.post(
        f"/api/v1/visits/{visit['id']}/clinical-review",
        headers=doctor,
        json={"final_esi": 2, "reason": "Clinical assessment"},
    )
    assert response.status_code == 201, response.text
    staff = client.get("/api/v1/users", headers=headers("admin")).json()
    person = next(user for user in staff if user["email"] == "doctor@triageflow.local")
    for path in (f"/api/v1/visits/{visit['id']}", f"/api/v1/visits/by-code/{visit['visit_code']}"):
        result = client.get(path, headers=nurse)
        assert result.status_code == 200, result.text
        review = result.json()["reviews"][0]
        assert review["decided_by"] == person["id"]
        assert review["decided_by_name"] == person["full_name"]
        assert review["decided_by_employee_code"] == person["employee_code"]
        assert review["decided_by_employee_code"].isdigit()
